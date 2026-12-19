import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { MODELS_DIR } from '../../config.js'

/**
 * 识别引擎抽象：给一段 16k 单声道采样，返回识别文本。
 * 两条落地路线：
 *   1) sherpa-onnx：本地 ONNX 模型（首选，体积小、无额外运行时）
 *   2) python worker：本地 funasr 进程（模型从 ModelScope 拉，功能等价）
 */

export const SENSE_VOICE_DIR = path.join(MODELS_DIR, 'sense-voice')

export function senseVoiceModelPath() {
  return path.join(SENSE_VOICE_DIR, 'model.onnx')
}

export function senseVoiceReady() {
  return fs.existsSync(senseVoiceModelPath()) && fs.existsSync(path.join(SENSE_VOICE_DIR, 'tokens.txt'))
}

let enginePromise = null

export function getEngine() {
  if (!enginePromise) {
    enginePromise = createEngine().catch((err) => {
      enginePromise = null
      throw err
    })
  }
  return enginePromise
}

async function createEngine() {
  const want = (process.env.WORKTOOLS_ENGINE || 'auto').toLowerCase()
  if (want !== 'python' && senseVoiceReady()) {
    return createSherpaEngine()
  }
  if (want === 'sherpa') {
    throw new Error(
      `指定了 sherpa 引擎，但本地没有 SenseVoice ONNX 模型（应放在 ${SENSE_VOICE_DIR}）。`
    )
  }
  return createPythonEngine()
}

/**
 * sherpa-onnx 路线（ONNX int8，内存占用小，适合小内存服务器）。
 * 优先用原生包 sherpa-onnx-node（多线程），没有就退回 WASM 包 sherpa-onnx。
 * 两者的 API 略有差别，这里各写一份调用。
 */
async function createSherpaEngine() {
  const modelPath = senseVoiceModelPath()
  const tokensPath = path.join(SENSE_VOICE_DIR, 'tokens.txt')

  let sherpa = null
  let native = false
  try {
    sherpa = await import('sherpa-onnx-node')
    native = true
  } catch {
    try {
      sherpa = await import('sherpa-onnx')
    } catch {
      throw new Error(
        '检测到本地 SenseVoice ONNX 模型，但没有装 sherpa-onnx。请执行 npm i sherpa-onnx（或 npm i sherpa-onnx-node），或改用 funasr 路线。'
      )
    }
  }
  const api = sherpa.default || sherpa

  const config = {
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      senseVoice: {
        model: modelPath,
        language: 'auto',
        useInverseTextNormalization: 1
      },
      tokens: tokensPath,
      numThreads: 2,
      provider: 'cpu',
      debug: 0,
      modelType: 'sense_voice',
      decodingMethod: 'greedy_search'
    },
    decodingMethod: 'greedy_search'
  }

  let recognizer
  if (native) {
    recognizer = new api.OfflineRecognizer({
      modelConfig: {
        senseVoice: {
          model: modelPath,
          language: 'auto',
          useInverseTextNormalization: 1
        },
        tokens: tokensPath,
        numThreads: 2,
        provider: 'cpu',
        debug: 0
      }
    })
  } else {
    recognizer = api.createOfflineRecognizer(config)
  }

  return {
    name: native ? 'sherpa-onnx-node/sense-voice' : 'sherpa-onnx-wasm/sense-voice',
    async transcribe(samples, sampleRate) {
      const stream = recognizer.createStream()
      if (native) {
        stream.acceptWaveform({ samples, sampleRate })
      } else {
        stream.acceptWaveform(sampleRate, samples)
      }
      recognizer.decode(stream)
      const result = recognizer.getResult(stream)
      let text = result?.text || ''
      // SenseVoice 会带上语言/情绪标记，剥掉
      text = text.replace(/<\|[^|]*\|>/g, '').trim()
      return text
    }
  }
}

/** 检查本机 Python 依赖是否齐备 */
async function checkPythonDeps(python) {
  const { spawnSync } = await import('node:child_process')
  const res = spawnSync(python, ['-c', 'import funasr, modelscope'], { encoding: 'utf8', windowsHide: true })
  if (res.status !== 0) {
    throw new Error(
      '本机缺少识别依赖。请先执行：pip install funasr modelscope，再执行 python scripts/fetch_models.py 下载模型。'
    )
  }
}

/** Python funasr 路线：常驻进程，按行收 JSON，收行回 JSON */
async function createPythonEngine() {
  const python = process.env.WORKTOOLS_PYTHON || 'python'
  await checkPythonDeps(python)
  const worker = fileURLToPath(new URL('./asr_worker.py', import.meta.url))
  const child = spawn(python, [worker], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  })

  // 识别期间降低优先级，用户可以继续用电脑
  try {
    const os = await import('node:os')
    setTimeout(() => {
      try {
        os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL)
      } catch {
        /* 降优先级失败不影响主流程 */
      }
    }, 500)
  } catch {
    /* ignore */
  }

  const pending = new Map()
  let seq = 0
  let buffer = ''
  let stderr = ''

  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk) => {
    buffer += chunk
    let idx
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim()
      buffer = buffer.slice(idx + 1)
      if (!line) continue
      let payload
      try {
        payload = JSON.parse(line)
      } catch {
        continue
      }
      const resolver = pending.get(payload.id)
      if (resolver) {
        pending.delete(payload.id)
        if (payload.error) resolver.reject(new Error(payload.error))
        else resolver.resolve(payload)
      }
    }
  })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (d) => {
    stderr += d
    if (stderr.length > 4000) stderr = stderr.slice(-4000)
  })
  child.on('exit', (code) => {
    for (const [, resolver] of pending) {
      resolver.reject(new Error(`识别进程退出（code=${code}）：${stderr.slice(-500)}`))
    }
    pending.clear()
    enginePromise = null
  })

  const request = (payload, timeoutMs = 120000) => {
    const id = ++seq
    const promise = new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id)
          reject(new Error('识别超时'))
        }
      }, timeoutMs)
    })
    child.stdin.write(`${JSON.stringify({ ...payload, id })}\n`)
    return promise
  }

  const encode = (samples) => {
    const pcm = Buffer.alloc(samples.length * 2)
    for (let i = 0; i < samples.length; i += 1) {
      pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), i * 2)
    }
    return pcm.toString('base64')
  }

  return {
    name: 'python/funasr',
    async transcribe(samples, sampleRate) {
      const res = await request({ op: 'asr', sampleRate, pcm: encode(samples) })
      return (res?.text || '').trim()
    },
    async vad(samples, sampleRate, opts = {}) {
      const res = await request({
        op: 'vad',
        sampleRate,
        pcm: encode(samples),
        maxSegmentSec: opts.maxSegmentSec ?? 30,
        overlapSec: opts.overlapSec ?? 0.4
      })
      return res?.segments || []
    }
  }
}
