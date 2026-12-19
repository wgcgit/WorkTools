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
} from '../../../shared/compress.js'

/**
 * 服务端也有一份同样的用例（server/test/compress.test.js）。
 * 两边都测，是为了让「换算规则只写在一处」这件事真的被守住。
 */
describe('视频压缩的换算规则（前端侧）', () => {
  it('kb/s → KB/s', () => {
    expect(kbpsToKBps(8000)).toBe(976.5625)
  })

  it('往返闭合', () => {
    expect(kbPerSecToKbps(kbpsToKBps(8000))).toBe(8000)
    expect(kbPerSecToKbps(300)).toBe(2458)
  })

  it('展示取整', () => {
    expect(formatBitrate(976.5625)).toBe(977)
  })

  it('码率下限', () => {
    expect(clampVideoBitrateKBps(0)).toBe(64)
    expect(clampVideoBitrateKBps(10)).toBe(64)
    expect(clampVideoBitrateKBps(300)).toBe(300)
  })

  it('旋转摆正后的显示尺寸', () => {
    expect(displayDimensions(1920, 1080, 90)).toEqual({ width: 1080, height: 1920 })
    expect(displayDimensions(1920, 1080, 0)).toEqual({ width: 1920, height: 1080 })
  })

  it('生效宽高都是偶数，且保持原比例', () => {
    expect(targetWidth(1279, 1920)).toBe(1278)
    expect(targetHeight(1278, 1920, 1080)).toBe(718)
    expect(targetHeight(720, 1440, 1080)).toBe(540)
    expect(targetWidth(1921, 1921)).toBe(1920)
  })

  it('源片太小时不缩放', () => {
    expect(targetWidth(0, 100)).toBe(100)
  })

  it('音频码率上限与兜底', () => {
    expect(audioBitrateFor(126, true)).toBe(126)
    expect(audioBitrateFor(200, true)).toBe(128)
    expect(audioBitrateFor(0, false)).toBe(0)
    expect(audioBitrateFor(0, true)).toBe(128)
  })

  it('体积估算含音频，且先夹下限', () => {
    expect(estimateBytes(300, 128, 221)).toBe(71427200)
    expect(estimateBytes(0, 128, 221)).toBe(18019456)
  })
})
