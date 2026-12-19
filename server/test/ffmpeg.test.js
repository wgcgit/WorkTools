// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  parseMaxVolumeDb,
  isSilentLevel,
  isSilentOutput,
  SILENT_MAX_VOLUME_DB
} from '../lib/ffmpeg.js'

describe('parseMaxVolumeDb', () => {
  it('解析 volumedetect 的 max_volume', () => {
    const stderr = '[Parsed_volumedetect_0 @ 0x1] max_volume: -6.2 dB'
    expect(parseMaxVolumeDb(stderr)).toBeCloseTo(-6.2)
  })

  it('-inf 视为无穷低', () => {
    expect(parseMaxVolumeDb('max_volume: -inf dB')).toBe(-Infinity)
  })

  it('取不到时返回 null', () => {
    expect(parseMaxVolumeDb('')).toBe(null)
    expect(parseMaxVolumeDb('nothing here')).toBe(null)
  })
})

describe('isSilentLevel', () => {
  it('明显低于阈值算静音', () => {
    expect(isSilentLevel(-91)).toBe(true)
    expect(isSilentLevel(SILENT_MAX_VOLUME_DB)).toBe(true)
  })

  it('正常说话的音量不算静音', () => {
    expect(isSilentLevel(-6)).toBe(false)
    expect(isSilentLevel(-20)).toBe(false)
  })

  it('未知音量不算静音', () => {
    expect(isSilentLevel(null)).toBe(false)
  })
})

describe('isSilentOutput', () => {
  it('小于 1 KB 算没有有效声音', () => {
    expect(isSilentOutput(512)).toBe(true)
  })

  it('正常大小不算', () => {
    expect(isSilentOutput(20000)).toBe(false)
    expect(isSilentOutput(0)).toBe(false)
  })
})
