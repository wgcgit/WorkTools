import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { workTempDir, uploadDir } from '../lib/paths.js'
import { loadSettings } from '../config.js'

const router = express.Router()

/** 只允许下载本应用自己产出的文件，避免变成任意文件读取口 */
function allowedRoots() {
  const roots = [path.resolve(workTempDir()), path.resolve(uploadDir())]
  const out = loadSettings().outputDir
  if (out) roots.push(path.resolve(out))
  return roots
}

function isAllowed(target) {
  const norm = path.resolve(target)
  return allowedRoots().some((root) => norm === root || norm.startsWith(root + path.sep))
}

/** 下载产物（服务器部署时产物在服务器上，前端用它把文件取回本地） */
router.get('/download', (req, res) => {
  const target = req.query.path || ''
  if (!target) return res.status(400).json({ error: '缺少路径' })
  if (!isAllowed(target)) return res.status(403).json({ error: '不允许下载该路径下的文件' })
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return res.status(404).json({ error: '文件不存在' })
  }
  const name = path.basename(target)
  res.set({
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
    'Content-Length': String(fs.statSync(target).size)
  })
  fs.createReadStream(target).pipe(res)
})

export default router
