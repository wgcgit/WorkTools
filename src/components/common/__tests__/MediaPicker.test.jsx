import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import MediaPicker from '../MediaPicker'

vi.mock('../../../lib/api', () => ({
  api: {
    envInfo: vi.fn(),
    pickFiles: vi.fn(),
    uploadFile: vi.fn()
  }
}))

import { api } from '../../../lib/api'

describe('MediaPicker 上传进度', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.envInfo.mockResolvedValue({ platform: 'linux', picker: false })
  })

  it('上传中显示文件名、大小与百分比', async () => {
    let report
    api.uploadFile.mockImplementation((file, onProgress) => {
      report = () => onProgress(0.42)
      return new Promise(() => {}) // 一直不结束，保持上传中状态
    })

    const { container } = render(<MediaPicker onSelect={vi.fn()} />)
    const input = container.querySelector('input[type=file]')
    const file = new File(['x'.repeat(1024 * 1024)], 'demo.mp4', { type: 'video/mp4' })
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => expect(screen.getByText('demo.mp4')).toBeInTheDocument())
    expect(screen.getByText(/正在上传 0%/)).toBeInTheDocument()

    act(() => report())

    await waitFor(() => expect(screen.getByText(/正在上传 42%/)).toBeInTheDocument())
    const bar = screen.getByRole('progressbar', { name: '上传进度' })
    expect(bar).toHaveAttribute('aria-valuenow', '42')
  })

  it('上传完成后隐藏进度条并回调选中的文件', async () => {
    api.uploadFile.mockImplementation((file, onProgress) => {
      onProgress(1)
      return Promise.resolve({ path: '/tmp/demo.mp4', name: 'demo.mp4', size: file.size })
    })
    const onSelect = vi.fn()
    const { container } = render(<MediaPicker onSelect={onSelect} />)
    const input = container.querySelector('input[type=file]')
    const file = new File(['abc'], 'a.mp3', { type: 'audio/mpeg' })
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ path: '/tmp/demo.mp4' })))
    expect(screen.queryByRole('progressbar', { name: '上传进度' })).not.toBeInTheDocument()
  })
})
