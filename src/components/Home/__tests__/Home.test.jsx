import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import Home from '../Home'

vi.mock('../../config/tools', () => ({
  TOOLS: [
    {
      id: 'pdf-watermark',
      name: 'PDF 加水印',
      description: '为 PDF 文档添加文字水印',
      icon: '<svg></svg>',
      path: '/pdf-watermark'
    }
  ]
}))

describe('Home', () => {
  it('should render title', () => {
    render(<BrowserRouter><Home /></BrowserRouter>)
    expect(screen.getByText('办公常用工具')).toBeInTheDocument()
  })

  it('should render tool card', () => {
    render(<BrowserRouter><Home /></BrowserRouter>)
    expect(screen.getByText('PDF 加水印')).toBeInTheDocument()
    expect(screen.getByText('为 PDF 文档添加文字水印')).toBeInTheDocument()
  })

  it('should render subtitle', () => {
    render(<BrowserRouter><Home /></BrowserRouter>)
    expect(screen.getByText('简洁高效的在线工具，提升您的工作效率')).toBeInTheDocument()
  })
})
