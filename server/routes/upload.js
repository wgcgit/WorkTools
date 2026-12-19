import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { workTempDir } from '../lib/paths.js'

const router = express.Router()

/**
 * 拖拽进来的文件没有真实路径，字节先落到本机临时工作区。
 * 原始文件名放在 x-file-name 头里。
 */
router.post(
  '/',
  express.raw({ type: '*/*', limit: '8gb' }),
  async (req, res) => {
    const rawName = decodeURIComponent(req.headers['x-file-name'] || 'upload.bin')
    const safeName = path.basename(rawName).replace(/[\\/:*?"<>|]/g, '_') || 'upload.bin'
    const dir = path.join(workTempDir(), 'uploads')
    fs.mkdirSync(dir, { recursive: true })
    const target = path.join(dir, `${Date.now()}-${safeName}`)
    try {
      fs.writeFileSync(target, req.body || Buffer.alloc(0))
    } catch (err) {
      return res.status(500).json({ error: `保存失败：${err.message}` })
    }
    res.json({
      path: target,
      name: safeName,
      size: fs.statSync(target).size,
      uploaded: true
    })
  }
)

export default router
