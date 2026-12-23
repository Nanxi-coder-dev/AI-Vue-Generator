/**
 * 生成代码规范化服务。
 *
 * 背景：大模型常生成 withDefaults(defineProps({...}), {...}) 这种运行时声明写法，
 * Vue 3 编译器（vue3-sfc-loader 内部使用 @vue/compiler-sfc）会直接报错：
 *   withDefaults can only be used with type-based defineProps declaration.
 * 导致实时预览区显示红色编译错误框。
 *
 * 运行时 defineProps({...}) 的对象里本身就可以写 default，withDefaults 的第二个
 * 参数（默认值对象）是冗余的，因此这里把整个调用折叠回 defineProps({...})。
 * 类型式写法 withDefaults(defineProps<{...}>(), {...}) 是合法的，不会被匹配。
 */

/**
 * 找到与 openIndex 处左括号配对的右括号下标。
 * 跳过字符串、模板字符串和注释中的括号，避免误判。
 * @param {string} source
 * @param {number} openIndex
 * @returns {number} 未找到返回 -1
 */
function findMatchingParen(source, openIndex) {
  if (openIndex < 0 || source[openIndex] !== '(') return -1

  let depth = 0
  let state = 'code' // code | string | line-comment | block-comment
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
        i++ // 跳过转义字符
        continue
      }
      if (ch === quote) state = 'code'
    }
  }

  return -1
}

/**
 * 把 withDefaults(defineProps({...}), {...}) 规范化为 defineProps({...})。
 * 支持文件中出现多处、跨行、嵌套括号与字符串/注释。
 * @param {string} code
 * @returns {string} 规范化后的代码
 */
function normalizeGeneratedCode(code) {
  if (typeof code !== 'string' || !code.includes('withDefaults')) return code

  let result = code
  // 最多处理 20 处，防止异常情况死循环
  for (let pass = 0; pass < 20; pass++) {
    const match = /\bwithDefaults\s*\(\s*defineProps\s*\(/.exec(result)
    if (!match) break

    const withDefaultsOpen = result.indexOf('(', match.index)
    // 正则匹配串的最后一个字符就是 defineProps 的左括号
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

module.exports = { normalizeGeneratedCode }
