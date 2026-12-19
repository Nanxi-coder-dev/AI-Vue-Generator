/**
 * 代码保存路由：接收用户修改后的代码并落库。
 * 只做最基本的入参检查，不校验代码语法或规范（校验后续再做）。
 */

const express = require('express')
const dbService = require('../services/dbService')

const router = express.Router()

const MAX_CODE_LENGTH = 200 * 1024 // 200KB，挡住异常超大请求

/**
 * POST /api/code
 * 请求体：{ code: '用户修改后的 Vue 代码' }
 * 响应：  { id: 1, createdAt: '...', message: '保存成功' }
 */
router.post('/code', (req, res) => {
  const { code } = req.body || {}

  if (typeof code !== 'string' || code.trim() === '') {
    return res.status(400).json({ message: 'code 不能为空' })
  }
  if (code.length > MAX_CODE_LENGTH) {
    return res.status(413).json({ message: '代码内容过长' })
  }

  try {
    const saved = dbService.saveCode(code)
    console.log(`[code] 已保存代码，记录 id=${saved.id}`)
    res.json({ ...saved, message: '保存成功' })
  } catch (err) {
    console.error('[code] 落库失败:', err.message)
    res.status(500).json({ message: '保存失败' })
  }
})

module.exports = router
