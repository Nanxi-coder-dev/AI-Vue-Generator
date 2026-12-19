import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN' // antd 中文语言包
import App from './App'
import './monaco'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* ConfigProvider 提供全局 antd 配置（此处设置中文语言） */}
    {/* AntdApp 让 message / modal / notification 能读取上下文（中文、主题） */}
    <ConfigProvider locale={zhCN}>
      <AntdApp>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  </StrictMode>,
)
