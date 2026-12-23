/**
 * 前端预览兜底：把非法的 withDefaults(defineProps({...}), {...}) 规范化。
 *
 * 与后端 backend/services/codeFixer.js 保持同一套逻辑。
 * 后端负责新生成的代码；这里负责历史代码、手动粘贴等绕过生成链路的情况，
 * 保证进入 iframe 编译的代码不会因该语法错误而显示红框。
 * 合法的类型式写法 withDefaults(defineProps<{...}>(), {...}) 不会被匹配。
 */

/** 找到与 openIndex 处左括号配对的右括号下标；跳过字符串和注释中的括号 */
function findMatchingParen(source: string, openIndex: number): number {
  if (openIndex < 0 || source[openIndex] !== '(') return -1

  let depth = 0
  let state: 'code' | 'string' | 'line-comment' | 'block-comment' = 'code'
  let quote = ''

  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i]
    const next = source[i + 1]

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line-comment'
        i++
        continue
      }
      if (ch === '/' && next === '*') {
        state = 'block-comment'
        i++
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        state = 'string'
        quote = ch
        continue
      }
      if (ch === '(') depth++
      else if (ch === ')') {
        depth--
        if (depth === 0) return i
      }
    } else if (state === 'line-comment') {
      if (ch === '\n') state = 'code'
    } else if (state === 'block-comment') {
      if (ch === '*' && next === '/') {
        state = 'code'
        i++
      }
    } else if (state === 'string') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) state = 'code'
    }
  }

  return -1
}

/** 把 withDefaults(defineProps({...}), ...) 折叠成 defineProps({...}) */
export function normalizeVueCode(code: string): string {
  if (!code || !code.includes('withDefaults')) return code

  let result = code
  for (let pass = 0; pass < 20; pass++) {
    const match = /\bwithDefaults\s*\(\s*defineProps\s*\(/.exec(result)
    if (!match) break

    const withDefaultsOpen = result.indexOf('(', match.index)
    const definePropsOpen = match.index + match[0].length - 1
    const definePropsClose = findMatchingParen(result, definePropsOpen)
    const withDefaultsClose = findMatchingParen(result, withDefaultsOpen)

    if (definePropsClose < 0 || withDefaultsClose < 0) break

    const propsDefinition = result.slice(definePropsOpen + 1, definePropsClose)
    result =
      result.slice(0, match.index) +
      'defineProps(' + propsDefinition + ')' +
      result.slice(withDefaultsClose + 1)
  }

  return result
}
