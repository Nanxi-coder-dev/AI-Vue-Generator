import * as monaco from 'monaco-editor'
import { loader } from '@monaco-editor/react'
// Vite 环境下把 Monaco 的 Web Worker 指向本地打包产物（不依赖 CDN）
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import JsonWorker from 'monaco-editor/language/json/json.worker?worker'
import CssWorker from 'monaco-editor/language/css/css.worker?worker'
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker'
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker'

// 告诉 Monaco 使用本地打包的 Worker，而不是去 CDN 拉取
self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string): Worker {
    if (label === 'json') return new JsonWorker()
    if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker()
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker()
    if (label === 'typescript' || label === 'javascript') return new TsWorker()
    return new EditorWorker()
  },
}

// 让 @monaco-editor/react 使用本地打包的 monaco，而不是默认的 CDN loader
loader.config({ monaco })
