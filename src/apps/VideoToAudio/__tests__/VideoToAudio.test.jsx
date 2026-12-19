import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import VideoToAudio from '../VideoToAudio'

const pickFiles = vi.fn()
const probe = vi.fn()
const startConvert = vi.fn()

// 任务状态由测试驱动，模拟 SSE 推来的完成事件
const { jobState } = vi.hoisted(() => ({ jobState: { current: {} } }))

vi.mock('../../../lib/api', () => ({
  api: {
    pickFiles: (...args) => pickFiles(...args),
    probe: (...args) => probe(...args),
    startConvert: (...args) => startConvert(...args),
    getSettings: () => Promise.resolve({ quality: 'standard' }),
    cancelJob: () => Promise.resolve({ ok: true }),
    reveal: () => Promise.resolve({ ok: true }),
    envInfo: () => Promise.resolve({ picker: true, platform: 'win32' }),
    downloadUrl: (p) => `/api/files/download?path=${encodeURIComponent(p)}`
  },
  subscribeJobs: () => () => {}
}))

vi.mock('../../../lib/jobStore', () => ({
  useJobs: () => ({ jobs: jobState.current, list: [] })
}))

describe('VideoToAudio', () => {
  beforeEach(() => {
    pickFiles.mockReset()
    probe.mockReset()
    startConvert.mockReset()
    jobState.current = {}
  })

  it('渲染标题与选择区', () => {
    render(
      <MemoryRouter>
        <VideoToAudio />
      </MemoryRouter>
    )
    expect(screen.getByText('视频转音频')).toBeInTheDocument()
    expect(screen.getByLabelText('选择或拖入媒体文件')).toBeInTheDocument()
  })

  it('选中文件后显示时长与开始按钮', async () => {
    pickFiles.mockResolvedValue({ paths: [{ path: 'C:/a/会议.mp4', name: '会议.mp4', size: 1024 }] })
    probe.mockResolvedValue({
      name: '会议.mp4',
      duration: 125,
      size: 1024,
      hasAudio: true,
      hasVideo: true
    })
    render(
      <MemoryRouter>
        <VideoToAudio />
      </MemoryRouter>
    )
    screen.getByLabelText('选择或拖入媒体文件').click()
    await waitFor(() => expect(screen.getByText('会议.mp4')).toBeInTheDocument())
    expect(screen.getByText(/02:05/)).toBeInTheDocument()
    expect(screen.getByText('开始转换')).toBeInTheDocument()
  })

  it('没有音轨的文件给出提示', async () => {
    pickFiles.mockResolvedValue({ paths: [{ path: 'C:/a/无声.mp4', name: '无声.mp4', size: 1024 }] })
    probe.mockResolvedValue({ name: '无声.mp4', duration: 10, size: 1024, hasAudio: false })
    render(
      <MemoryRouter>
        <VideoToAudio />
      </MemoryRouter>
    )
    screen.getByLabelText('选择或拖入媒体文件').click()
    await waitFor(() => expect(screen.getByText(/没有音频/)).toBeInTheDocument())
  })

  it('纯静音的音轨转完后给出明确提示', async () => {
    pickFiles.mockResolvedValue({ paths: [{ path: 'C:/a/静音.mp4', name: '静音.mp4', size: 1024 }] })
    probe.mockResolvedValue({ name: '静音.mp4', duration: 10, size: 1024, hasAudio: true })
    startConvert.mockResolvedValue({ id: 'job1' })
    const { rerender } = render(
      <MemoryRouter>
        <VideoToAudio />
      </MemoryRouter>
    )
    screen.getByLabelText('选择或拖入媒体文件').click()
    await waitFor(() => expect(screen.getByText('静音.mp4')).toBeInTheDocument())
    screen.getByText('开始转换').click()
    await waitFor(() => expect(startConvert).toHaveBeenCalled())

    jobState.current = {
      job1: {
        id: 'job1',
        status: 'done',
        stage: '已完成',
        progress: 1,
        result: { outputPath: 'C:/a/静音.mp3', size: 512, silent: true }
      }
    }
    rerender(
      <MemoryRouter>
        <VideoToAudio />
      </MemoryRouter>
    )
    await waitFor(() => expect(screen.getByText(/音轨是静音/)).toBeInTheDocument())
  })
})
