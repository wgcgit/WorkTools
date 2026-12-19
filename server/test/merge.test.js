// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { longestCommonSubstring, stripOverlap, mergeSegments } from '../lib/transcribe/merge.js'

describe('longestCommonSubstring', () => {
  it('找到最长公共子串', () => {
    const r = longestCommonSubstring('今天我们开会', '开会讨论')
    expect(r.length).toBe(2)
  })

  it('没有公共子串时长度为 0', () => {
    expect(longestCommonSubstring('abc', 'xyz').length).toBe(0)
  })
})

describe('stripOverlap', () => {
  it('去掉后段开头与前段尾部重复的部分', () => {
    const prev = '这个项目我们讨论了很久'
    const next = '讨论了很久，最终决定先做转音频'
    const out = stripOverlap(prev, next)
    expect(out.startsWith('讨论了很久')).toBe(false)
    expect(out).toContain('最终决定先做转音频')
  })

  it('没有明显重复时原样返回', () => {
    expect(stripOverlap('今天天气不错', '我们开始吧')).toBe('我们开始吧')
  })

  it('短重复不误删', () => {
    expect(stripOverlap('好的好的', '好的下一个')).toBe('好的下一个')
  })

  it('整段雷同不删', () => {
    const same = '这是一段很长很长的完全相同的内容用来测试边界情况'
    expect(stripOverlap(same, same)).toBe(same)
  })
})

describe('mergeSegments', () => {
  it('段间空一行', () => {
    const out = mergeSegments(['第一段内容', '第二段内容'])
    expect(out).toBe('第一段内容\n\n第二段内容')
  })

  it('相邻段的重叠重复字被去掉', () => {
    const out = mergeSegments([
      '今天的会议主要讨论了转码的事情',
      '转码的事情我们决定先做 mp3'
    ])
    expect(out).not.toContain('转码的事情转码的事情')
    expect(out.split('\n\n')).toHaveLength(2)
  })

  it('空段被忽略', () => {
    expect(mergeSegments(['有内容', '', '  ', '还有内容'])).toBe('有内容\n\n还有内容')
  })
})
