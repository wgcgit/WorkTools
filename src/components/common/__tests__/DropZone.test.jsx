import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import DropZone from '../DropZone'

describe('DropZone', () => {
  const defaultProps = {
    onFileSelect: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render upload text', () => {
    render(<DropZone {...defaultProps} />)
    expect(screen.getByText('点击或拖拽 PDF 文件到框中')).toBeInTheDocument()
  })

  it('should render hint text', () => {
    render(<DropZone {...defaultProps} />)
    expect(screen.getByText('支持 .pdf 格式')).toBeInTheDocument()
  })

  it('should trigger file select on click', () => {
    render(<DropZone {...defaultProps} />)
    const dropZone = screen.getByRole('button')
    fireEvent.click(dropZone)
  })

  it('should show error for non-PDF file', () => {
    render(<DropZone {...defaultProps} accept="pdf" />)
    const dropZone = screen.getByRole('button')

    const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] }
    })

    expect(screen.getByText('请上传 PDF 格式文件')).toBeInTheDocument()
  })

  it('should not respond when disabled', () => {
    render(<DropZone {...defaultProps} disabled />)
    const dropZone = screen.getByRole('button')
    fireEvent.click(dropZone)
    expect(defaultProps.onFileSelect).not.toHaveBeenCalled()
  })
})
