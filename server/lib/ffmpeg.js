import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { displayDimensions, MAX_AUDIO_BITRATE_KBPS } from '../../shared/compress.js'

const require = createRequire(import.meta.url)

let FFMPEG = null
let FFPROBE = null

/**
 * ffmpeg 可执行文件路径：
 *   1) 环境变量 FFMPEG_PATH
 *   2) 系统 PATH 上的 ffmpeg（服务器/Linux 部署走这条）
 *   3) 打包进来的 ffmpeg-static（Windows 本地）
 */
export function ffmpegPath() {
  if (FFMPEG) return FFMPEG
  if (process.env.FFMPEG_PATH) {
    FFMPEG = process.env.FFMPEG_PATH
    return FFMPEG
  }
  if (process.platform !== 'win32') {
    // Linux 部署：优先 @ffmpeg-installer（npm 包自带二进制，不依赖 GitHub 下载）
    const installers = [
      '@ffmpeg-installer/ffmpeg',
      `@ffmpeg-installer/${process.platform}-${process.arch}`
    ]
    for (const name of installers) {
      try {
        const installer = require(name)
        const p = installer?.path || installer?.default?.path
        if (p) {
          FFMPEG = p
          return FFMPEG
        }
      } catch {
        /* 试下一个 */
      }
    }
    FFMPEG = 'ffmpeg'
    return FFMPEG
  }
  try {
    FFMPEG = require('ffmpeg-static')
  } catch {
    FFMPEG = 'ffmpeg'
  }
  if (FFMPEG && !path.isAbsolute(FFMPEG)) {
    // ffmpeg-static 在部分平台导出 default
    FFMPEG = FFMPEG.default || FFMPEG
  }
  return FFMPEG
}

export function ffprobePath() {
  return 'ffprobe'
}

/** 跑一个子进程，收集 stdout/stderr，支持中途 abort */
export function run(bin, args, { onStdout, signal, cwd, allowNonZero = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, windowsHide: true })
    let stdout = ''
    let stderr = ''
    let settled = false

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    const onAbort = () => {
      try {
        child.kill('SIGTERM')
      } catch {
        /* ignore */
      }
    }
    if (signal) {
      if (signal.aborted) {
        onAbort()
      } else {
        signal.addEventListener('abort', onAbort, { once: true })
      }
    }

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      stdout += d
      if (onStdout) onStdout(d)
    })
    child.stderr.on('data', (d) => {
      stderr += d
    })
    child.on('error', (err) => {
      if (settled) return
      settled = true
      cleanup()
      reject(err)
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      cleanup()
      if (code === 0 || allowNonZero) resolve({ stdout, stderr, code })
      else {
        const err = new Error(`${path.basename(bin)} 退出码 ${code}`)
        err.stderr = stderr
        err.stdout = stdout
        reject(err)
      }
    })
  })
}

/**
 * 解析 ffmpeg 的 stderr，抽出各条流的信息。
 *
 * 为什么要按「流块」解析：ffmpeg 打印的分辨率、码率常常落在折行的续行上
 * （编码名越长越容易折），单行正则看不见它们。流块 = 从 `Stream #` 到下一个
 * `Stream #`（或文末）之间的全部文本。
 *
 * @param {string} stderr ffmpeg -i 的输出
 * @returns {{containerBitrateKbps: number, video: object|null, audio: object|null}}
 */
export function parseStreams(stderr) {
  const text = String(stderr || '')
  const header = text.split('Stream #')[0] || ''

  // 容器总码率（含音频），作为流码率缺失时的兜底
  const totalMatch = header.match(/bitrate:\s*(\d+)\s*kb\/s/i)
  const containerBitrateKbps = totalMatch ? Number(totalMatch[1]) : 0

  const blocks = []
  const blockRe = /Stream #(\d+):(\d+)([^\n]*)\n?([\s\S]*?)(?=Stream #|$)/g
  let m
  while ((m = blockRe.exec(text)) !== null) {
    blocks.push({
      index: Number(m[2]),
      body: `${m[3]}\n${m[4]}`
    })
  }

  const videoBlocks = blocks.filter((b) => /Video:/.test(b.body))
  const audioBlocks = blocks.filter((b) => /Audio:/.test(b.body))

  // 封面图也是视频流，但标记是「(attached pic)」（带空格，下划线形式 ffmpeg 从不输出）
  const realVideo = videoBlocks.find((b) => !/attached pic/.test(b.body))
  const audio = audioBlocks[0] || null

  let video = null
  if (realVideo) {
    const body = realVideo.body
    const sizeMatch = body.match(/(\d{2,5})x(\d{2,5})/)
    const codecMatch = body.match(/Video:\s*([a-zA-Z0-9_]+)/)
    // 像素格式：锚在分辨率前面，且括号可有可无（AVI 的像素格式没有括号）
    const pixMatch = body.match(/,\s*([a-z0-9]{4,12})(?:\([^)]*\))?,\s*\d+x\d+/)
    const rotMatch = body.match(/displaymatrix: rotation of (-?[\d.]+) degrees/i)
    // 码率取分辨率之后的第一个 kb/s（分辨率之前的那条是容器总码率）
    let bitrateKbps = 0
    if (sizeMatch) {
      const after = body.slice(sizeMatch.index + sizeMatch[0].length)
      const br = after.match(/(\d+)\s*kb\/s/i)
      if (br) bitrateKbps = Number(br[1])
    }
    let rotation = 0
    if (rotMatch) {
      rotation = Math.abs(Math.round(Number(rotMatch[1]))) % 360
    }
    video = {
      streamIndex: realVideo.index,
      width: sizeMatch ? Number(sizeMatch[1]) : 0,
      height: sizeMatch ? Number(sizeMatch[2]) : 0,
      bitrateKbps,
      codec: codecMatch ? codecMatch[1] : '',
      pixFmt: pixMatch ? pixMatch[1] : '',
      rotation
    }
  }

  let audioInfo = null
  if (audio) {
    const br = audio.body.match(/(\d+)\s*kb\/s/i)
    audioInfo = {
      streamIndex: audio.index,
      bitrateKbps: br ? Number(br[1]) : 0
    }
  }

  return { containerBitrateKbps, video, audio: audioInfo }
}

/**
 * 探测媒体信息。
 * 用 ffmpeg 自己读（ffprobe-static 的预编译二进制在部分网络环境下拿不到可用文件），
 * 解析 ffmpeg 输出的 Duration 与流信息。
 */
export async function probe(filePath) {
  const { stderr } = await run(ffmpegPath(), ['-hide_banner', '-i', filePath], { allowNonZero: true })
  if (/Invalid data found|moov atom not found|Invalid argument|does not contain any stream/i.test(stderr)) {
    throw new Error('文件无法解析，可能已损坏或受保护')
  }
  const durationMatch = stderr.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/)
  const duration = durationMatch
    ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
    : 0
  const audioMatch = stderr.match(/Stream #\d+:\d+.*?: Audio:\s*([a-zA-Z0-9_]+)/)
  const sampleRateMatch = stderr.match(/Stream #\d+:\d+.*?: Audio:.*?(\d{4,6})\s*Hz/)
  const channelsMatch = stderr.match(/Stream #\d+:\d+.*?: Audio:.*?Hz,\s*([a-zA-Z0-9.]+)/)

  // 流信息按「流块」解析（分辨率/码率常在折行的续行上，单行正则看不见）
  const streams = parseStreams(stderr)
  const video = streams.video
  const audioStream = streams.audio
  const hasVideo = Boolean(video)
  const hasAudio = Boolean(audioStream)

  let size = 0
  try {
    size = fs.statSync(filePath).size
  } catch {
    size = 0
  }
  if (!durationMatch && !audioMatch && !hasAudio) {
    throw new Error('文件无法解析，可能已损坏或受保护')
  }
  // 显示方向的宽高（竖拍手机：编码 1920×1080、显示 1080×1920）
  const display = video
    ? displayDimensions(video.width, video.height, video.rotation)
    : { width: 0, height: 0 }
  return {
    path: filePath,
    name: path.basename(filePath),
    duration: Number.isFinite(duration) ? duration : 0,
    size,
    format: (stderr.match(/Input #0, ([^,]+),/) || [])[1] || '',
    hasAudio,
    hasVideo,
    audioCodec: audioMatch ? audioMatch[1] : '',
    sampleRate: sampleRateMatch ? Number(sampleRateMatch[1]) : 0,
    channels: channelsMatch ? channelsMatch[1] : '',
    // —— 视频压缩用到的字段 ——
    videoWidth: video ? video.width : 0,
    videoHeight: video ? video.height : 0,
    displayWidth: display.width,
    displayHeight: display.height,
    videoBitrateKbps: video?.bitrateKbps || streams.containerBitrateKbps || 0,
    audioBitrateKbps: audioStream?.bitrateKbps || 0,
    videoCodec: video?.codec || '',
    videoPixFmt: video?.pixFmt || '',
    videoStreamIndex: video ? video.streamIndex : -1,
    audioStreamIndex: audioStream ? audioStream.streamIndex : -1,
    rotation: video?.rotation || 0
  }
}

/** 音质档位 */
export const QUALITY_PRESETS = {
  standard: { label: '标准', sampleRate: 16000, channels: 1, bitrate: '64k' },
  high: { label: '高音质', sampleRate: 44100, channels: 2, bitrate: '192k' }
}

/** 估算输出体积（字节）：码率 × 时长 / 8 */
export function estimateSize(durationSec, bitrate) {
  const kbps = parseInt(String(bitrate).replace(/k$/i, ''), 10)
  if (!kbps || !durationSec) return 0
  return Math.round((kbps * 1000 * durationSec) / 8)
}

/**
 * 输出小于 1 KB 视为「没有有效声音」（纯静音轨）。
 * 文件仍然保留，只是明确告诉用户一声。
 */
export const SILENT_OUTPUT_BYTES = 1024

export function isSilentOutput(sizeBytes) {
  return Number(sizeBytes) > 0 && Number(sizeBytes) < SILENT_OUTPUT_BYTES
}

/** 峰值音量低于这个值（dBFS）视为没有有效声音 */
export const SILENT_MAX_VOLUME_DB = -50

/** 解析 volumedetect 的输出；取不到返回 null */
export function parseMaxVolumeDb(stderr) {
  if (!stderr) return null
  const match = stderr.match(/max_volume:\s*(-?[\d.]+|-?inf)\s*dB/i)
  if (!match) return null
  const raw = match[1].toLowerCase()
  if (raw === '-inf') return -Infinity
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

/** 峰值音量低到听不见就算静音轨 */
export function isSilentLevel(maxVolumeDb) {
  return typeof maxVolumeDb === 'number' && maxVolumeDb <= SILENT_MAX_VOLUME_DB
}

/**
 * 转 mp3。进度由 -progress pipe:1 上报的 out_time_us 换算成百分比。
 * 顺带用 volumedetect 过滤器量一下峰值音量（不改动音频，零额外开销），
 * 用来判断源文件是不是一条纯静音的轨。
 */
export async function convertToMp3({ src, out, quality = 'standard', duration = 0, onProgress, signal }) {
  const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.standard
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-i', src,
    '-vn', '-sn', '-dn',
    '-af', 'volumedetect',
    '-c:a', 'libmp3lame',
    '-ar', String(preset.sampleRate),
    '-ac', String(preset.channels),
    '-b:a', preset.bitrate,
    '-progress', 'pipe:1',
    '-nostats',
    out
  ]
  let buf = ''
  const { stderr } = await run(ffmpegPath(), args, {
    signal,
    onStdout: (chunk) => {
      buf += chunk
      const lines = buf.split('\n')
      buf = lines.pop() || ''
      for (const line of lines) {
        const idx = line.indexOf('=')
        if (idx < 0) continue
        const key = line.slice(0, idx).trim()
        const value = line.slice(idx + 1).trim()
        if (key === 'out_time_us' && duration > 0) {
          const sec = Number(value) / 1_000_000
          if (Number.isFinite(sec) && onProgress) onProgress(Math.min(1, sec / duration))
        }
        if (key === 'out_time_ms') {
          // ffmpeg 有时把微秒写成毫秒键名，兼容处理
          const sec = Number(value) / 1_000_000
          if (duration > 0 && Number.isFinite(sec) && sec > 0 && onProgress) {
            onProgress(Math.min(1, sec / duration))
          }
        }
      }
    }
  })
  if (onProgress) onProgress(1)
  return { out, maxVolumeDb: parseMaxVolumeDb(stderr) }
}

/**
 * 拼出压缩视频的 ffmpeg 参数（单独导出，方便单测）。
 *
 * 码率都是 **ffmpeg 的 kbps**（不是界面上的 KB/s），换算在 shared/compress.js 里做。
 */
export function buildCompressArgs({
  src,
  out,
  width,
  height,
  videoKbps,
  audioKbps = 0,
  hasAudio = false,
  videoStreamIndex = 0,
  audioStreamIndex = -1
}) {
  const mapArgs = ['-map', `0:${videoStreamIndex}`]
  if (hasAudio && audioStreamIndex >= 0) mapArgs.push('-map', `0:${audioStreamIndex}?`)

  // 命令里绝不能出现 `-b:a 0k`：ffmpeg 会把 0 当成「不指定码率」，
  // 退化成编码器默认码率，行为不可控。兜底 128 kbps。
  const audioRate = Number(audioKbps) > 0 ? Math.round(audioKbps) : MAX_AUDIO_BITRATE_KBPS

  return [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-i', src,
    ...mapArgs,
    '-sn', '-dn',
    '-vf', `scale=${width}:${height},setsar=1`,
    '-pix_fmt', 'yuv420p',
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-b:v', `${videoKbps}k`,
    '-maxrate', `${videoKbps}k`,
    '-bufsize', `${videoKbps * 2}k`,
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', `${audioRate}k`] : ['-an']),
    '-movflags', '+faststart',
    '-progress', 'pipe:1',
    '-nostats',
    out
  ]
}

/**
 * 压缩视频：重编码成 mp4（H.264 + AAC）。
 *
 * 参数里的码率都是 **ffmpeg 的 kbps**（不是界面上的 KB/s），
 * 换算在 shared/compress.js 里做。
 */
export async function compressVideo({
  src,
  out,
  width,
  height,
  videoKbps,
  audioKbps = 0,
  hasAudio = false,
  videoStreamIndex = 0,
  audioStreamIndex = -1,
  duration = 0,
  onProgress,
  signal
}) {
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const args = buildCompressArgs({
    src,
    out,
    width,
    height,
    videoKbps,
    audioKbps,
    hasAudio,
    videoStreamIndex,
    audioStreamIndex
  })

  let buf = ''
  try {
    await run(ffmpegPath(), args, {
      signal,
      onStdout: (chunk) => {
        buf += chunk
        const lines = buf.split('\n')
        buf = lines.pop() || ''
        for (const line of lines) {
          const idx = line.indexOf('=')
          if (idx < 0) continue
          const key = line.slice(0, idx).trim()
          const value = line.slice(idx + 1).trim()
          // ffmpeg 有时把微秒写成毫秒键名，两个都认
          if ((key === 'out_time_us' || key === 'out_time_ms') && duration > 0) {
            const sec = Number(value) / 1_000_000
            if (Number.isFinite(sec) && sec > 0 && onProgress) {
              onProgress(Math.min(1, sec / duration))
            }
          }
        }
      }
    })
  } catch (err) {
    // 把 ffmpeg 的机器话换成用户能懂的一句，原始日志留在 stderr 里
    const e = new Error('压缩失败，这个视频处理不下来，换一个试试')
    e.code = 'COMPRESS_FAILED'
    e.stderr = err.stderr || ''
    throw e
  }
  if (onProgress) onProgress(1)
  return { out }
}

/**
 * 抽一帧存成 jpg（结果页的截图）。
 * 失败不算压缩任务失败 —— 调用方自己决定怎么降级。
 */
export async function extractThumb({ src, out, at = 1 }) {
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-ss', String(at),
    '-i', src,
    '-frames:v', '1',
    '-vf', 'scale=640:-2',
    '-update', '1',
    out
  ]
  try {
    await run(ffmpegPath(), args, { allowNonZero: true })
  } catch {
    return false
  }
  try {
    return fs.statSync(out).size > 0
  } catch {
    return false
  }
}

/** 抽音轨为 16 kHz 单声道 PCM WAV（转写链路专用，不经 mp3 中转） */export async function extractWav({ src, out, duration = 0, onProgress, signal }) {
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const args = [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-i', src,
    '-vn', '-sn', '-dn',
    '-ac', '1',
    '-ar', '16000',
    '-c:a', 'pcm_s16le',
    '-progress', 'pipe:1',
    '-nostats',
    out
  ]
  let buf = ''
  await run(ffmpegPath(), args, {
    signal,
    onStdout: (chunk) => {
      buf += chunk
      const lines = buf.split('\n')
      buf = lines.pop() || ''
      for (const line of lines) {
        const idx = line.indexOf('=')
        if (idx < 0) continue
        const key = line.slice(0, idx).trim()
        const value = line.slice(idx + 1).trim()
        if ((key === 'out_time_us' || key === 'out_time_ms') && duration > 0) {
          const sec = Number(value) / 1_000_000
          if (Number.isFinite(sec) && onProgress) onProgress(Math.min(1, sec / duration))
        }
      }
    }
  })
  if (onProgress) onProgress(1)
  return out
}
