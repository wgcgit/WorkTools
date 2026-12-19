import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import Upload from '../Upload'

// Mock DropZone to avoid actual file input handling
vi.mock('../../common/DropZone', () => ({
  default: () => <div data-testid="mock-dropzone">Mock DropZone</div>
}))

// Mock ProgressBar
vi.mock('../../common/ProgressBar', () => ({
  default: ({ progress }) => <div data-testid="progress">{progress}%</div>
}))

describe('Upload', () => {
  const defaultProps = {
    onFileSelect: vi.fn()
  }

  it('should render back button', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    expect(screen.getByText('返回')).toBeInTheDocument()
  })

  it('should render title', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    expect(screen.getByText('PDF 加水印')).toBeInTheDocument()
  })

  it('should render DropZone', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    expect(screen.getByTestId('mock-dropzone')).toBeInTheDocument()
  })
})
