// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { enqueue, getJob, cancelJob, currentJob, listJobs, MAX_QUEUE } from '../lib/jobs.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

describe('任务队列', () => {
  it('串行执行：同一时间只跑一个任务', async () => {
    const order = []
    const a = enqueue({
      type: 'test',
      app: 'app-a',
      run: async () => {
        order.push('a-start')
        await wait(30)
        order.push('a-end')
        return 'a'
      }
    })
    const b = enqueue({
      type: 'test',
      app: 'app-b',
      run: async () => {
        order.push('b-start')
        return 'b'
      }
    })
    await wait(120)
    expect(order).toEqual(['a-start', 'a-end', 'b-start'])
    expect(getJob(a.id).status).toBe('done')
    expect(getJob(b.id).status).toBe('done')
  })

  it('校验失败的任务进入失败状态', async () => {
    const job = enqueue({
      type: 'test',
      app: 'app-a',
      validate: async () => {
        throw new Error('这个文件里没有音频')
      },
      run: async () => 'never'
    })
    await wait(60)
    const s = getJob(job.id)
    expect(s.status).toBe('error')
    expect(s.error.message).toBe('这个文件里没有音频')
  })

  it('取消排队中的任务', async () => {
    const blocker = enqueue({
      type: 'test',
      app: 'app-a',
      run: async () => {
        await wait(60)
        return 1
      }
    })
    const queued = enqueue({ type: 'test', app: 'app-b', run: async () => 2 })
    const ok = cancelJob(queued.id)
    await wait(80)
    expect(ok).toBe(true)
    expect(getJob(queued.id).status).toBe('cancelled')
    expect(getJob(blocker.id).status).toBe('done')
  })

  it('队列有上限', async () => {
    const created = []
    for (let i = 0; i < MAX_QUEUE; i += 1) {
      created.push(
        enqueue({
          type: 'test',
          app: 'app-a',
          run: async () => {
            await wait(400)
            return 1
          }
        })
      )
    }
    expect(() => enqueue({ type: 'test', app: 'app-a', run: async () => 1 })).toThrow(/队列已满/)
    // 清场，避免影响后面的用例
    for (const job of created) cancelJob(job.id)
    await wait(60)
  })

  it('currentJob 返回正在跑的任务', async () => {
    const job = enqueue({
      type: 'test',
      app: 'app-a',
      run: async () => {
        await wait(40)
        return 1
      }
    })
    await wait(10)
    expect(currentJob()?.id).toBe(job.id)
    await wait(80)
    expect(currentJob()).toBeNull()
    expect(listJobs().length).toBeGreaterThan(0)
  })
})
