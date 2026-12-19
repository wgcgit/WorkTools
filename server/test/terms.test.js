// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { findTermIssues, similarity, syllables } from '../lib/transcribe/terms.js'

describe('similarity', () => {
  it('完全相同为 1', () => {
    expect(similarity(['zhang', 'wei'], ['zhang', 'wei'])).toBe(1)
  })

  it('不同音节相似度低', () => {
    expect(similarity(['zhang', 'wei'], ['li', 'si'])).toBeLessThan(0.3)
  })
})

describe('syllables', () => {
  it('中文转音节', () => {
    expect(syllables('张伟')).toEqual(['zhang', 'wei'])
  })
})

describe('findTermIssues', () => {
  it('找出疑似写错的术语', () => {
    const text = '这个项目的负责人是章伟，他说下周汇报。'
    const issues = findTermIssues(text, [{ correct: '张伟' }])
    expect(issues).toHaveLength(1)
    expect(issues[0].text).toBe('章伟')
    expect(issues[0].suggestion).toBe('张伟')
  })

  it('正确的词不报', () => {
    const text = '这个项目的负责人是张伟。'
    expect(findTermIssues(text, [{ correct: '张伟' }])).toHaveLength(0)
  })

  it('别名不报', () => {
    const text = '负责人是章伟。'
    expect(findTermIssues(text, [{ correct: '张伟', aliases: ['章伟'] }])).toHaveLength(0)
  })

  it('完全无关的词不报', () => {
    const text = '今天下午开会讨论排期。'
    expect(findTermIssues(text, [{ correct: '张伟' }])).toHaveLength(0)
  })
})
