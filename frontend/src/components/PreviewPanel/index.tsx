import { useCallback, useEffect, useRef, useState } from 'react'
import { Empty } from 'antd'
import { useAppStore } from '../../store/useAppStore'
import { normalizeVueCode } from '../../fixVueCode'
// 用 ?url 导入本地 UMD 运行时：dev 走 /node_modules，build 时 Vite 会复制到 assets，
// 不依赖 CDN，离线也能预览。
import vueRuntimeUrl from 'vue/dist/vue.global.prod.js?url'
import sfcLoaderUrl from 'vue3-sfc-loader/dist/vue3-sfc-loader.js?url'

type PreviewStatus = 'idle' | 'rendering' | 'ok' | 'error'

/**
 * iframe 内运行的脚本（字符串形式注入 srcDoc）。
 * 监听父页面发来的代码，用 vue3-sfc-loader 在浏览器端编译并挂载 Vue SFC。
 * 用普通字符串拼接而非模板字符串，避免与外层模板字面量冲突。
 */
const BOOTSTRAP = `
(function () {
  var mountRoot = document.getElementById('app');
  var currentApp = null;
  var styleNodes = [];

  function unmountCurrent() {
    if (currentApp) {
      try { currentApp.unmount(); } catch (e) {}
      currentApp = null;
    }
    mountRoot.innerHTML = '';
    styleNodes.forEach(function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
    styleNodes = [];
  }

  function showError(message) {
    unmountCurrent();
    var box = document.createElement('pre');
    box.className = 'preview-error';
    box.textContent = '预览编译失败：\\n' + String(message);
    mountRoot.appendChild(box);
  }

  function render(code, seq) {
    if (!code || !code.trim()) { showError('没有可预览的代码'); return; }
    unmountCurrent();
    try {
      var loadModule = window['vue3-sfc-loader'].loadModule;
      var options = {
        moduleCache: { vue: Vue },
        getFile: function (url) {
          if (url === '/preview.vue') return code;
          throw new Error('未找到模块：' + url);
        },
        addStyle: function (text) {
          var style = document.createElement('style');
          style.textContent = text;
          document.head.appendChild(style);
          styleNodes.push(style);
        }
      };
      loadModule('/preview.vue', options).then(function (component) {
        currentApp = Vue.createApp(component);
        currentApp.mount(mountRoot);
        window.parent.postMessage({ type: 'preview-ok', seq: seq }, '*');
      }).catch(function (err) {
        showError(err && err.message ? err.message : err);
        window.parent.postMessage({ type: 'preview-error', seq: seq }, '*');
      });
    } catch (err) {
      showError(err && err.message ? err.message : err);
      window.parent.postMessage({ type: 'preview-error', seq: seq }, '*');
    }
  }

  window.addEventListener('message', function (event) {
    var data = event.data || {};
    if (data.type === 'render') render(data.code || '', data.seq || 0);
  });

  // 通知父页面：运行时已就绪，可以开始发送代码
  window.parent.postMessage({ type: 'preview-ready' }, '*');
})();
`

const buildSrcDoc = (vueUrl: string, loaderUrl: string) => `<!doctype html>
<html>
<head>
<meta charset="UTF-8"/>
<style>
  html, body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1f1f1f; background: #fff; }
  #app { display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 24px; box-sizing: border-box; }
  #app > * { max-width: 100%; }
  .preview-error { margin: 0; padding: 12px 16px; border: 1px solid #ffccc7; background: #fff2f0; color: #cf1322; font: 12px/1.6 monospace; white-space: pre-wrap; word-break: break-word; border-radius: 6px; width: 100%; box-sizing: border-box; }
</style>
</head>
<body>
<div id="app"></div>
<script src="${vueUrl}"></script>
<script src="${loaderUrl}"></script>
<script>${BOOTSTRAP}</script>
</body>
</html>`

// srcDoc 是静态常量（代码通过 postMessage 动态送入，不写进 srcDoc）。
// 提到组件外生成：HMR 重新加载模块时会重新计算，避免旧页面热更新后仍用缓存的旧样式。
const SRC_DOC = buildSrcDoc(vueRuntimeUrl, sfcLoaderUrl)

/** 状态点文案 */
const STATUS_TEXT: Record<PreviewStatus, string> = {
  idle: '等待代码',
  rendering: '编译中',
  ok: '预览已更新',
  error: '编译失败',
}

/** 代码变化后延迟编译，避免编辑器逐字输入 / 颜色拖拽时反复重挂载 */
const COMPILE_DELAY = 200

export default function PreviewPanel() {
  const currentCode = useAppStore((s) => s.currentCode)
  const [status, setStatus] = useState<PreviewStatus>('idle')
  const frameRef = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(false)
  // 渲染序号：旧代码的编译结果晚到时忽略，防止状态被乱序结果覆盖
  const seqRef = useRef(0)

  // 代码放进 ref，避免 sendCode 依赖 currentCode 导致 effect 反复重建
  const codeRef = useRef(currentCode)
  codeRef.current = currentCode

  const sendCode = useCallback(() => {
    if (!readyRef.current || !codeRef.current) return
    seqRef.current += 1
    setStatus('rendering')
    // 兜底修复非法 withDefaults 写法，避免历史/手动代码在预览区编译失败
    frameRef.current?.contentWindow?.postMessage(
      { type: 'render', code: normalizeVueCode(codeRef.current), seq: seqRef.current },
      '*',
    )
  }, [])

  // 接收 iframe 的握手与编译结果
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return
      const type = event.data?.type
      if (type === 'preview-ready') {
        readyRef.current = true
        sendCode()
      } else if (type === 'preview-ok' || type === 'preview-error') {
        // 只接受最新一次渲染的结果
        if ((event.data?.seq ?? 0) !== seqRef.current) return
        setStatus(type === 'preview-ok' ? 'ok' : 'error')
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [sendCode])

  // 代码变化后延迟重新编译（iframe 已就绪时）
  useEffect(() => {
    if (!readyRef.current) return
    const timer = window.setTimeout(sendCode, COMPILE_DELAY)
    return () => window.clearTimeout(timer)
  }, [currentCode, sendCode])

  if (!currentCode) {
    return (
      <div className="preview-empty">
        <Empty description="暂无代码，先在左侧描述需求生成组件" />
      </div>
    )
  }

  return (
    <div className="preview-panel">
      <div className="preview-status">
        <span className={`preview-status-dot preview-status-${status}`} />
        <span>实时预览 · {STATUS_TEXT[status]}</span>
      </div>
      <iframe
        ref={frameRef}
        title="实时预览"
        className="preview-frame"
        srcDoc={SRC_DOC}
      />
    </div>
  )
}
