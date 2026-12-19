import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { enqueue, getJob, listJobs, cancelJob, subscribe, currentJob } from '../lib/jobs.js'
import { convertToMp3, estimateSize, probe, isSilentOutput, isSilentLevel, QUALITY_PRESETS, compressVideo, extractThumb } from '../lib/ffmpeg.js'
import { uniqueOutputPath, taskTempDir, rmDirSafe, isUploadPath, cleanupUpload, thumbsDir, compressTargetDir, stripUploadPrefix } from '../lib/paths.js'
import { loadSettings } from '../config.js'
import { extAllowed, extAllowedVideo } from './media.js'
import {
  kbpsToKBps,
  kbPerSecToKbps,
  clampVideoBitrateKBps,
  targetWidth,
  targetHeight,
  audioBitrateFor
} from '../../shared/compress.js'
import os from 'node:os'

const router = express.Router()

/** 拖拽上传的文件没有源目录，产物落到设置里的输出目录，未设置则落 Downloads */
function outputTargetDir(src, requested, settings) {
  if (requested) return requested
  if (isUploadPath(src)) return settings.outputDir || path.join(os.homedir(), 'Downloads')
  return settings.outputDir || '' // 空 = 与源文件同目录
}

/** SSE：任务状态流 */
router.get('/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  })
  res.flushHeaders?.()
  const send = (job) => {
    res.write(`data: ${JSON.stringify(job)}\n\n`)
  }
  const unsub = subscribe(send)
  const ping = setInterval(() => res.write(': ping\n\n'), 20000)
  req.on('close', () => {
    clearInterval(ping)
    unsub()
  })
})

router.get('/', (req, res) => {
  res.json({ jobs: listJobs(), current: currentJob() })
})

router.get('/:id', (req, res) => {
  const job = getJob(req.params.id)
  if (!job) return res.status(404).json({ error: '任务不存在' })
  res.json(job)
})

router.post('/:id/cancel', (req, res) => {
  const ok = cancelJob(req.params.id)
  res.json({ ok })
})

/** 把校对后的文稿写回磁盘 */
router.post('/:id/text', async (req, res) => {
  const job = getJob(req.params.id)
  if (!job) return res.status(404).json({ error: '任务不存在' })
  if (!job.result?.outputPath) return res.status(400).json({ error: '这个任务没有可写回的文稿' })
  const { text } = req.body || {}
  if (typeof text !== 'string') return res.status(400).json({ error: '缺少文稿内容' })
  try {
    fs.writeFileSync(job.result.outputPath, text, 'utf8')
    res.json({ ok: true, outputPath: job.result.outputPath })
  } catch (err) {
    res.status(500).json({ error: `写回失败：${err.message}` })
  }
})

/** 视频转音频 */
router.post('/convert', async (req, res) => {
  const { path: src, quality, outputDir } = req.body || {}
  if (!src) return res.status(400).json({ error: '缺少文件路径' })
  if (!extAllowed(src)) return res.status(400).json({ error: '不支持的文件格式' })

  const settings = loadSettings()
  const effectiveQuality = QUALITY_PRESETS[quality]
    ? quality
    : QUALITY_PRESETS[settings.quality]
      ? settings.quality
      : 'standard'
  const preset = QUALITY_PRESETS[effectiveQuality]
  const targetDir = outputTargetDir(src, outputDir, settings)

  try {
    let meta = null
    const job = enqueue({
      type: 'convert',
      app: 'video-to-audio',
      validate: async ({ update }) => {
        const info = await probe(src)
        if (!info.hasAudio) {
          const err = new Error('这个文件里没有音频，换一个带音轨的文件')
          err.code = 'NO_AUDIO'
          throw err
        }
        meta = {
          name: info.name,
          duration: info.duration,
          estimatedSize: estimateSize(info.duration, preset.bitrate),
          hasAudio: true
        }
        update({ meta })
      },
      run: async ({ signal, setProgress, setMessage }) => {
        const out = uniqueOutputPath(src, '.mp3')
        const finalOut = targetDir
          ? uniqueOutputPath(path.join(targetDir, path.basename(out)), '.mp3')
          : out
        const tempDir = taskTempDir('convert-' + Date.now())
        const tempOut = path.join(tempDir, 'out.mp3')
        try {
          const { maxVolumeDb } = await convertToMp3({
            src,
            out: tempOut,
            quality: effectiveQuality,
            duration: meta?.duration || 0,
            signal,
            onProgress: (p) => setProgress(p, '转码中')
          })
          // 原子落盘：先写临时目录再搬到目标位置，避免半成品
          fs.mkdirSync(path.dirname(finalOut), { recursive: true })
          fs.renameSync(tempOut, finalOut)
          const size = fs.statSync(finalOut).size
          // 两条依据任一成立即判定为静音轨：输出体积过小，或整条轨的峰值音量听不见
          const silent = isSilentOutput(size) || isSilentLevel(maxVolumeDb)
          if (silent) setMessage('这个文件的音轨是静音，输出里没有有效声音')
          return {
            outputPath: finalOut,
            outputName: path.basename(finalOut),
            size,
            estimatedSize: meta?.estimatedSize || 0,
            maxVolumeDb: typeof maxVolumeDb === 'number' && Number.isFinite(maxVolumeDb) ? maxVolumeDb : null,
            // 纯静音轨：文件照留，但明确提示一声
            silent,
            warning: silent ? '这个文件的音轨是静音，输出里没有有效声音' : null
          }
        } finally {
          rmDirSafe(tempDir)
          if (isUploadPath(src)) cleanupUpload(src)
        }
      }
    })
    res.json(job)
  } catch (err) {
    res.status(err.code === 'QUEUE_FULL' ? 429 : 500).json({ error: err.message })
  }
})

/** 视频压缩 */
router.post('/compress', async (req, res) => {
  const { path: src, width, bitrateKBps, outputDir } = req.body || {}
  if (!src) return res.status(400).json({ error: '缺少文件路径' })
  if (!extAllowedVideo(src)) return res.status(400).json({ error: '不支持的文件格式' })

  const settings = loadSettings()
  const targetDir = compressTargetDir(src, outputDir, settings)

  try {
    let meta = null
    const job = enqueue({
      type: 'compress',
      app: 'video-compress',
      validate: async ({ update }) => {
        const info = await probe(src)
        if (!info.hasVideo) {
          const err = new Error('这个文件里没有视频轨，换一个带画面的文件')
          err.code = 'NO_VIDEO'
          throw err
        }
        meta = { info }
        update({ meta: { name: info.name, duration: info.duration, size: info.size } })
      },
      run: async ({ id, signal, setProgress, setMessage }) => {
        const info = meta?.info
        if (!info) throw new Error('文件无法解析，可能已损坏或受保护')

        // 分辨率：宽度是「意图」，这里按规格重算成生效值（宽高都必须是偶数）
        const displayW = info.displayWidth || info.videoWidth
        const displayH = info.displayHeight || info.videoHeight
        const wantWidth = Number.isFinite(Number(width)) && Number(width) > 0 ? Number(width) : displayW
        const outW = targetWidth(wantWidth, displayW)
        const outH = targetHeight(outW, displayW, displayH)

        // 码率：请求的是 KB/s（界面单位），ffmpeg 用 kbps
        const sourceKBps = kbpsToKBps(info.videoBitrateKbps)
        const wantKBps = Number.isFinite(Number(bitrateKBps)) && Number(bitrateKBps) > 0
          ? Number(bitrateKBps)
          : sourceKBps
        const videoKbps = kbPerSecToKbps(clampVideoBitrateKBps(wantKBps))
        const audioKbps = audioBitrateFor(info.audioBitrateKbps, info.hasAudio)

        // 落盘位置：默认与源文件同目录
        const dir = targetDir || path.dirname(src)
        // 上传的文件名带了时间戳前缀（防重名），产物名里去掉，用回原始文件名
        let stem = path.basename(src, path.extname(src))
        if (isUploadPath(src)) stem = stripUploadPrefix(stem)
        // 扩展名要一起传进去，否则带点的源名会被截成 v1.mp4
        const finalOut = uniqueOutputPath(path.join(dir, `${stem}_压缩.mp4`), '.mp4')

        const tempDir = taskTempDir('compress-' + Date.now())
        const tempOut = path.join(tempDir, 'out.mp4')
        try {
          setMessage('压缩中')
          await compressVideo({
            src,
            out: tempOut,
            width: outW,
            height: outH,
            videoKbps,
            audioKbps,
            hasAudio: info.hasAudio,
            videoStreamIndex: info.videoStreamIndex,
            audioStreamIndex: info.audioStreamIndex,
            duration: info.duration || 0,
            signal,
            onProgress: (p) => setProgress(p, '压缩中')
          })

          // 原子落盘：临时目录 → 目标位置
          fs.mkdirSync(path.dirname(finalOut), { recursive: true })
          try {
            fs.renameSync(tempOut, finalOut)
          } catch (err) {
            // 临时目录在 C 盘、源在 D 盘时跨卷 rename 会抛 EXDEV，退回拷贝
            if (err.code !== 'EXDEV') throw err
            try {
              fs.copyFileSync(tempOut, finalOut)
            } catch (copyErr) {
              // 别在用户目录里留半截文件
              try { fs.rmSync(finalOut, { force: true }) } catch { /* ignore */ }
              throw copyErr
            }
          }

          // 结果一律取产物实测值，不回显请求参数
          let size = 0
          try { size = fs.statSync(finalOut).size } catch { size = 0 }
          let outInfo = null
          try { outInfo = await probe(finalOut) } catch { outInfo = null }

          // 截图从最终产物抽（临时文件马上会被删），失败不算压缩失败
          const thumbOk = await extractThumb({
            src: finalOut,
            out: path.join(thumbsDir(), `${id}.jpg`),
            at: info.duration >= 1 ? 1 : 0
          })
          if (!thumbOk) setMessage('压缩完成，但没能截出预览图')

          return {
            outputPath: finalOut,
            outputName: path.basename(finalOut),
            size,
            width: outInfo?.videoWidth || outW,
            height: outInfo?.videoHeight || outH,
            bitrateKBps: outInfo?.videoBitrateKbps
              ? kbpsToKBps(outInfo.videoBitrateKbps)
              : clampVideoBitrateKBps(wantKBps),
            duration: outInfo?.duration || info.duration || 0,
            source: {
              width: displayW,
              height: displayH,
              bitrateKBps: sourceKBps,
              size: info.size || 0,
              duration: info.duration || 0
            }
          }
        } finally {
          rmDirSafe(tempDir)
          if (isUploadPath(src)) cleanupUpload(src)
        }
      }
    })
    res.json(job)
  } catch (err) {
    res.status(err.code === 'QUEUE_FULL' ? 429 : 500).json({ error: err.message })
  }
})

/** 音视频文案提取 */
router.post('/transcribe', async (req, res) => {
  const { path: src, outputDir } = req.body || {}
  if (!src) return res.status(400).json({ error: '缺少文件路径' })
  if (!extAllowed(src)) return res.status(400).json({ error: '不支持的文件格式' })
  const settings = loadSettings()

  try {
    const job = enqueue({
      type: 'transcribe',
      app: 'audio-to-text',
      validate: async ({ update }) => {
        const info = await probe(src)
        if (!info.hasAudio) {
          const err = new Error('这个文件里没有音频，换一个带音轨的文件')
          err.code = 'NO_AUDIO'
          throw err
        }
        update({ meta: { name: info.name, duration: info.duration } })
      },
      run: async (ctx) => {
        const { runTranscribe } = await import('../lib/transcribe/pipeline.js')
        return runTranscribe({
          src,
          settings,
          outputDir: outputTargetDir(src, outputDir, settings),
          ...ctx
        })
      }
    })
    res.json(job)
  } catch (err) {
    res.status(err.code === 'QUEUE_FULL' ? 429 : 500).json({ error: err.message })
  }
})

export default router
