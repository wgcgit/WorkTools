// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  kbpsToKBps,
  kbPerSecToKbps,
  formatBitrate,
  clampVideoBitrateKBps,
  displayDimensions,
  targetWidth,
  targetHeight,
  audioBitrateFor,
  estimateBytes
} from '../../shared/compress.js'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { parseStreams, buildCompressArgs } from '../lib/ffmpeg.js'
import { compressTargetDir, stripUploadPrefix, uploadDir, findOriginalFile } from '../lib/paths.js'

describe('单位换算', () => {
  it('kb/s → KB/s 是 8.192 的倒数', () => {
    expect(kbpsToKBps(8000)).toBe(976.5625)
  })

  it('往返闭合（内部不能中途截断）', () => {
    expect(kbPerSecToKbps(kbpsToKBps(8000))).toBe(8000)
    expect(kbPerSecToKbps(300)).toBe(2458)
  })

  it('展示时取整', () => {
    expect(formatBitrate(976.5625)).toBe(977)
  })

  it('码率下限夹取', () => {
    expect(clampVideoBitrateKBps(0)).toBe(64)
    expect(clampVideoBitrateKBps(10)).toBe(64)
    expect(clampVideoBitrateKBps(300)).toBe(300)
  })
})

describe('分辨率换算', () => {
  it('旋转 90/270 时宽高互换', () => {
    expect(displayDimensions(1920, 1080, 90)).toEqual({ width: 1080, height: 1920 })
    expect(displayDimensions(1920, 1080, 270)).toEqual({ width: 1080, height: 1920 })
    expect(displayDimensions(1920, 1080, 0)).toEqual({ width: 1920, height: 1080 })
    expect(displayDimensions(1920, 1080, 180)).toEqual({ width: 1920, height: 1080 })
  })

  it('宽度取偶数并夹在 [160, 源宽]', () => {
    expect(targetWidth(1279, 1920)).toBe(1278)
    expect(targetWidth(0, 1920)).toBe(160)
    expect(targetWidth(5000, 1920)).toBe(1920)
  })

  it('默认档也要偶数化（奇数源否则编码必失败）', () => {
    expect(targetWidth(1921, 1921)).toBe(1920)
    expect(targetHeight(1920, 1921, 1081)).toBe(1080)
  })

  it('源片太小就不缩放', () => {
    expect(targetWidth(0, 100)).toBe(100)
  })

  it('高度按比例算并取偶数', () => {
    expect(targetHeight(1278, 1920, 1080)).toBe(718)
    expect(targetHeight(720, 1440, 1080)).toBe(540)
    expect(targetHeight(1080, 1080, 1920)).toBe(1920)
  })
})

describe('音频码率与体积估算', () => {
  it('音频码率上限 128 且不超过源音频', () => {
    expect(audioBitrateFor(126, true)).toBe(126)
    expect(audioBitrateFor(128, true)).toBe(128)
    expect(audioBitrateFor(200, true)).toBe(128)
    expect(audioBitrateFor(0, false)).toBe(0)
  })

  it('有音轨但码率解析不出来时兜底 128（不能是 0）', () => {
    expect(audioBitrateFor(0, true)).toBe(128)
  })

  it('体积估算含音频项', () => {
    expect(estimateBytes(300, 128, 221)).toBe(71427200)
    expect(estimateBytes(300, 126, 221)).toBe(71371950)
  })

  it('滑杆为 0 时先夹下限再估算', () => {
    expect(estimateBytes(0, 128, 221)).toBe(18019456)
  })
})

describe('ffmpeg 命令拼装', () => {
  const base = {
    src: 'a.mp4',
    out: 'b.mp4',
    width: 1280,
    height: 720,
    videoKbps: 2458,
    videoStreamIndex: 0,
    audioStreamIndex: 1
  }

  it('有音轨：映射两条流、限码率、强制 yuv420p', () => {
    const args = buildCompressArgs({ ...base, hasAudio: true, audioKbps: 126 })
    expect(args).toContain('-map')
    expect(args[args.indexOf('-map') + 1]).toBe('0:0')
    expect(args).toContain('0:1?')
    expect(args).toContain('scale=1280:720,setsar=1')
    expect(args).toContain('yuv420p')
    expect(args).toContain('2458k')
    expect(args).toContain('126k')
    expect(args).toContain('aac')
    expect(args).toContain('+faststart')
    expect(args).not.toContain('-an')
  })

  it('无音轨：加 -an，且不带音频编码参数', () => {
    const args = buildCompressArgs({ ...base, hasAudio: false })
    expect(args).toContain('-an')
    expect(args).not.toContain('-c:a')
    expect(args).not.toContain('-b:a')
  })

  it('命令里不会出现 -b:a 0k', () => {
    const args = buildCompressArgs({ ...base, hasAudio: true, audioKbps: 0 })
    expect(args).not.toContain('0k')
  })

  it('丢掉字幕与数据轨', () => {
    const args = buildCompressArgs({ ...base, hasAudio: true, audioKbps: 126 })
    expect(args).toContain('-sn')
    expect(args).toContain('-dn')
  })
})

describe('probe 的流块解析', () => {
  // 规格 §4.1 的样例 A：现代 mp4 + 旋转
  const sampleA = `Duration: 00:00:06.00, start: 0.000000, bitrate: 821 kb/s
Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709, progressive),
    1920x1080 [SAR 1:1 DAR 16:9], 688 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
    Side data:
      displaymatrix: rotation of -90.00 degrees
Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 121 kb/s (default)`

  // 样例 B：4:4:4 源
  const sampleB = `Duration: 00:00:06.00, start: 0.000000, bitrate: 693 kb/s
Stream #0:0[0x1](und): Video: h264 (High 4:4:4 Predictive) (avc1 / 0x31637661), yuv444p(progressive),
    1280x720 [SAR 1:1 DAR 16:9], 557 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 126 kb/s (default)`

  // 样例 C：AVI，像素格式没有括号
  const sampleC = `Duration: 00:00:06.00, start: 0.000000, bitrate: 463 kb/s
Stream #0:0: Video: mpeg4 (Simple Profile) (FMP4 / 0x34504D46), yuv420p, 640x360 [SAR 1:1 DAR 16:9], 463 kb/s, 25 fps, 25 tbr, 25 tbn`

  // 样例 D：封面在前，真视频在后
  const sampleD = `Duration: 00:00:06.00, start: 0.000000, bitrate: 700 kb/s
Stream #0:0[0x0]: Video: png, rgb24(pc, gbr/unknown/unknown), 64x64 [SAR 1:1 DAR 1:1], 90k tbr, 90k tbn (attached pic)
Stream #0:1[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709, progressive), 1280x720 [SAR 1:1 DAR 16:9], 688 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
Stream #0:2[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 121 kb/s (default)`

  // 样例 E：只有封面，没有真视频
  const sampleE = `Duration: 00:00:06.00, start: 0.000000, bitrate: 100 kb/s
Stream #0:0[0x0]: Video: png, rgb24(pc, gbr/unknown/unknown), 64x64 [SAR 1:1 DAR 1:1], 90k tbr, 90k tbn (attached pic)
Stream #0:1[0x1](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 121 kb/s (default)`

  it('样例 A：现代 mp4 的分辨率/码率/像素格式/旋转', () => {
    const { video, audio, containerBitrateKbps } = parseStreams(sampleA)
    expect(video.width).toBe(1920)
    expect(video.height).toBe(1080)
    expect(video.bitrateKbps).toBe(688)
    expect(video.pixFmt).toBe('yuv420p')
    expect(video.codec).toBe('h264')
    expect(video.streamIndex).toBe(0)
    expect(video.rotation).toBe(90)
    expect(audio.bitrateKbps).toBe(121)
    expect(audio.streamIndex).toBe(1)
    expect(containerBitrateKbps).toBe(821)
  })

  it('样例 B：4:4:4 源', () => {
    const { video, audio } = parseStreams(sampleB)
    expect(video.width).toBe(1280)
    expect(video.height).toBe(720)
    expect(video.bitrateKbps).toBe(557)
    expect(video.pixFmt).toBe('yuv444p')
    expect(audio.bitrateKbps).toBe(126)
  })

  it('样例 C：AVI 的像素格式没有括号', () => {
    const { video } = parseStreams(sampleC)
    expect(video.pixFmt).toBe('yuv420p')
    expect(video.width).toBe(640)
    expect(video.height).toBe(360)
    expect(video.bitrateKbps).toBe(463)
  })

  it('样例 D：跳过封面流，取到真视频', () => {
    const { video } = parseStreams(sampleD)
    expect(video.streamIndex).toBe(1)
    expect(video.width).toBe(1280)
    expect(video.height).toBe(720)
  })

  it('样例 E：只有封面时没有视频流', () => {
    const { video } = parseStreams(sampleE)
    expect(video).toBe(null)
  })
})

describe('产物落盘位置', () => {
  const settings = {}

  it('本机选的文件默认落在源视频同目录', () => {
    expect(compressTargetDir('D:\\videos\\a.mp4', '', settings)).toBe('')
  })

  it('前端显式传的目录优先', () => {
    expect(compressTargetDir('D:\\videos\\a.mp4', 'E:\\out', settings)).toBe('E:\\out')
  })

  it('视频压缩自己的默认目录生效（不受兄弟应用的 outputDir 影响）', () => {
    const s = { compressOutputDir: 'E:\\compress', outputDir: 'F:\\other' }
    expect(compressTargetDir('D:\\videos\\a.mp4', '', s)).toBe('E:\\compress')
  })

  it('拖拽上传的文件没有源目录，落到下载目录', () => {
    const src = path.join(uploadDir(), '1710000000000-a.mp4')
    expect(compressTargetDir(src, '', settings)).toBe(path.join(os.homedir(), 'Downloads'))
  })

  it('上传文件去掉时间戳前缀，用回原始文件名', () => {
    expect(stripUploadPrefix('1710000000000-发布会.mp4')).toBe('发布会.mp4')
    expect(stripUploadPrefix('发布会.mp4')).toBe('发布会.mp4')
  })
})

describe('找回拖拽上传文件的原目录', () => {
  it('找到唯一的同名同大小文件就返回它', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-find-'))
    fs.mkdirSync(path.join(dir, '子目录'))
    const target = path.join(dir, '子目录', '演示.mp4')
    fs.writeFileSync(target, 'hello')
    const found = await findOriginalFile('演示.mp4', 5, { roots: [dir] })
    expect(found).toBe(target)
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('同名但大小不同不算', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-find-'))
    fs.writeFileSync(path.join(dir, '演示.mp4'), 'hello')
    const found = await findOriginalFile('演示.mp4', 999, { roots: [dir] })
    expect(found).toBe(null)
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('多个候选不敢猜，返回 null', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-find-'))
    fs.mkdirSync(path.join(dir, 'a'))
    fs.mkdirSync(path.join(dir, 'b'))
    fs.writeFileSync(path.join(dir, 'a', '演示.mp4'), 'hello')
    fs.writeFileSync(path.join(dir, 'b', '演示.mp4'), 'hello')
    const found = await findOriginalFile('演示.mp4', 5, { roots: [dir] })
    expect(found).toBe(null)
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('找不到就是 null', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-find-'))
    const found = await findOriginalFile('没有这个.mp4', 1, { roots: [dir] })
    expect(found).toBe(null)
    fs.rmSync(dir, { recursive: true, force: true })
  })
})

describe('找回原目录的边界', () => {
  it('搜索根目录互相嵌套时，同一个文件只算一次', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-find-'))
    fs.mkdirSync(path.join(dir, '子目录'))
    const target = path.join(dir, '子目录', '演示.mp4')
    fs.writeFileSync(target, 'hello')
    // 父目录和子目录同时作为搜索根（真实场景：家目录 + 桌面）
    const found = await findOriginalFile('演示.mp4', 5, { roots: [dir, path.join(dir, '子目录')] })
    expect(found).toBe(target)
    fs.rmSync(dir, { recursive: true, force: true })
  })
})
