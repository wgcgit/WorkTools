import express from 'express'
import path from 'node:path'
import { probe } from '../lib/ffmpeg.js'
import { findOriginalFile } from '../lib/paths.js'

const router = express.Router()

const SUPPORTED = ['.mp4', '.mov', '.mkv', '.avi', '.mp3', '.wav', '.m4a', '.flac', '.aac', '.ogg', '.wma']

/** 视频压缩专用的扩展名白名单（另两个应用的入参范围不受本期影响） */
const SUPPORTED_VIDEO = ['.mp4', '.mov', '.mkv', '.avi', '.webm', '.m4v']

/** 扩展名只做初筛，最终以 ffprobe 能否解析为准 */
export function extAllowed(filePath) {
  const idx = filePath.lastIndexOf('.')
  if (idx < 0) return false
  const ext = filePath.slice(idx).toLowerCase()
  return SUPPORTED.includes(ext)
}

/** 视频压缩的扩展名白名单 */
export function extAllowedVideo(filePath) {
  const idx = filePath.lastIndexOf('.')
  if (idx < 0) return false
  const ext = filePath.slice(idx).toLowerCase()
  return SUPPORTED_VIDEO.includes(ext)
}

/** 探测媒体信息 */
router.post('/probe', async (req, res) => {
  const { path: filePath } = req.body || {}
  if (!filePath) return res.status(400).json({ error: '缺少文件路径' })
  // probe 只读元信息，所以放行视频扩展名；任务入参另有各自的白名单
  if (!extAllowed(filePath) && !extAllowedVideo(filePath)) {
    return res.status(400).json({ error: '不支持的文件格式' })
  }
  try {
    const info = await probe(filePath)
    res.json(info)
  } catch (err) {
    res.status(400).json({ error: '文件无法解析，可能已损坏或受保护' })
  }
})

/**
 * 找回拖拽上传文件的原始位置。
 * 浏览器不给真实路径，只能反查本机：按「文件名 + 大小」在常见目录里找，
 * 命中唯一一个才返回（多个候选不敢猜）。
 */
router.post('/find-origin', async (req, res) => {
  const { name, size } = req.body || {}
  if (!name) return res.status(400).json({ error: '缺少文件名' })
  try {
    const found = await findOriginalFile(name, Number(size) || null)
    res.json(found ? { found: true, path: found, dir: path.dirname(found) } : { found: false })
  } catch (err) {
    res.json({ found: false })
  }
})

export default router