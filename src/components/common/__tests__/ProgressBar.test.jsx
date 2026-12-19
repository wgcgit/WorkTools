import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ProgressBar from '../ProgressBar'

describe('ProgressBar', () => {
  it('should display progress percentage', () => {
    render(<ProgressBar progress={50} />)
    expect(screen.getByText('50%')).toBeInTheDocument()
  })

  it('should display 0%', () => {
    render(<ProgressBar progress={0} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('should display 100%', () => {
    render(<ProgressBar progress={100} />)
    expect(screen.getByText('100%')).toBeInTheDocument()
  })

  it('should clamp progress to 0-100', () => {
    const { rerender } = render(<ProgressBar progress={150} />)
    expect(screen.getByText('100%')).toBeInTheDocument()

    rerender(<ProgressBar progress={-10} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('should hide text when showText is false', () => {
    render(<ProgressBar progress={50} showText={false} />)
    expect(screen.queryByText('50%')).not.toBeInTheDocument()
  })
})
