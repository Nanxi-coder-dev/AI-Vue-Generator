import { memo, useState } from 'react'
import { Button, Tabs } from 'antd'
import { CodeOutlined, EyeOutlined, SettingOutlined } from '@ant-design/icons'
import CodeEditor from '../../components/CodeEditor'
import PreviewPanel from '../../components/PreviewPanel'
import PropertyPanel from '../../components/PropertyPanel'
import { useAppStore } from '../../store/useAppStore'

function Home() {
  // 属性面板的展开 / 收起状态
  const [showProps, setShowProps] = useState(true)

  // 代码与上次生成/落库的基线不同 → 有未保存修改。
  // 编辑器输入与属性面板改值都会写 currentCode，因此同一个状态覆盖两条修改路径。
  const isDirty = useAppStore((s) => s.currentCode !== s.savedCode)

  const tabItems = [
    {
      key: 'editor',
      label: (
        <span className="workspace-tab-label">
          <CodeOutlined />
          代码编辑器
          {isDirty && (
            <span className="workspace-tab-dot" title="代码已修改（未保存）" />
          )}
        </span>
      ),
      children: <CodeEditor />,
    },
    {
      key: 'preview',
      label: (
        <span className="workspace-tab-label">
          <EyeOutlined />
          实时预览
        </span>
      ),
      children: <PreviewPanel />,
    },
  ]

  return (
    <div className="workspace">
      {/* 主区域：代码编辑器 / 实时预览 的 Tab 切换 */}
      <div className="workspace-main">
        <Tabs
          className="workspace-tabs"
          items={tabItems}
          tabBarExtraContent={
            <Button
              type="text"
              icon={<SettingOutlined />}
              onClick={() => setShowProps((v) => !v)}
            >
              {showProps ? '收起属性' : '属性面板'}
            </Button>
          }
        />
      </div>

      {/* 右侧属性面板：根据 Schema 动态渲染，可折叠 */}
      {showProps && (
        <div className="workspace-side">
          <PropertyPanel />
        </div>
      )}
    </div>
  )
}

export default memo(Home)
