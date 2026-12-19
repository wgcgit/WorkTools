// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createApp } from '../index.js'
import { ffmpegPath } from '../lib/ffmpeg.js'
import { run } from '../lib/ffmpeg.js'

let server
let base
let workDir

function makeMedia(name, args) {
  const out = path.join(workDir, name)
  return run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', ...args, '-y', out]).then(() => out)
}

beforeAll(async () => {
  workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-api-'))
  const app = createApp({ serveStatic: false })
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(workDir, { recursive: true, force: true })
})

async function waitJob(id, timeoutMs = 60000) {
  const start = Date.now()
  for (;;) {
    const res = await fetch(`${base}/api/jobs/${id}`)
    const job = await res.json()
    if (['done', 'error', 'cancelled'].includes(job.status)) return job
    if (Date.now() - start > timeoutMs) throw new Error(`任务超时：${job.stage}`)
    await new Promise((r) => setTimeout(r, 200))
  }
}

describe('媒体接口', () => {
  it('探测出时长与音轨', async () => {
    const file = await makeMedia('probe.mp4', [
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=3',
      '-shortest'
    ])
    const res = await fetch(`${base}/api/media/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file })
    })
    const info = await res.json()
    expect(info.hasAudio).toBe(true)
    expect(info.hasVideo).toBe(true)
    expect(info.duration).toBeGreaterThan(2)
  })

  it('不支持的格式被挡', async () => {
    const res = await fetch(`${base}/api/media/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'C:/tmp/a.exe' })
    })
    expect(res.status).toBe(400)
  })
})

describe('转音频任务', () => {
  it('输出 mp3 落在源文件同目录', async () => {
    const file = await makeMedia('convert.mp4', [
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4',
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=4',
      '-shortest'
    ])
    const res = await fetch(`${base}/api/jobs/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file, quality: 'standard' })
    })
    const created = await res.json()
    const job = await waitJob(created.id)
    expect(job.status).toBe('done')
    expect(job.result.outputPath).toBe(path.join(workDir, 'convert.mp3'))
    expect(fs.existsSync(job.result.outputPath)).toBe(true)
    // 64 kbps × 4 秒 ≈ 32 KB，容差放宽
    expect(job.result.size).toBeGreaterThan(20000)
    expect(job.result.size).toBeLessThan(60000)
    // 有声音的源文件不该被判定为静音
    expect(job.result.silent).toBe(false)
  })

  it('纯静音的音轨会被标记出来，但文件照留', async () => {
    const file = await makeMedia('mute.mp4', [
      '-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono',
      '-t', '2'
    ])
    const res = await fetch(`${base}/api/jobs/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file, quality: 'standard' })
    })
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('done')
    expect(job.result.silent).toBe(true)
    expect(job.result.warning).toMatch(/静音/)
    // 文件仍然保留，只是不提示白转一场
    expect(fs.existsSync(job.result.outputPath)).toBe(true)
  })

  it('同名文件追加下划线序号', async () => {
    const file = await makeMedia('dup.mp4', [
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2'
    ])
    const run1 = await fetch(`${base}/api/jobs/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file })
    })
    await waitJob((await run1.json()).id)
    const run2 = await fetch(`${base}/api/jobs/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file })
    })
    const job2 = await waitJob((await run2.json()).id)
    expect(path.basename(job2.result.outputPath)).toBe('dup_1.mp3')
  })

  it('没有音轨的文件在校验阶段失败', async () => {
    const file = await makeMedia('silent.mp4', [
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=2'
    ])
    const res = await fetch(`${base}/api/jobs/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file })
    })
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('error')
    expect(job.error.message).toMatch(/没有音频/)
    expect(fs.existsSync(path.join(workDir, 'silent.mp3'))).toBe(false)
  })
})

describe('设置与术语表', () => {
  it('保存与读取设置', async () => {
    const res = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quality: 'high' })
    })
    const saved = await res.json()
    expect(saved.quality).toBe('high')
    const back = await (await fetch(`${base}/api/settings`)).json()
    expect(back.quality).toBe('high')
    // 还原
    await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quality: 'standard' })
    })
  })

  it('术语表可增可删', async () => {
    const res = await fetch(`${base}/api/terms`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terms: [{ correct: '张伟', aliases: ['章伟'] }] })
    })
    const saved = await res.json()
    expect(saved.terms).toHaveLength(1)
    const back = await (await fetch(`${base}/api/terms`)).json()
    expect(back.terms[0].correct).toBe('张伟')
    await fetch(`${base}/api/terms`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terms: [] })
    })
  })
})
