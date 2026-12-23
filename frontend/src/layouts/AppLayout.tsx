import { Avatar, Layout, Menu, Splitter } from 'antd'
import type { MenuProps } from 'antd'
import { CodeOutlined, GithubOutlined, UserOutlined } from '@ant-design/icons'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import ChatPanel from '../components/ChatPanel'
import { useAppStore } from '../store/useAppStore'

const { Header } = Layout

const MENU_ITEMS: MenuProps['items'] = [
  { key: 'home', label: '工作台' },
  { key: 'history', label: '历史记录' },
]

export default function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const chatSize = useAppStore((s) => s.chatSize)
  const setChatSize = useAppStore((s) => s.setChatSize)
  const resetChatSize = useAppStore((s) => s.resetChatSize)

  // 根据当前路径高亮对应菜单
  const selectedKey = location.pathname === '/history' ? 'history' : 'home'

  return (
    <Layout style={{ height: '100vh' }}>
      {/* 顶部 Header：深色主题 */}
      <Header className="app-header">
        <div className="header-brand">
          <CodeOutlined className="header-logo" />
          <span className="header-title">AI 前端代码生成系统</span>
        </div>

        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[selectedKey]}
          items={MENU_ITEMS}
          onClick={({ key }) => navigate(key === 'history' ? '/history' : '/')}
          style={{ flex: 1, minWidth: 0, background: 'transparent' }}
        />

        <div className="header-right">
          <a
            className="header-github"
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            title="GitHub"
          >
            <GithubOutlined />
          </a>
          <Avatar size="small" icon={<UserOutlined />} />
        </div>
      </Header>

      {/*
        主体：使用 Antd Splitter 的 lazy 模式。
        lazy 模式下拖动过程只移动分隔条预览线，两侧面板完全不重排，
        松手才一次性应用新尺寸，从根本上避免快速拖动导致的白屏。
      */}
      <Splitter
        className="app-splitter"
        lazy
        onResize={() => {}}
        onResizeEnd={(sizes) => {
          const total = sizes[0] + sizes[1]
          if (total > 0) setChatSize(`${(sizes[0] / total) * 100}%`)
        }}
        onDraggerDoubleClick={resetChatSize}
      >
        <Splitter.Panel className="app-sider" size={chatSize} min={260} max="50%">
          <ChatPanel />
        </Splitter.Panel>
        <Splitter.Panel className="app-content" min={480}>
          <Outlet />
        </Splitter.Panel>
      </Splitter>
    </Layout>
  )
}
