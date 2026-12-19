import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureDirs } from './config.js'
import mediaRoutes from './routes/media.js'
import jobRoutes from './routes/jobs.js'
import fsRoutes from './routes/fs.js'
import settingsRoutes from './routes/settings.js'
import termsRoutes from './routes/terms.js'
import uploadRoutes from './routes/upload.js'
import filesRoutes from './routes/files.js'
import thumbsRoutes from './routes/thumbs.js'
import { cleanupStaleTemp, thumbsCleanup } from './lib/paths.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

export function createApp({ serveStatic = true } = {}) {
  ensureDirs()

  const app = express()
  app.use(express.json({ limit: '4mb' }))

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'worktools-server', version: 1 })
  })

  app.use('/api/media', mediaRoutes)
  app.use('/api/jobs', jobRoutes)
  app.use('/api/fs', fsRoutes)
  app.use('/api/settings', settingsRoutes)
  app.use('/api/terms', termsRoutes)
  app.use('/api/upload', uploadRoutes)
  app.use('/api/files', filesRoutes)
  app.use('/api/thumbs', thumbsRoutes)

  // 生产环境：同进程托管构建好的前端
  const dist = path.join(ROOT, 'dist')
  if (serveStatic && fs.existsSync(dist)) {
    app.use(express.static(dist))
    app.get(/^(?!\/api\/).*/, (req, res) => {
      res.sendFile(path.join(dist, 'index.html'))
    })
  }

  app.use((err, req, res, next) => {
    console.error('[server]', err)
    res.status(err.status || 500).json({ error: err.message || '服务器内部错误' })
  })

  return app
}

// 入口判断：
//   - 直接 node server/index.js 启动；
//   - pm2 启动时 argv[1] 指向 pm2 的 ProcessContainerFork.js，
//     真正的入口在 pm_exec_path 里。
const entry = process.argv[1] ? path.resolve(process.argv[1]) : ''
const pm2Entry = process.env.pm_exec_path ? path.resolve(process.env.pm_exec_path) : ''
const selfPath = fileURLToPath(import.meta.url)
const isMain =
  selfPath === entry ||
  entry.replace(/\\/g, '/').endsWith('/server/index.js') ||
  (!!pm2Entry && selfPath === pm2Entry)

if (isMain) {
  const PORT = Number(process.env.PORT || 8787)
  // 启动时清一次上次崩溃留下的临时残留
  const removed = cleanupStaleTemp()
  if (removed.length) {
    console.log(`[worktools] 已清理 ${removed.length} 处临时残留`)
  }
  // 缩略图目录只增不减，顺手清掉 30 天前的
  const oldThumbs = thumbsCleanup()
  if (oldThumbs.length) {
    console.log(`[worktools] 已清理 ${oldThumbs.length} 张过期缩略图`)
  }
  createApp().listen(PORT, '0.0.0.0', () => {
    console.log(`[worktools] 本地服务已启动: http://127.0.0.1:${PORT}`)
  })
}

export default createApp
