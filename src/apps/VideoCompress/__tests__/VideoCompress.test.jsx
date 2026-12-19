import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import VideoCompress from '../VideoCompress'

const pickFiles = vi.fn()
const probe = vi.fn()
const startCompress = vi.fn()
const getJobs = vi.fn()

const { jobState } = vi.hoisted(() => ({ jobState: { current: {} } }))

vi.mock('../../../lib/api', () => ({
  api: {
    pickFiles: (...args) => pickFiles(...args),
    probe: (...args) => probe(...args),
    startCompress: (...args) => startCompress(...args),
    getJobs: (...args) => getJobs(...args),
    getSettings: () => Promise.resolve({ outputDir: '' }),
    saveSettings: () => Promise.resolve({ ok: true }),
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

const PROBE_INFO = {
  name: '发布会.mp4',
  duration: 221,
  size: 224480750,
  hasAudio: true,
  hasVideo: true,
  videoWidth: 1920,
  videoHeight: 1080,
  displayWidth: 1920,
  displayHeight: 1080,
  videoBitrateKbps: 8000,
  audioBitrateKbps: 126,
  rotation: 0
}

async function pickVideo() {
  pickFiles.mockResolvedValue({ paths: [{ path: 'C:/a/发布会.mp4', name: '发布会.mp4', size: 1024 }] })
  probe.mockResolvedValue(PROBE_INFO)
  const view = render(
    <MemoryRouter>
      <VideoCompress />
    </MemoryRouter>
  )
  screen.getByLabelText('选择或拖入媒体文件').click()
  await waitFor(() => expect(screen.getByText('发布会.mp4')).toBeInTheDocument())
  return view
}

describe('VideoCompress', () => {
  beforeEach(() => {
    pickFiles.mockReset()
    probe.mockReset()
    startCompress.mockReset()
    getJobs.mockReset()
    getJobs.mockResolvedValue({ jobs: [] })
    jobState.current = {}
  })

  it('渲染标题与选择区', () => {
    render(
      <MemoryRouter>
        <VideoCompress />
      </MemoryRouter>
    )
    expect(screen.getByText('视频压缩')).toBeInTheDocument()
    expect(screen.getByLabelText('选择或拖入媒体文件')).toBeInTheDocument()
  })

  it('选完文件显示原视频与压缩后的对照', async () => {
    await pickVideo()
    expect(screen.getByText('原视频')).toBeInTheDocument()
    expect(screen.getByText('压缩后')).toBeInTheDocument()
    // 原视频分辨率用显示尺寸（默认档时压缩后与原视频一致，所以是两处）
    expect(screen.getAllByText('1920×1080').length).toBeGreaterThanOrEqual(2)
    // 比特率默认等于原视频（8000 kb/s → 976.5625 → 977 KB/s）
    expect(screen.getAllByText('977 KB/s').length).toBeGreaterThan(0)
  })

  it('拖动分辨率滑杆，压缩后的分辨率跟着变', async () => {
    await pickVideo()
    const slider = screen.getByLabelText('分辨率')
    fireEvent.change(slider, { target: { value: '1280' } })
    // 生效值同时出现在对照表与滑杆标题里
    await waitFor(() => expect(screen.getAllByText('1280×720').length).toBeGreaterThan(0))
  })

  it('点开始压缩把生效值发给服务端', async () => {
    await pickVideo()
    startCompress.mockResolvedValue({ id: 'job1' })
    screen.getByText('开始压缩').click()
    await waitFor(() => expect(startCompress).toHaveBeenCalled())
    const payload = startCompress.mock.calls[0][0]
    expect(payload.path).toBe('C:/a/发布会.mp4')
    expect(payload.width).toBe(1920)
    expect(payload.bitrateKBps).toBeCloseTo(976.5625, 3)
  })

  it('任务失败时在当前页面显示原因', async () => {
    const view = await pickVideo()
    startCompress.mockResolvedValue({ id: 'job1' })
    screen.getByText('开始压缩').click()
    await waitFor(() => expect(startCompress).toHaveBeenCalled())

    jobState.current = {
      job1: {
        id: 'job1',
        status: 'error',
        stage: '失败',
        progress: 0,
        error: { message: '压缩失败，这个视频处理不下来，换一个试试' }
      }
    }
    view.rerender(
      <MemoryRouter>
        <VideoCompress />
      </MemoryRouter>
    )
    await waitFor(() => expect(screen.getAllByText(/压缩失败/).length).toBeGreaterThan(0))
  })
  it('没有视频轨的文件给出提示', async () => {
    pickFiles.mockResolvedValue({ paths: [{ path: 'C:/a/纯音频.mp4', name: '纯音频.mp4', size: 1024 }] })
    probe.mockResolvedValue({ ...PROBE_INFO, hasVideo: false })
    render(
      <MemoryRouter>
        <VideoCompress />
      </MemoryRouter>
    )
    screen.getByLabelText('选择或拖入媒体文件').click()
    await waitFor(() => expect(screen.getByText(/没有视频轨/)).toBeInTheDocument())
  })

  it('上次压缩完成时给出查看结果的入口', async () => {
    getJobs.mockResolvedValue({
      jobs: [{ id: 'old1', app: 'video-compress', status: 'done', createdAt: 1, result: {} }]
    })
    render(
      <MemoryRouter>
        <VideoCompress />
      </MemoryRouter>
    )
    await waitFor(() => expect(screen.getByText('查看结果')).toBeInTheDocument())
  })

  it('上次的任务还在跑时自动接上进度弹窗', async () => {
    getJobs.mockResolvedValue({
      jobs: [{ id: 'old2', app: 'video-compress', status: 'running', createdAt: 1, progress: 0.4 }]
    })
    render(
      <MemoryRouter>
        <VideoCompress />
      </MemoryRouter>
    )
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())
    expect(screen.getByText('40%')).toBeInTheDocument()
  })
})
