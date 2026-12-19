// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { uniqueOutputPath, targetName, isUploadPath, cleanupStaleTemp, latestMtime } from '../lib/paths.js'

describe('targetName', () => {
  it('换成目标扩展名', () => {
    expect(targetName('C:/a/会议.mp4', '.mp3')).toBe('会议.mp3')
  })
})

describe('uniqueOutputPath', () => {
  const norm = (p) => p.replace(/\\/g, '/')

  it('不存在时直接用同名', () => {
    const p = uniqueOutputPath('C:/a/会议.mp4', '.mp3', () => false)
    expect(norm(p)).toBe('C:/a/会议.mp3')
  })

  it('已存在时追加下划线和序号', () => {
    const existing = new Set(['C:/a/会议.mp3'])
    const p = uniqueOutputPath('C:/a/会议.mp4', '.mp3', (x) => existing.has(norm(x)))
    expect(norm(p)).toBe('C:/a/会议_1.mp3')
  })

  it('序号递增', () => {
    const existing = new Set(['C:/a/会议.mp3', 'C:/a/会议_1.mp3'])
    const p = uniqueOutputPath('C:/a/会议.mp4', '.mp3', (x) => existing.has(norm(x)))
    expect(norm(p)).toBe('C:/a/会议_2.mp3')
  })
})

describe('isUploadPath', () => {
  it('普通路径不算上传文件', () => {
    expect(isUploadPath('C:/Users/me/Desktop/a.mp4')).toBe(false)
  })
})

describe('cleanupStaleTemp', () => {
  const HOUR = 60 * 60 * 1000

  function makeBase() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'wt-temp-'))
  }

  it('清掉旧的残留目录，保留刚动过的', () => {
    const base = makeBase()
    const oldDir = path.join(base, 'convert-old')
    const freshDir = path.join(base, 'convert-fresh')
    fs.mkdirSync(oldDir)
    fs.mkdirSync(freshDir)
    fs.writeFileSync(path.join(oldDir, 'out.mp3'), 'x')
    fs.writeFileSync(path.join(freshDir, 'out.mp3'), 'x')
    // 老目录的 mtime 往前挪两小时
    const old = new Date(Date.now() - 2 * HOUR)
    fs.utimesSync(oldDir, old, old)
    fs.utimesSync(path.join(oldDir, 'out.mp3'), old, old)

    const removed = cleanupStaleTemp({ baseDir: base })

    expect(removed).toContain(oldDir)
    expect(fs.existsSync(oldDir)).toBe(false)
    expect(fs.existsSync(freshDir)).toBe(true)
    fs.rmSync(base, { recursive: true, force: true })
  })

  it('目录不存在时返回空列表', () => {
    expect(cleanupStaleTemp({ baseDir: path.join(os.tmpdir(), 'wt-not-exist-' + Date.now()) })).toEqual([])
  })
})

describe('latestMtime', () => {
  it('取目录内最新的修改时间', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-mtime-'))
    const sub = path.join(base, 'sub')
    fs.mkdirSync(sub)
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000)
    fs.utimesSync(sub, old, old)
    const file = path.join(sub, 'a.bin')
    fs.writeFileSync(file, 'x')
    expect(latestMtime(base)).toBeGreaterThanOrEqual(fs.statSync(file).mtimeMs)
    fs.rmSync(base, { recursive: true, force: true })
  })

  it('路径不存在返回 0', () => {
    expect(latestMtime(path.join(os.tmpdir(), 'wt-nope-' + Date.now()))).toBe(0)
  })
})
