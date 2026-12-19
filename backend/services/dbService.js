/**
 * 数据库服务：基于 Node 22 内置的 node:sqlite，无需新增依赖。
 *
 * 当前职责只有一个：把用户点击「保存」后的代码写入 SQLite 留档。
 * 代码校验 / AI 修复后续再接，这里刻意不混入任何质量判断。
 */

const { DatabaseSync } = require('node:sqlite')
const fs = require('fs')
const path = require('path')

const DATA_DIR = path.join(__dirname, '..', 'data')
const DB_PATH = path.join(DATA_DIR, 'code.db')

fs.mkdirSync(DATA_DIR, { recursive: true })

const db = new DatabaseSync(DB_PATH)

// 一条记录 = 一次用户保存的代码版本
db.exec(`
  CREATE TABLE IF NOT EXISTS code_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`)

/**
 * 保存一份代码
 * @param {string} code 用户修改后的完整 Vue 代码
 * @returns {{ id: number, createdAt: string }}
 */
function saveCode(code) {
  const createdAt = new Date().toISOString()
  const info = db
    .prepare('INSERT INTO code_versions (code, created_at) VALUES (?, ?)')
    .run(code, createdAt)
  return { id: Number(info.lastInsertRowid), createdAt }
}

module.exports = { saveCode, DB_PATH }
