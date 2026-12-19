import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Result from '../Result'

const getJob = vi.fn()

vi.mock('../../../lib/api', () => ({
  api: {
    getJob: (...args) => getJob(...args),
    getThumbUrl: (id) => `/api/thumbs/${id}`,
    reveal: () => Promise.resolve({ ok: true }),
    envInfo: () => Promise.resolve({ picker: true, platform: 'win32' }),
    downloadUrl: (p) => `/api/files/download?path=${encodeURIComponent(p)}`
  },
  subscribeJobs: () => () => {}
}))

const DONE_JOB = {
  id: 'job42',
  status: 'done',
  result: {
    outputPath: 'D:\\v\\发布会_压缩.mp4',
    outputName: '发布会_压缩.mp4',
    size: 71383000,
    width: 1280,
    height: 720,
    bitrateKBps: 300.1,
    duration: 221,
    source: { width: 1920, height: 1080, bitrateKBps: 976.5625, size: 224480750, duration: 221 }
  }
}

function renderAt(jobId = 'job42') {
  return render(
    <MemoryRouter initialEntries={[`/video-compress/result/${jobId}`]}>
      <Routes>
        <Route path="/video-compress/result/:jobId" element={<Result />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('VideoCompress 结果页', () => {
  beforeEach(() => {
    getJob.mockReset()
  })

  it('显示文件名、分辨率、比特率、大小、时长', async () => {
    getJob.mockResolvedValue(DONE_JOB)
    renderAt()
    await waitFor(() => expect(screen.getByText('发布会_压缩.mp4')).toBeInTheDocument())
    expect(screen.getAllByText('1280×720').length).toBeGreaterThan(0)
    expect(screen.getAllByText('300 KB/s').length).toBeGreaterThan(0)
    expect(screen.getAllByText('68.1 MB').length).toBeGreaterThan(0)
    expect(screen.getAllByText('03:41').length).toBeGreaterThan(0)
  })

  it('截图来自缩略图接口', async () => {
    getJob.mockResolvedValue(DONE_JOB)
    renderAt()
    await waitFor(() => expect(screen.getByText('发布会_压缩.mp4')).toBeInTheDocument())
    const img = screen.getByAltText('压缩后视频的第一帧')
    expect(img.getAttribute('src')).toBe('/api/thumbs/job42')
  })

  it('有压缩前后对照', async () => {
    getJob.mockResolvedValue(DONE_JOB)
    renderAt()
    await waitFor(() => expect(screen.getByText('原视频')).toBeInTheDocument())
    expect(screen.getByText('压缩后')).toBeInTheDocument()
    expect(screen.getAllByText('1920×1080').length).toBeGreaterThan(0)
  })

  it('任务查不到时给出提示与重试入口', async () => {
    getJob.mockResolvedValue(null)
    renderAt()
    await waitFor(() => expect(screen.getAllByText(/结果已经过期/).length).toBeGreaterThan(0))
    expect(screen.getByText('重新压缩')).toBeInTheDocument()
  })
})
