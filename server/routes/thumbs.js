import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { thumbsDir } from '../lib/paths.js'

const router = express.Router()

/**
 * 结果页的缩略图。
 * 只按 jobId 取文件，不接受任意路径 —— 否则这就是个任意文件读取的洞。
 */
router.get('/:jobId', (req, res) => {
  const jobId = String(req.params.jobId || '')
  // jobId 是十六进制串，挡掉路径穿越
  if (!/^[a-f0-9]{4,64}$/i.test(jobId)) {
    return res.status(400).json({ error: '缩略图编号不合法' })
  }
  const file = path.join(thumbsDir(), `${jobId}.jpg`)
  try {
    if (!fs.existsSync(file)) return res.status(404).json({ error: '没有截图' })
    res.set('Content-Type', 'image/jpeg')
    res.set('Cache-Control', 'no-cache')
    fs.createReadStream(file).pipe(res)
  } catch {
    res.status(404).json({ error: '没有截图' })
  }
})

export default router
