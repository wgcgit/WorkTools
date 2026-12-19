import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Result from '../Result'

describe('Result', () => {
  const defaultProps = {
    resultBytes: new Uint8Array([1, 2, 3]),
    fileName: 'test_watermarked.pdf',
    onBack: vi.fn(),
    onDownload: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should display success title', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('PDF 加水印成功')).toBeInTheDocument()
  })

  it('should display description', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('文件已处理完成，点击下方按钮下载')).toBeInTheDocument()
  })

  it('should display download button', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('下载 PDF')).toBeInTheDocument()
  })

  it('should display back button', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('返回首页')).toBeInTheDocument()
  })

  it('should trigger onDownload when download button is clicked', () => {
    render(<Result {...defaultProps} />)
    fireEvent.click(screen.getByText('下载 PDF'))
    expect(defaultProps.onDownload).toHaveBeenCalled()
  })

  it('should trigger onBack when back button is clicked', () => {
    render(<Result {...defaultProps} />)
    fireEvent.click(screen.getByText('返回首页'))
    expect(defaultProps.onBack).toHaveBeenCalled()
  })
})
