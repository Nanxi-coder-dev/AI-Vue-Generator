import { useEffect, useRef, useState, type MouseEvent } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import { App, Button, Space } from 'antd'
import { CheckOutlined, CloseOutlined } from '@ant-design/icons'
import { useAppStore } from '../../store/useAppStore'

type EditorInstance = Parameters<OnMount>[0]

/**
 * 代码编辑区：基于 Monaco Editor，支持语法高亮与双向编辑。
 *
 * - 聚焦即进入「编辑态」，显示保存 / 取消。
 * - 保存：写入 store（纯前端，暂不落库），弹出提交成功。
 * - 取消：弹确认框，确认后丢弃本次修改并恢复原代码。
 */
export default function CodeEditor() {
  const currentCode = useAppStore((s) => s.currentCode)
  const setCode = useAppStore((s) => s.setCode)

  // 编辑草稿（双向绑定到 Monaco）
  const [draft, setDraft] = useState(currentCode)
  // 是否处于编辑态（聚焦即进入）
  const [isEditing, setIsEditing] = useState(false)
  // 是否存在未保存的修改
  const [isDirty, setIsDirty] = useState(false)
  const editorRef = useRef<EditorInstance | null>(null)

  const { message, modal } = App.useApp()

  // 外部生成的代码变化时，同步到编辑器并退出编辑态
  useEffect(() => {
    setDraft(currentCode)
    setIsDirty(false)
  }, [currentCode])

  if (!currentCode) {
    return (
      <div className="code-viewer-empty">
        暂无代码，请在左侧输入需求生成组件
      </div>
    )
  }

  const handleChange = (value?: string) => {
    const next = value ?? ''
    setDraft(next)
    setIsDirty(next !== currentCode)
  }

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
    // 聚焦即进入编辑态，失焦退出（存在未保存修改时工具栏仍保留）
    editor.onDidFocusEditorText(() => setIsEditing(true))
    editor.onDidBlurEditorText(() => setIsEditing(false))
  }

  const handleSave = () => {
    setCode(draft)
    setIsDirty(false)
    setIsEditing(false)
    message.success('提交成功')
  }

  const handleCancel = () => {
    // 先让编辑器失焦，避免 modal 关闭后把焦点还给 Monaco 又重新进入编辑态
    const active = document.activeElement as HTMLElement | null
    active?.blur()
    modal.confirm({
      title: '是否确认取消？',
      content: '取消后，未保存的修改将会丢失。',
      okText: '确认取消',
      cancelText: '继续编辑',
      onOk: () => {
        setDraft(currentCode)
        setIsDirty(false)
        setIsEditing(false)
      },
      onCancel: () => {
        // 用户选择「继续编辑」，重新聚焦回到编辑态
        editorRef.current?.focus()
      },
    })
  }

  // 点击按钮时保持 Monaco 焦点，避免 blur 先触发导致工具栏消失、点击失效
  const keepFocus = (e: MouseEvent<HTMLElement>) => e.preventDefault()

  return (
    <div className="code-viewer">
      {(isEditing || isDirty) && (
        <div className="code-editor-toolbar">
          <span className={isDirty ? 'code-editor-dirty' : 'code-editor-editing'}>
            {isDirty ? '有未保存的修改' : '编辑中'}
          </span>
          <Space>
            <Button
              type="primary"
              size="small"
              icon={<CheckOutlined />}
              onMouseDown={keepFocus}
              onClick={handleSave}
            >
              保存
            </Button>
            <Button
              size="small"
              icon={<CloseOutlined />}
              onMouseDown={keepFocus}
              onClick={handleCancel}
            >
              取消
            </Button>
          </Space>
        </div>
      )}
      <div className="code-editor-monaco">
        <Editor
          height="100%"
          language="html"
          theme="vs-dark"
          value={draft}
          onChange={handleChange}
          onMount={handleMount}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            wordWrap: 'off',
          }}
        />
      </div>
    </div>
  )
}
