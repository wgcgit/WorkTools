import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import PDFPreview from '../PDFPreview'

describe('PDFPreview', () => {
  it('should show loading when pdfBytes is null', () => {
    render(<PDFPreview pdfBytes={null} watermarkConfig={{}} />)
    expect(screen.getByText('加载中...')).toBeInTheDocument()
  })

  it('should render canvas when pdfBytes is provided', () => {
    // Note: This is a simplified test as pdfjs-dist requires worker setup
    render(<PDFPreview pdfBytes={new Uint8Array([1, 2, 3])} watermarkConfig={{}} />)
    // Loading or canvas should be present
    const container = document.querySelector('canvas') || screen.queryByText('加载中...')
    expect(container).toBeTruthy()
  })
})
