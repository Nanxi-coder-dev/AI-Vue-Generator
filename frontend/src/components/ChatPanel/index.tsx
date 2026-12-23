import { Children, isValidElement, memo, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Avatar, Button, Input, Spin, message } from 'antd'
import { RobotOutlined, SendOutlined, UndoOutlined, UserOutlined } from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'
import hljs from 'highlight.js'
import axios from 'axios'
import { useAppStore } from '../../store/useAppStore'
import { genId } from '../../utils/id'
import { generateCode } from '../../api/generate'
import type { Message } from '../../types'

/** 把消息正文与附带代码拼成 Markdown：代码用带语言标记的围栏代码块表示 */
function toMarkdown(msg: Message): string {
  if (!msg.code) return msg.content
  return `${msg.content}\n\n\`\`\`vue\n${msg.code}\n\`\`\``
}

/** 递归提取 React 节点中的纯文本（围栏代码块的 children 通常是字符串） */
function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return extractText(node.props.children)
  return ''
}

/** 围栏代码块：顶部显示语言标签，正文用 highlight.js 高亮 */
const markdownComponents = {
  pre: ({ children }: { children?: ReactNode }) => {
    const firstChild = Children.toArray(children)[0]
    const codeProps = isValidElement(firstChild)
      ? (firstChild.props as { className?: string; children?: ReactNode })
      : {}
    const lang = codeProps.className?.replace(/^language-/, '') || 'text'
    // highlight.js 没有独立的 vue 语法；xml 会对 <script>/<style> 自动启用子语言高亮
    const hljsLang = lang === 'vue' ? 'xml' : lang
    const code = extractText(codeProps.children)
    const highlighted = hljs.getLanguage(hljsLang)
      ? hljs.highlight(code, { language: hljsLang, ignoreIllegals: true }).value
      : hljs.highlight(code, { language: 'plaintext' }).value
    return (
      <div className="chat-code-block">
        <div className="chat-code-lang">{lang}</div>
        <pre>
          <code className="hljs" dangerouslySetInnerHTML={{ __html: highlighted }} />
        </pre>
      </div>
    )
  },
}

/** 从错误对象中提取可读的错误信息（优先取后端返回的 message） */
function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined
    return data?.message ?? err.message
  }
  if (err instanceof Error) return err.message
  return ''
}

/** Markdown 正文：消息内容不变时跳过重渲染，避免重复执行语法高亮 */
const MarkdownContent = memo(function MarkdownContent({ markdown }: { markdown: string }) {
  return <ReactMarkdown components={markdownComponents}>{markdown}</ReactMarkdown>
})

function ChatPanel() {
  // 从全局 store 中取出状态与 actions
  const messages = useAppStore((s) => s.messages)
  const isLoading = useAppStore((s) => s.isLoading)
  const addMessage = useAppStore((s) => s.addMessage)
  const setLoading = useAppStore((s) => s.setLoading)
  const applyGeneration = useAppStore((s) => s.applyGeneration)
  const resetChatSize = useAppStore((s) => s.resetChatSize)

  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const [messageApi, contextHolder] = message.useMessage() // 顶部弹窗提示

  // 消息变化时自动滚动到底部
  useEffect(() => {
    const el = listRef.current
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [messages, isLoading])

  const handleSend = async () => {
    const content = input.trim()
    if (!content || isLoading) return

    // 1. 先把用户消息写入对话
    const userMsg: Message = { id: genId(), role: 'user', content, createdAt: Date.now() }
    addMessage(userMsg)
    setInput('')
    setLoading(true)

    try {
      // 2. 组装完整对话历史，调用后端生成接口
      const history: Message[] = [...messages, userMsg]
      const { code, schema } = await generateCode(history)

      // 3. 一次性写入代码、Schema 与属性值，并重置保存基线
      applyGeneration(code, schema)

      // 4. 追加助手回复，并把生成的代码附带在消息里，供气泡内展示
      addMessage({
        id: genId(),
        role: 'assistant',
        content: schema
          ? `已匹配到「${schema.name}」组件规范，并生成代码如下：`
          : '已生成代码（未匹配到特定组件规范）：',
        code,
        createdAt: Date.now(),
      })
    } catch (err) {
      // 5. 出错时给出提示（透出后端返回的真实原因）
      console.error('[ChatPanel] 生成失败:', err)
      const detail = getErrorMessage(err)
      addMessage({
        id: genId(),
        role: 'assistant',
        content: `生成失败：${detail || '请检查后端日志'}`,
        createdAt: Date.now(),
      })
      messageApi.error(detail || '生成失败，请查看后端日志')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {contextHolder}
      <div className="chat-panel">
        <div className="chat-header">
          <span>对话</span>
          <Button
            type="text"
            size="small"
            icon={<UndoOutlined />}
            onClick={resetChatSize}
            title="恢复对话区初始宽度（25%）"
          >
            恢复
          </Button>
        </div>

        <div className="chat-list" ref={listRef}>
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-msg ${msg.role}`}>
              <Avatar
                size="small"
                icon={msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
              />
              <div className="chat-content">
                {msg.role === 'assistant' ? (
                  <MarkdownContent markdown={toMarkdown(msg)} />
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))}

          {/* 加载中提示 */}
          {isLoading && (
            <div className="chat-msg assistant">
              <Avatar size="small" icon={<RobotOutlined />} />
              <div className="chat-content chat-loading">
                <Spin size="small" /> 正在生成…
              </div>
            </div>
          )}
        </div>

        <div className="chat-input">
          <Input.TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="描述你想要的组件，例如：生成一个蓝色的按钮…"
            autoSize={{ minRows: 2, maxRows: 4 }}
            onPressEnter={(e) => {
              // Enter 发送，Shift + Enter 换行
              if (!e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            loading={isLoading}
            disabled={!input.trim()}
          >
            发送
          </Button>
        </div>
      </div>
    </>
  )
}

export default memo(ChatPanel)
