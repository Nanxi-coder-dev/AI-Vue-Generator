import { create } from 'zustand'
import type { ComponentSchema, Message } from '../types'
import { parsePropDefaults, patchPropDefault } from '../utils/propCode'

/** 对话区初始宽度占比（恢复按钮与双击分隔条均以此为准） */
export const DEFAULT_CHAT_SIZE = '25%'

interface AppState {
  /** 对话区宽度占比，百分比存储随窗口缩放自适应 */
  chatSize: string
  /** 对话历史 */
  messages: Message[]
  /**
   * 唯一真相源：编辑器、属性面板、实时预览都读写这一份代码。
   * 编辑器输入与属性面板改动都直接写它，因此预览始终跟随最新代码。
   */
  currentCode: string
  /** 上次落库 / 生成时的基线代码，用于判断「有未保存修改」以及取消恢复 */
  savedCode: string
  /** 当前匹配到的组件 Schema */
  currentSchema: ComponentSchema | null
  /** 从 currentCode 解析出的属性值，供属性面板受控渲染 */
  propValues: Record<string, unknown>
  /** 是否正在等待大模型响应 */
  isLoading: boolean

  // ---- actions ----
  /** 更新对话区宽度占比 */
  setChatSize: (size: string) => void
  /** 恢复对话区初始宽度 */
  resetChatSize: () => void
  /** 追加一条消息 */
  addMessage: (msg: Message) => void
  /** 应用一次新生成：同时重置代码基线与 Schema，并重新解析属性值 */
  applyGeneration: (code: string, schema: ComponentSchema | null) => void
  /** 编辑器输入：只更新当前代码（不动基线），并重新解析属性值 */
  updateCode: (code: string) => void
  /** 属性面板改值：把值写回代码的 default，再从代码重算属性值 */
  setPropValue: (name: string, value: unknown) => void
  /** 落库成功：把当前代码设为新基线 */
  markSaved: () => void
  /** 取消编辑：恢复到上次基线 */
  restoreSaved: () => void
  /** 更新加载状态 */
  setLoading: (loading: boolean) => void
  /** 重置为初始状态（清空对话、代码、Schema、属性值） */
  resetState: () => void
}

export const useAppStore = create<AppState>()((set) => ({
  chatSize: DEFAULT_CHAT_SIZE,
  messages: [],
  currentCode: '',
  savedCode: '',
  currentSchema: null,
  propValues: {},
  isLoading: false,

  setChatSize: (size) => set({ chatSize: size }),

  resetChatSize: () => set({ chatSize: DEFAULT_CHAT_SIZE }),

  addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),

  applyGeneration: (code, schema) =>
    set({
      currentCode: code,
      savedCode: code,
      currentSchema: schema,
      propValues: parsePropDefaults(code, schema),
    }),

  updateCode: (code) =>
    set((state) => ({
      currentCode: code,
      propValues: parsePropDefaults(code, state.currentSchema),
    })),

  setPropValue: (name, value) =>
    set((state) => {
      const nextCode = patchPropDefault(state.currentCode, name, value)
      return {
        currentCode: nextCode,
        propValues: parsePropDefaults(nextCode, state.currentSchema),
      }
    }),

  markSaved: () => set((state) => ({ savedCode: state.currentCode })),

  restoreSaved: () =>
    set((state) => ({
      currentCode: state.savedCode,
      propValues: parsePropDefaults(state.savedCode, state.currentSchema),
    })),

  setLoading: (loading) => set({ isLoading: loading }),

  resetState: () =>
    set({
      messages: [],
      currentCode: '',
      savedCode: '',
      currentSchema: null,
      propValues: {},
      isLoading: false,
    }),
}))
