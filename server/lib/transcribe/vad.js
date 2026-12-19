import fs from 'node:fs'
import path from 'node:path'
import { MODELS_DIR } from '../../config.js'

/**
 * Silero VAD：按静音切段，单段不超过 30 秒，相邻段重叠 0.4 秒。
 * 模型文件：~/.worktools/models/silero_vad.onnx
 */

const WINDOW = 512 // 16k 下的 32ms
const STATE_SHAPE = [2, 1, 128]

export function vadModelPath() {
  return path.join(MODELS_DIR, 'silero_vad.onnx')
}

export function vadModelReady() {
  return fs.existsSync(vadModelPath())
}

let sessionPromise = null
let ortPromise = null

async function getOrt() {
  if (!ortPromise) ortPromise = import('onnxruntime-node')
  return ortPromise
}

async function getSession() {
  if (sessionPromise) return sessionPromise
  sessionPromise = (async () => {
    if (!vadModelReady()) {
      throw new Error(
        `缺少 Silero VAD 模型：${vadModelPath()}。请先运行 npm run fetch-models 下载本地识别模型。`
      )
    }
    const ort = await getOrt()
    return ort.InferenceSession.create(vadModelPath(), {
      executionProviders: ['cpu'],
      graphOptimizationLevel: 'all'
    })
  })()
  return sessionPromise
}

/** 逐窗判断是不是人声，返回每窗的概率（0~1） */
export async function speechProbabilities(samples, sampleRate = 16000) {
  const session = await getSession()
  const ort = await getOrt()
  const probs = []
  let state = new ort.Tensor('float32', new Float32Array(2 * 1 * 128), STATE_SHAPE)
  const total = Math.floor(samples.length / WINDOW)
  for (let i = 0; i < total; i += 1) {
    const chunk = samples.slice(i * WINDOW, (i + 1) * WINDOW)
    const input = new ort.Tensor('float32', chunk, [1, WINDOW])
    const sr = new ort.Tensor('int64', BigInt64Array.from([BigInt(sampleRate)]), [])
    const out = await session.run({ input, state, sr })
    probs.push(Number(out.output.data[0]))
    state = out.stateN
  }
  return probs
}

/**
 * 由窗口概率切出语音段。
 * @returns {Array<{startMs:number, endMs:number}>}
 */
export function segmentsFromProbs(probs, sampleRate = 16000, opts = {}) {
  const threshold = opts.threshold ?? 0.5
  const minSilenceMs = opts.minSilenceMs ?? 500
  const maxSegmentSec = opts.maxSegmentSec ?? 30
  const overlapSec = opts.overlapSec ?? 0.4
  const windowMs = (WINDOW / sampleRate) * 1000
  const minSilenceWindows = Math.max(1, Math.round(minSilenceMs / windowMs))

  // 先标记每个窗是否为人声
  const isSpeech = probs.map((p) => p >= threshold)

  // 找出人声连续区间
  const regions = []
  let start = -1
  for (let i = 0; i < isSpeech.length; i += 1) {
    if (isSpeech[i] && start < 0) start = i
    if ((!isSpeech[i] || i === isSpeech.length - 1) && start >= 0) {
      const end = isSpeech[i] ? i : i - 1
      regions.push([start, end])
      start = -1
    }
  }

  // 合并间隔很短的静音
  const merged = []
  for (const region of regions) {
    const last = merged[merged.length - 1]
    if (last && region[0] - last[1] - 1 <= minSilenceWindows) {
      last[1] = region[1]
    } else {
      merged.push([...region])
    }
  }

  // 转成毫秒区间，并按最大时长切开
  const out = []
  for (const [s, e] of merged) {
    let startMs = s * windowMs
    const endMs = (e + 1) * windowMs
    while (endMs - startMs > maxSegmentSec * 1000) {
      out.push({ startMs, endMs: startMs + maxSegmentSec * 1000 })
      startMs += maxSegmentSec * 1000
    }
    if (endMs > startMs) out.push({ startMs, endMs })
  }

  // 相邻段重叠 0.4 秒
  const overlapMs = overlapSec * 1000
  for (let i = 0; i < out.length - 1; i += 1) {
    out[i].endMs = Math.min(out[i].endMs, out[i + 1].startMs + overlapMs)
  }

  return out
}

/** 完整流程：采样 → 概率 → 分段 */
export async function segmentByVad(samples, sampleRate, opts = {}) {
  const probs = await speechProbabilities(samples, sampleRate)
  return segmentsFromProbs(probs, sampleRate, opts)
}
