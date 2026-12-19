import express from 'express'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs'
import { pickFiles, pickDirectory, revealInExplorer, openFolder } from '../lib/picker.js'

const router = express.Router()

/** 运行环境信息：前端据此决定用原生对话框还是浏览器上传 */
router.get('/info', (_req, res) => {
  res.json({
    platform: process.platform,
    // 原生对话框靠 PowerShell（Windows 独有），Linux 服务器上只能走浏览器上传
    picker: process.platform === 'win32',
    version: '1.0.0'
  })
})

/** 弹原生对话框选文件 */
router.post('/pick-files', async (req, res) => {
  try {
    const paths = await pickFiles(req.body || {})
    const files = paths.map((p) => {
      let size = 0
      try {
        size = fs.statSync(p).size
      } catch {
        /* ignore */
      }
      return { path: p, name: path.basename(p), size }
    })
    res.json({ paths: files })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/** 弹原生对话框选目录 */
router.post('/pick-dir', async (req, res) => {
  try {
    const dir = await pickDirectory(req.body || {})
    res.json({ path: dir || '' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/** 在资源管理器中定位到文件 */
router.post('/reveal', async (req, res) => {
  const { path: target } = req.body || {}
  if (!target) return res.status(400).json({ error: '缺少路径' })
  const ok = await revealInExplorer(target)
  res.json({ ok })
})

/** 打开目录 */
router.post('/open', async (req, res) => {
  const { path: target } = req.body || {}
  if (!target) return res.status(400).json({ error: '缺少路径' })
  const ok = await openFolder(target)
  res.json({ ok })
})

/** 常用目录 */
router.get('/home', (req, res) => {
  const home = os.homedir()
  const dirs = {
    home,
    desktop: path.join(home, 'Desktop'),
    downloads: path.join(home, 'Downloads'),
    documents: path.join(home, 'Documents')
  }
  for (const key of Object.keys(dirs)) {
    if (!fs.existsSync(dirs[key])) dirs[key] = home
  }
  res.json(dirs)
})

export default router
