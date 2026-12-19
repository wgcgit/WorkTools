// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createApp } from '../index.js'
import { ffmpegPath, probe } from '../lib/ffmpeg.js'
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

describe('视频压缩', () => {
  async function startCompress(body) {
    const res = await fetch(`${base}/api/jobs/compress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    return res
  }

  it('压出 mp4，落在源目录、命名带 _压缩，字段是实测值', async () => {
    const file = await makeMedia('clip.mp4', [
      '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=15:duration=3',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-b:v', '1200k',
      '-c:a', 'aac', '-b:a', '126k', '-shortest'
    ])
    const res = await startCompress({ path: file, width: 320 })
    expect(res.status).toBe(200)
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('done')

    const out = job.result.outputPath
    expect(path.basename(out)).toBe('clip_压缩.mp4')
    expect(path.dirname(out)).toBe(workDir)
    expect(fs.existsSync(out)).toBe(true)
    // 字段是产物实测，不是请求参数回显
    expect(job.result.width).toBe(320)
    expect(job.result.height).toBe(180)
    expect(job.result.size).toBe(fs.statSync(out).size)
    expect(job.result.duration).toBeGreaterThan(2)
    expect(job.result.source.width).toBe(640)
  })

  it('产物是 yuv420p 的 mp4，源是 4:4:4 也会被转成 yuv420p', async () => {
    const file = await makeMedia('yuv444.mp4', [
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=2',
      '-c:v', 'libx264', '-pix_fmt', 'yuv444p'
    ])
    const res = await startCompress({ path: file, width: 160 })
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('done')
    const info = await probe(job.result.outputPath)
    expect(info.videoPixFmt).toBe('yuv420p')
    expect(info.videoWidth).toBe(160)
  })

  it('带点号的源文件名不会被截断', async () => {
    const file = await makeMedia('v1.2 回放.mp4', [
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=2'
    ])
    const res = await startCompress({ path: file })
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('done')
    expect(path.basename(job.result.outputPath)).toBe('v1.2 回放_压缩.mp4')
  })

  it('重名时追加序号', async () => {
    const file = await makeMedia('dup.mp4', [
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=2'
    ])
    const res = await startCompress({ path: file })
    const job = await waitJob((await res.json()).id)
    expect(path.basename(job.result.outputPath)).toBe('dup_压缩.mp4')
    const res2 = await startCompress({ path: file })
    const job2 = await waitJob((await res2.json()).id)
    expect(path.basename(job2.result.outputPath)).toBe('dup_压缩_1.mp4')
  })

  it('没有视频轨的文件在校验阶段失败', async () => {
    // 容器是 mp4（白名单内），但里面只有音轨
    const file = await makeMedia('audioonly.mp4', [
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-c:a', 'aac', '-b:a', '126k'
    ])
    const res = await startCompress({ path: file })
    expect(res.status).toBe(200)
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('error')
    expect(job.error.message).toMatch(/没有视频轨/)
  })

  it('不支持的扩展名同步返回 400', async () => {
    const res = await startCompress({ path: 'C:/tmp/whatever.exe' })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/不支持的文件格式/)
  })

  it('缺少路径返回 400', async () => {
    const res = await startCompress({})
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/缺少文件路径/)
  })

  it('压缩完能取到截图', async () => {
    const file = await makeMedia('thumb.mp4', [
      '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=3'
    ])
    const res = await startCompress({ path: file })
    const job = await waitJob((await res.json()).id)
    expect(job.status).toBe('done')
    const img = await fetch(`${base}/api/thumbs/${job.id}`)
    expect(img.status).toBe(200)
    expect(img.headers.get('content-type')).toBe('image/jpeg')
    expect((await img.arrayBuffer()).byteLength).toBeGreaterThan(100)
  })

  it('截图接口不接受任意路径', async () => {
    const res = await fetch(`${base}/api/thumbs/..%2F..%2Fsecret`)
    expect(res.status).toBe(400)
  })

  it('找回原目录：找不到就说找不到，不瞎猜', async () => {
    const res = await fetch(`${base}/api/media/find-origin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '根本不存在的文件-zzz.mp4', size: 123 })
    })
    expect((await res.json()).found).toBe(false)
  })

  it('找回原目录：缺文件名返回 400', async () => {
    const res = await fetch(`${base}/api/media/find-origin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    })
    expect(res.status).toBe(400)
  })
})
