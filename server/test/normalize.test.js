// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { cnNumberToNumber, normalizeNumbers } from '../lib/transcribe/normalize.js'

describe('cnNumberToNumber', () => {
  it('百位', () => {
    expect(cnNumberToNumber('一百二十三')).toBe(123)
  })

  it('千位', () => {
    expect(cnNumberToNumber('一千二百')).toBe(1200)
  })

  it('省略一的十', () => {
    expect(cnNumberToNumber('十二')).toBe(12)
    expect(cnNumberToNumber('二十')).toBe(20)
  })

  it('万位', () => {
    expect(cnNumberToNumber('三万五千')).toBe(35000)
  })

  it('亿位', () => {
    expect(cnNumberToNumber('一亿二千万')).toBe(120000000)
  })

  it('零', () => {
    expect(cnNumberToNumber('零')).toBe(0)
  })
})

describe('normalizeNumbers', () => {
  it('中文数字转阿拉伯数字', () => {
    expect(normalizeNumbers('共有一千二百人')).toBe('共有1200人')
  })

  it('百分号', () => {
    expect(normalizeNumbers('百分之三十的人')).toBe('30%的人')
  })

  it('保留语气词与其它文字', () => {
    expect(normalizeNumbers('嗯，这个大概需要三天吧')).toBe('嗯，这个大概需要3天吧')
  })

  it('关闭时原样返回', () => {
    expect(normalizeNumbers('一千二百', { enabled: false })).toBe('一千二百')
  })

  it('已经是阿拉伯数字的不动', () => {
    expect(normalizeNumbers('共 1200 人')).toBe('共 1200 人')
  })
})
