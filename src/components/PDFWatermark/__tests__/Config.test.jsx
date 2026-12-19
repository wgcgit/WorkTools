import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import Config from '../Config'

describe('Config', () => {
  const defaultProps = {
    pdfBytes: new Uint8Array(),
    config: {
      text: '',
      fontSize: 100,
      color: 'black',
      opacity: 100,
      rotation: -45,
      layout: 'multiple',
      spacingX: 200,
      spacingY: 200,
      startPage: 1,
      endPage: null
    },
    onChange: vi.fn(),
    onConfirm: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should disable confirm button when text is empty', () => {
    render(<BrowserRouter><Config {...defaultProps} /></BrowserRouter>)
    expect(screen.getByText('确认添加水印')).toBeDisabled()
  })

  it('should enable confirm button when text is provided', () => {
    render(<BrowserRouter><Config {...defaultProps} config={{ ...defaultProps.config, text: 'TEST' }} /></BrowserRouter>)
    expect(screen.getByText('确认添加水印')).not.toBeDisabled()
  })

  it('should trigger onChange when text changes', () => {
    render(<BrowserRouter><Config {...defaultProps} /></BrowserRouter>)
    const input = screen.getByPlaceholderText('请输入水印文字')
    fireEvent.change(input, { target: { value: 'WATERMARK' } })
    expect(defaultProps.onChange).toHaveBeenCalled()
  })

  it('should display all color options', () => {
    render(<BrowserRouter><Config {...defaultProps} config={{ ...defaultProps.config, text: 'TEST' }} /></BrowserRouter>)
    expect(screen.getByText('黑')).toBeInTheDocument()
    expect(screen.getByText('白')).toBeInTheDocument()
    expect(screen.getByText('绿')).toBeInTheDocument()
    expect(screen.getByText('红')).toBeInTheDocument()
    expect(screen.getByText('黄')).toBeInTheDocument()
    expect(screen.getByText('蓝')).toBeInTheDocument()
    expect(screen.getByText('紫')).toBeInTheDocument()
  })

  it('should display rotation options', () => {
    render(<BrowserRouter><Config {...defaultProps} config={{ ...defaultProps.config, text: 'TEST' }} /></BrowserRouter>)
    expect(screen.getByText('-45°')).toBeInTheDocument()
    expect(screen.getByText('0°')).toBeInTheDocument()
    expect(screen.getByText('45°')).toBeInTheDocument()
  })

  it('should display layout options', () => {
    render(<BrowserRouter><Config {...defaultProps} config={{ ...defaultProps.config, text: 'TEST' }} /></BrowserRouter>)
    expect(screen.getByText('多排')).toBeInTheDocument()
    expect(screen.getByText('单排')).toBeInTheDocument()
  })

  it('should trigger onConfirm when confirm button is clicked', () => {
    render(<BrowserRouter><Config {...defaultProps} config={{ ...defaultProps.config, text: 'TEST' }} /></BrowserRouter>)
    fireEvent.click(screen.getByText('确认添加水印'))
    expect(defaultProps.onConfirm).toHaveBeenCalled()
  })
})
