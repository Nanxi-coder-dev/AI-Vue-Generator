/**
 * 属性面板 ↔ Vue 代码互转工具。
 *
 * 设计原则：代码是唯一真相源。
 * - parsePropDefaults：从 defineProps({...}) 中读出每个 prop 当前的 default，
 *   解析不到的回退到 Schema 里声明的默认值。
 * - patchPropDefault：把某个 prop 的 default 字面量替换成新值，其余代码原样保留。
 *
 * 解析用带状态的扫描器（跳过字符串与注释、跟踪括号深度），避免 validator 里的
 * 括号/引号干扰定位。模板字符串整体视为不透明文本；原型阶段的默认值不含模板字符串。
 */

import type { ComponentSchema } from '../types'

type ScanState = 'code' | 'single' | 'double' | 'template' | 'line' | 'block'

/**
 * 扫描 [start, end) 区间的字符，回调中给出括号深度。
 * 字符串与注释内部的括号不参与深度计算。
 */
function scan(
  src: string,
  start: number,
  end: number,
  cb: (index: number, ch: string, depth: number) => void,
  initialDepth = 0,
): void {
  let state: ScanState = 'code'
  let depth = initialDepth

  for (let i = start; i < end; i++) {
    const ch = src[i]
    const next = src[i + 1]

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line'
        i++
        continue
      }
      if (ch === '/' && next === '*') {
        state = 'block'
        i++
        continue
      }
      if (ch === "'") {
        state = 'single'
        continue
      }
      if (ch === '"') {
        state = 'double'
        continue
      }
      if (ch === '`') {
        state = 'template'
        continue
      }
      if (ch === '(' || ch === '[' || ch === '{') {
        depth++
        cb(i, ch, depth)
        continue
      }
      if (ch === ')' || ch === ']' || ch === '}') {
        cb(i, ch, depth)
        depth--
        continue
      }
      cb(i, ch, depth)
    } else if (state === 'line') {
      if (ch === '\n') state = 'code'
    } else if (state === 'block') {
      if (ch === '*' && next === '/') {
        state = 'code'
        i++
      }
    } else {
      // single / double / template
      const quote = state === 'single' ? "'" : state === 'double' ? '"' : '`'
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) state = 'code'
    }
  }
}

/** 找到与 open 处左括号配对的右括号下标（含 end 边界），找不到返回 -1 */
function findMatching(src: string, open: number, close: string, end = src.length): number {
  let found = -1
  scan(
    src,
    open + 1,
    end,
    (i, ch, depth) => {
      if (found < 0 && ch === close && depth === 1) found = i
    },
    1,
  )
  return found
}

/** 定位 defineProps({...}) 中对象字面量的左右花括号下标（均包含） */
function getPropsObject(code: string): { start: number; end: number } | null {
  const match = /\bdefineProps\s*\(/.exec(code)
  if (!match) return null
  let i = match.index + match[0].length
  while (/\s/.test(code[i] ?? '')) i++
  if (code[i] !== '{') return null
  const end = findMatching(code, i, '}')
  if (end < 0) return null
  return { start: i, end }
}

/** 按顶层逗号切分对象成员，返回每段的 [start, end) */
function splitEntries(src: string, start: number, end: number): [number, number][] {
  const parts: [number, number][] = []
  let segStart = start
  scan(src, start, end, (i, ch, depth) => {
    if (ch === ',' && depth === 0) {
      parts.push([segStart, i])
      segStart = i + 1
    }
  })
  parts.push([segStart, end])
  return parts.filter(([s, e]) => src.slice(s, e).trim().length > 0)
}

/** 在一段成员声明中找顶层冒号（键值分隔符） */
function findTopLevelColon(src: string, start: number, end: number): number {
  let colon = -1
  scan(src, start, end, (i, ch, depth) => {
    if (colon < 0 && ch === ':' && depth === 0) colon = i
  })
  return colon
}

/** 去掉成员名的引号包裹 */
function cleanKey(raw: string): string {
  return raw.trim().replace(/^['"]|['"]$/g, '')
}

/** 去掉首尾空白 */
function trimRange(src: string, start: number, end: number): [number, number] {
  let s = start
  let e = end
  while (s < e && /\s/.test(src[s])) s++
  while (e > s && /\s/.test(src[e - 1])) e--
  return [s, e]
}

/** 在 prop 的对象声明中找到 default 键的值区间 */
function findDefaultValue(
  code: string,
  valueStart: number,
  valueEnd: number,
): { start: number; end: number } | null {
  let s = valueStart
  while (s < valueEnd && /\s/.test(code[s])) s++
  if (code[s] !== '{') return null
  const close = findMatching(code, s, '}', valueEnd)
  if (close < 0) return null

  for (const [es, ee] of splitEntries(code, s + 1, close)) {
    const colon = findTopLevelColon(code, es, ee)
    if (colon < 0) continue
    if (cleanKey(code.slice(es, colon)) !== 'default') continue
    const [vs, ve] = trimRange(code, colon + 1, ee)
    return { start: vs, end: ve }
  }
  return null
}

/** 把代码里的字面量解析成 JS 值，失败返回 undefined（由调用方回退到 Schema 默认值） */
function parseLiteral(raw: string): unknown {
  const s = raw.trim()
  if (!s) return undefined
  if (s === 'true') return true
  if (s === 'false') return false
  if (s === 'null') return null
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)

  if (
    (s.startsWith("'") && s.endsWith("'")) ||
    (s.startsWith('"') && s.endsWith('"'))
  ) {
    const quote = s[0]
    return s
      .slice(1, -1)
      .replace(/\\([\\'"`])/g, '$1')
      .replace(new RegExp('\\' + quote, 'g'), quote)
  }

  if (s.startsWith('[') || s.startsWith('{')) {
    try {
      return JSON.parse(s)
    } catch {
      // 单引号形式的数组/对象：把单引号换成双引号再试
      try {
        return JSON.parse(s.replace(/'/g, '"'))
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

/** 把 JS 值序列化成代码字面量，字符串尽量沿用原有的引号风格 */
function serializeValue(value: unknown, rawHint = ''): string {
  if (typeof value === 'string') {
    const quote = rawHint.startsWith('"') ? '"' : "'"
    const escaped = value
      .replace(/\\/g, '\\\\')
      .replace(new RegExp(quote === "'" ? "'" : '"', 'g'), '\\' + quote)
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
    return quote + escaped + quote
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value === null) return 'null'
  if (Array.isArray(value) || (value && typeof value === 'object')) {
    return JSON.stringify(value)
  }
  return 'undefined'
}

/** 遍历 defineProps 的每个顶层成员，回调 prop 名与其值的绝对区间 */
function forEachProp(
  code: string,
  cb: (name: string, valueStart: number, valueEnd: number) => void,
): void {
  const obj = getPropsObject(code)
  if (!obj) return
  for (const [s, e] of splitEntries(code, obj.start + 1, obj.end)) {
    const colon = findTopLevelColon(code, s, e)
    if (colon < 0) continue
    const name = cleanKey(code.slice(s, colon))
    const [vs, ve] = trimRange(code, colon + 1, e)
    cb(name, vs, ve)
  }
}

/**
 * 从代码中解析出所有 schema prop 的当前默认值。
 * 代码中读不到的（prop 不存在/无 default/字面量无法解析）回退到 Schema 默认值。
 */
export function parsePropDefaults(
  code: string,
  schema: ComponentSchema | null,
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const prop of schema?.props ?? []) {
    result[prop.name] = prop.default
  }

  forEachProp(code, (name, vs, ve) => {
    const range = findDefaultValue(code, vs, ve)
    if (!range) return
    const parsed = parseLiteral(code.slice(range.start, range.end))
    if (parsed !== undefined) result[name] = parsed
  })

  return result
}

/**
 * 把指定 prop 的 default 改成新值，返回替换后的完整代码。
 * 兼容三种情况：已有 default、对象内缺 default、prop 是类型简写（如 disabled: Boolean）。
 * 找不到 defineProps 或该 prop 时原样返回。
 */
export function patchPropDefault(code: string, name: string, value: unknown): string {
  let patched = code

  forEachProp(code, (propName, vs, ve) => {
    if (propName !== name) return

    const range = findDefaultValue(code, vs, ve)
    if (range) {
      const serialized = serializeValue(value, code.slice(range.start, range.end))
      patched = code.slice(0, range.start) + serialized + code.slice(range.end)
      return
    }

    // 对象形式但没有 default：在末尾插入一个
    if (code[vs] === '{') {
      const close = findMatching(code, vs, '}', ve)
      if (close < 0) return
      const inner = code.slice(vs + 1, close)
      const needsComma = inner.trim().length > 0 && !inner.trimEnd().endsWith(',')
      const addition = (needsComma ? ',' : '') + ' default: ' + serializeValue(value)
      patched = code.slice(0, close) + addition + code.slice(close)
      return
    }

    // 类型简写（如 disabled: Boolean）：扩写成对象并补默认值
    const typeExpr = code.slice(vs, ve)
    patched =
      code.slice(0, vs) +
      '{ type: ' + typeExpr + ', default: ' + serializeValue(value) + ' }' +
      code.slice(ve)
  })

  return patched
}
