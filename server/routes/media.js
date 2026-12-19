import express from 'express'
import { probe } from '../lib/ffmpeg.js'

const router = express.Router()

const SUPPORTED = ['.mp4', '.mov', '.mkv', '.avi', '.mp3', '.wav', '.m4a', '.flac', '.aac', '.ogg', '.wma']

/** 扩展名只做初筛，最终以 ffprobe 能否解析为准 */
export function extAllowed(filePath) {
  const idx = filePath.lastIndexOf('.')
  if (idx < 0) return false
  const ext = filePath.slice(idx).toLowerCase()
  return SUPPORTED.includes(ext)
}

/** 探测媒体信息 */
router.post('/probe', async (req, res) => {
  const { path: filePath } = req.body || {}
  if (!filePath) return res.status(400).json({ error: '缺少文件路径' })
  if (!extAllowed(filePath)) return res.status(400).json({ error: '不支持的文件格式' })
  try {
    const info = await probe(filePath)
    res.json(info)
  } catch (err) {
    res.status(400).json({ error: '文件无法解析，可能已损坏或受保护' })
  }
})

export default router
