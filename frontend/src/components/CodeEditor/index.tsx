import { useRef, useState, type MouseEvent } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import { App, Button, Space } from 'antd'
import { CheckOutlined, CloseOutlined } from '@ant-design/icons'
import { useAppStore } from '../../store/useAppStore'
import { saveCode } from '../../api/code'

type EditorInstance = Parameters<OnMount>[0]

/**
 * 代码编辑区：基于 Monaco Editor。
 *
 * - Monaco 的 value 直接绑定 store.currentCode（唯一真相源），输入实时写入 store，
 *   属性面板与实时预览随即同步更新。
 * - 是否「脏」由 currentCode !== savedCode 判定，属性面板改动同样会点亮它。
 * - 保存：把当前代码 POST 落库，成功后调用 markSaved 更新基线。
 * - 取消：恢复到上次基线（生成时的代码或上次保存的代码）。
 */
export default function CodeEditor() {
  const currentCode = useAppStore((s) => s.currentCode)
  const updateCode = useAppStore((s) => s.updateCode)
  const markSaved = useAppStore((s) => s.markSaved)
  const restoreSaved = useAppStore((s) => s.restoreSaved)
  const isDirty = useAppStore((s) => s.currentCode !== s.savedCode)

  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const editorRef = useRef<EditorInstance | null>(null)

  const { message, modal } = App.useApp()

  if (!currentCode) {
    return (
      <div className="code-viewer-empty">
        暂无代码，请在左侧输入需求生成组件
      </div>
    )
  }

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
    // 聚焦即进入编辑态，失焦退出（存在未保存修改时工具栏仍保留）
    editor.onDidFocusEditorText(() => setIsEditing(true))
    editor.onDidBlurEditorText(() => setIsEditing(false))
  }

  const handleSave = async () => {
    if (isSaving) return
    setIsSaving(true)
    try {
      // 统一落库入口：编辑器输入和属性面板改动都走这里
      await saveCode(currentCode)
      markSaved()
      setIsEditing(false)
      message.success('保存成功')
    } catch (err) {
      console.error('[CodeEditor] 保存失败:', err)
      message.error('保存失败，请稍后重试')
      editorRef.current?.focus()
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    // 先让编辑器失焦，避免 modal 关闭后把焦点还给 Monaco 又重新进入编辑态
    const active = document.activeElement as HTMLElement | null
    active?.blur()
    modal.confirm({
      title: '是否确认取消？',
      content: '取消后，编辑器输入与属性面板的未保存修改都会丢失。',
      okText: '确认取消',
      cancelText: '继续编辑',
      onOk: () => {
        restoreSaved()
        setIsEditing(false)
      },
      onCancel: () => {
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
              loading={isSaving}
              disabled={isSaving}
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
          value={currentCode}
          onChange={(value) => updateCode(value ?? '')}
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
