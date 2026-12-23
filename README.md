# 对话式 Vue 组件智能生成工具

基于大语言模型（LLM）的 AI 辅助前端开发工具。用户通过自然语言描述 UI 需求，系统匹配预定义的组件规范（Schema）约束大模型输出，生成符合 Vue 3 规范的单文件组件，并支持代码编辑、属性可视化调整、实时预览与持久化保存。

本项目为毕业设计《基于对话式交互与组件规范约束的前端代码生成系统设计与实现》的配套实现。

## 核心功能

- 对话式交互：通过自然语言描述组件需求，支持多轮对话迭代调整。
- 组件规范约束：预定义组件 Schema（Props / Events / Slots / Keywords）约束大模型输出，保证代码结构一致。
- 智能代码生成：调用阿里云 DashScope 大模型生成 Vue 3 单文件组件，并对常见非法语法做兜底规范化。
- Monaco 代码编辑：支持直接修改生成代码，提供保存与取消操作，保存后写入 SQLite 数据库。
- 属性面板联动：根据匹配到的 Schema 动态渲染属性表单控件；修改属性直接局部更新代码中的 `default` 字面量，编辑器与预览同步响应，不重新调用大模型。
- 实时预览：通过 iframe + `vue3-sfc-loader` 在浏览器端编译并渲染 Vue SFC，支持 scoped 样式与响应式交互。
- 工作台布局：对话区与工作区之间支持拖拽调节宽度（最多半屏），提供恢复初始宽度按钮；代码编辑器与实时预览通过 Tab 切换，未保存修改有绿色圆点提示。

## 技术栈

| 层次 | 技术选型 |
| --- | --- |
| 前端框架 | React 19、TypeScript、Vite 8 |
| UI 库 | Ant Design 6 |
| 状态管理 | Zustand 5 |
| 代码编辑器 | Monaco Editor（本地 worker，不依赖 CDN） |
| Markdown 与高亮 | react-markdown、highlight.js |
| 实时预览 | iframe、Vue 3、vue3-sfc-loader |
| 后端 | Node.js、Express 5（JavaScript，BFF 架构） |
| 大模型 | 阿里云 DashScope API（deepseek-v4-pro） |
| 数据库 | SQLite（Node.js 内置 `node:sqlite`） |

说明：当前使用的 `deepseek-v4-pro` 为推理模型，单次生成约 80 秒，后续计划接入 SSE 流式响应以改善等待体验。

## 目录结构

```
ai-vue-generator/
├── frontend/
│   ├── src/
│   │   ├── api/                    # Axios 封装与请求接口（generate.ts / code.ts）
│   │   ├── components/
│   │   │   ├── ChatPanel/          # 对话面板（Markdown 渲染与代码高亮）
│   │   │   ├── CodeEditor/         # Monaco 编辑器与保存/取消
│   │   │   ├── PreviewPanel/       # iframe 实时预览
│   │   │   └── PropertyPanel/      # Schema 驱动的属性面板
│   │   ├── layouts/AppLayout.tsx   # 三栏布局与可拖拽分隔条
│   │   ├── pages/                  # 工作台（Home）与历史页（History）
│   │   ├── store/useAppStore.ts    # 全局状态（currentCode 唯一真相源）
│   │   ├── utils/propCode.ts       # 属性与代码互转工具
│   │   ├── fixVueCode.ts           # 预览前代码规范化兜底
│   │   ├── monaco.ts               # Monaco 本地 worker 配置
│   │   └── types/                  # TypeScript 类型定义
│   ├── vite.config.js              # Vite 配置（含 /api 代理）
│   └── package.json
└── backend/
    ├── routes/
    │   ├── generate.js             # POST /api/generate
    │   └── code.js                 # POST /api/code
    ├── services/
    │   ├── qwenApi.js              # 大模型调用、Prompt 拼装与代码块提取
    │   ├── codeFixer.js            # 非法 withDefaults 写法规范化
    │   ├── schemaService.js        # Schema 关键词匹配
    │   └── dbService.js            # SQLite 数据访问
    ├── data/
    │   ├── schemas.json            # 组件规范库（Button / Input / Table）
    │   └── code.db                 # SQLite 数据库文件
    ├── server.js                   # Express 服务入口
    └── package.json
```

## 快速开始

### 环境要求

- Node.js 22 及以上（后端使用内置 `node:sqlite` 模块）
- npm

### 1. 配置后端环境变量

在 `backend/` 目录下创建 `.env` 文件，配置阿里云 DashScope API Key：

```bash
QWEN_API_KEY=你的_DashScope_API_Key
```

如需覆盖默认模型，可追加 `MODEL_NAME=xxx`。

### 2. 启动后端

```bash
cd backend
npm install
npm run dev
```

后端默认运行于 `http://localhost:3000`，健康检查接口为 `GET /health`。

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认运行于 `http://localhost:5173`，开发服务器已将 `/api` 请求代理至后端 3000 端口。

### 4. 使用说明

打开浏览器访问 `http://localhost:5173`，在左侧对话面板输入需求，例如「生成一个蓝色的按钮」，点击发送即可在右侧查看生成的代码、调整属性并实时预览；点击编辑器中的「保存」可将当前代码写入数据库。

## 开发进度

已完成：

- [x] 前端基础骨架、路由与三栏布局
- [x] 后端 Express 分层架构与生成接口（POST /api/generate）
- [x] Schema 关键词匹配（Button / Input / Table）
- [x] 大模型代码生成、语法规范化兜底与预览编译修复
- [x] Monaco 代码编辑与 SQLite 代码落库（POST /api/code）
- [x] 属性面板与代码编辑器、实时预览三者联动
- [x] 对话区 Markdown 渲染与语法高亮
- [x] 对话区可拖拽调宽与恢复按钮

待实现：

- [ ] ESLint 静态校验与 AI 二次修复闭环
- [ ] 刷新恢复（启动时读取最近一次保存的代码）
- [ ] 历史记录页面与版本回滚
- [ ] Schema 扩充至 20 个组件并升级为语义匹配
- [ ] SSE 流式输出
- [ ] 用户评估体系（SUS 量表、任务完成时间、CodeBLEU）
- [ ] 部署配置

## 许可证

本项目暂未附带 LICENSE 文件。
