// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { runTranscribe } from '../lib/transcribe/pipeline.js'
import { ffmpegPath, run } from '../lib/ffmpeg.js'

let workDir
let audioFile

beforeAll(async () => {
  workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-pipe-'))
  audioFile = path.join(workDir, 'speech.mp3')
  await run(ffmpegPath(), [
    '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
    '-y', audioFile
  ])
})

afterAll(() => {
  fs.rmSync(workDir, { recursive: true, force: true })
})

const settings = {
  normalizeNumbers: true,
  terms: [],
  vad: { threshold: 0.5, minSilenceMs: 500, maxSegmentSec: 30, overlapSec: 0.4 }
}

describe('文案提取流水线', () => {
  it('抽音轨 → 分段 → 识别 → 合并 → 写 txt', async () => {
    const engine = {
      name: 'stub',
      vad: async () => [{ startMs: 0, endMs: 3000 }, { startMs: 3000, endMs: 6000 }],
      transcribe: async (samples) => {
        expect(samples.length).toBeGreaterThan(0)
        return '今天讨论了一千二百个项目'
      }
    }
    const progress = []
    const result = await runTranscribe({
      src: audioFile,
      settings,
      engine,
      setProgress: (p, stage) => progress.push([p, stage])
    })

    expect(result.noSpeech).toBe(false)
    expect(result.outputPath).toBe(path.join(workDir, 'speech.txt'))
    expect(fs.existsSync(result.outputPath)).toBe(true)
    const text = fs.readFileSync(result.outputPath, 'utf8')
    expect(text).toContain('今天讨论了')
    // 数字规范化：中文数字转阿拉伯数字
    expect(text).toContain('1200')
    // 段间空一行
    expect(text).toContain('\n\n')
    // 进度有起止
    expect(progress.length).toBeGreaterThan(3)
    expect(progress[progress.length - 1][0]).toBe(1)
  })

  it('全程无人声时不产出文件', async () => {
    const other = path.join(workDir, 'quiet.mp3')
    fs.copyFileSync(audioFile, other)
    const engine = {
      name: 'stub',
      vad: async () => [],
      transcribe: async () => ''
    }
    const result = await runTranscribe({ src: other, settings, engine })
    expect(result.noSpeech).toBe(true)
    expect(result.outputPath).toBe('')
    expect(fs.existsSync(path.join(workDir, 'quiet.txt'))).toBe(false)
  })

  it('单段识别失败自动重试，仍失败则跳过并在文末标注', async () => {
    let calls = 0
    const engine = {
      name: 'stub',
      vad: async () => [{ startMs: 0, endMs: 2000 }],
      transcribe: async () => {
        calls += 1
        throw new Error('推理失败')
      }
    }
    const result = await runTranscribe({ src: audioFile, settings, engine })
    expect(calls).toBe(3) // 重试 2 次，共 3 次尝试
    const text = fs.readFileSync(result.outputPath, 'utf8')
    expect(text).toContain('第 1 段未识别')
  })
})
