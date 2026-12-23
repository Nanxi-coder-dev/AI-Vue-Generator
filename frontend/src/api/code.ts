import request from './request'

/** 后端 POST /api/code 的响应结构 */
export interface SaveCodeResult {
  id: number
  createdAt: string
  message: string
}

/**
 * 把用户修改后的代码保存到后端（POST /api/code）。
 * 当前只落库，不做语法或规范校验。
 */
export async function saveCode(code: string): Promise<SaveCodeResult> {
  const res = await request.post<SaveCodeResult>('/code', { code })
  return res.data
}
