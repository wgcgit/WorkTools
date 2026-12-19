import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'

/** 源文件名换成目标扩展名，不带目录 */
export function targetName(srcPath, ext) {
  const base = path.basename(srcPath, path.extname(srcPath))
  return `${base}${ext}`
}

/**
 * 同名已存在时追加下划线和序号：a.mp3 -> a_1.mp3 -> a_2.mp3
 * 始终返回一个不存在的路径（不覆盖已有文件）。
 */
export function uniqueOutputPath(srcPath, ext, existsFn = fs.existsSync) {
  const dir = path.dirname(srcPath)
  const name = targetName(srcPath, ext)
  let candidate = path.join(dir, name)
  if (!existsFn(candidate)) return candidate
  const stem = path.basename(srcPath, path.extname(srcPath))
  let i = 1
  // 上限兜底，避免极端情况下死循环
  while (i < 10000) {
    candidate = path.join(dir, `${stem}_${i}${ext}`)
    if (!existsFn(candidate)) return candidate
    i += 1
  }
  throw new Error(`无法为 ${srcPath} 找到可用的输出文件名`)
}

/** 系统临时目录下的本应用独立子目录 */
export function workTempDir() {
  const base = path.join(os.tmpdir(), 'worktools-tasks')
  fs.mkdirSync(base, { recursive: true })
  return base
}

/** 单个任务的工作目录，结束/取消/异常时整目录删除 */
export function taskTempDir(taskId) {
  const dir = path.join(workTempDir(), taskId)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

export function rmDirSafe(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch {
    /* 清理失败不阻断主流程 */
  }
}

/** 递归取路径内最新的 mtime（毫秒）；不存在返回 0 */
export function latestMtime(target) {
  let stat
  try {
    stat = fs.statSync(target)
  } catch {
    return 0
  }
  let newest = stat.mtimeMs
  if (!stat.isDirectory()) return newest
  let children = []
  try {
    children = fs.readdirSync(target)
  } catch {
    return newest
  }
  for (const name of children) {
    const m = latestMtime(path.join(target, name))
    if (m > newest) newest = m
  }
  return newest
}

/**
 * 清理临时目录里的残留（上次进程被强杀留下的半成品）。
 *
 * graceMs 内刚被改动过的目录视为「正在使用」跳过，
 * 避免多实例并行时把别的实例正在跑的任务目录删掉。
 * @returns {string[]} 被清掉的路径
 */
export function cleanupStaleTemp({ graceMs = 60_000, now = Date.now(), baseDir } = {}) {
  const base = baseDir || workTempDir()
  let entries = []
  try {
    entries = fs.readdirSync(base, { withFileTypes: true })
  } catch {
    return []
  }
  const removed = []
  for (const entry of entries) {
    const target = path.join(base, entry.name)
    const mtime = latestMtime(target)
    if (mtime && now - mtime < graceMs) continue
    rmDirSafe(target)
    removed.push(target)
  }
  return removed
}

/** 上传工作区（拖拽进来的文件落在这里，任务结束后删除） */
export function uploadDir() {
  const dir = path.join(workTempDir(), 'uploads')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

/** 缩略图目录（结果页的截图存在这里，不开放任意路径读取） */
export function thumbsDir() {
  const dir = path.join(os.homedir(), '.worktools', 'thumbs')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

/**
 * 清理过期的缩略图（默认 30 天前的 jpg）。
 * 这个目录只增不减，不清理的话几年下来会堆一堆。
 * @returns {string[]} 被清掉的路径
 */
export function thumbsCleanup({ maxAgeMs = 30 * 24 * 60 * 60 * 1000, now = Date.now(), baseDir } = {}) {
  const base = baseDir || thumbsDir()
  let entries = []
  try {
    entries = fs.readdirSync(base, { withFileTypes: true })
  } catch {
    return []
  }
  const removed = []
  for (const entry of entries) {
    if (!entry.isFile()) continue
    if (!/\.jpe?g$/i.test(entry.name)) continue
    const target = path.join(base, entry.name)
    try {
      const stat = fs.statSync(target)
      if (now - stat.mtimeMs < maxAgeMs) continue
      fs.rmSync(target, { force: true })
      removed.push(target)
    } catch {
      /* 清理失败不阻断主流程 */
    }
  }
  return removed
}

/** 是否是拖拽上传的临时文件 */
export function isUploadPath(p) {
  if (!p) return false
  const norm = path.resolve(p)
  return norm.startsWith(path.resolve(uploadDir()) + path.sep)
}

/** 删除上传的临时文件 */
export function cleanupUpload(p) {
  if (!isUploadPath(p)) return
  try {
    fs.rmSync(p, { force: true })
  } catch {
    /* ignore */
  }
}
