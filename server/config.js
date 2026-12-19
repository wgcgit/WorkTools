import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const HOME = os.homedir()
// 部署到服务器时用环境变量改位置（本地默认 ~/.worktools）
export const APP_DIR = process.env.WORKTOOLS_HOME || path.join(HOME, '.worktools')
export const MODELS_DIR = process.env.WORKTOOLS_MODELS_DIR || path.join(APP_DIR, 'models')
export const SETTINGS_FILE = path.join(APP_DIR, 'settings.json')

const DEFAULTS = {
  outputDir: '',          // 空 = 与源文件同目录
  compressOutputDir: '',  // 视频压缩的输出目录，空 = 与源视频同目录（与 outputDir 分开，免得互相干扰）
  quality: 'standard',    // standard | high
  normalizeNumbers: true, // 数字规范化默认开启
  terms: [],              // 术语表：[{ correct: '张伟', alias: '章伟' }]
  vad: {
    threshold: 0.5,
    minSilenceMs: 500,    // 静音多久算一个停顿
    maxSegmentSec: 30,   // 单段最长
    overlapSec: 0.4      // 相邻段重叠
  }
}

let cache = null

export function loadSettings() {
  if (cache) return cache
  let stored = {}
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      stored = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))
    }
  } catch {
    stored = {}
  }
  cache = {
    ...DEFAULTS,
    ...stored,
    vad: { ...DEFAULTS.vad, ...(stored.vad || {}) }
  }
  return cache
}

export function saveSettings(patch) {
  const next = {
    ...loadSettings(),
    ...patch,
    vad: { ...loadSettings().vad, ...(patch.vad || {}) }
  }
  fs.mkdirSync(APP_DIR, { recursive: true })
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf8')
  cache = next
  return next
}

export function ensureDirs() {
  fs.mkdirSync(APP_DIR, { recursive: true })
  fs.mkdirSync(MODELS_DIR, { recursive: true })
}
