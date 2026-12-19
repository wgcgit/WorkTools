import { useState, useRef } from 'react'
import styles from './common.module.css'

// Upload icon
function UploadIcon() {
  return (
    <svg className={styles.dropZoneIcon} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 32V16M16 24l8-8 8 8"/>
      <path d="M8 36v4a4 4 0 004 4h24a4 4 0 004-4v-4"/>
    </svg>
  )
}

export default function DropZone({ onFileSelect, accept = 'pdf', disabled = false }) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState(null)
  const inputRef = useRef(null)

  const handleDragOver = (e) => {
    e.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return

    const file = e.dataTransfer.files[0]
    if (file) validateAndSelect(file)
  }

  const handleClick = () => {
    if (!disabled) inputRef.current?.click()
  }

  const handleChange = (e) => {
    const file = e.target.files?.[0]
    if (file) validateAndSelect(file)
    e.target.value = ''
  }

  const validateAndSelect = (file) => {
    setError(null)
    // PDF type validation
    if (accept === 'pdf' && file.type !== 'application/pdf') {
      setError('请上传 PDF 格式文件')
      return
    }
    onFileSelect(file)
  }

  const className = [
    styles.dropZone,
    isDragging && styles.dragging,
    disabled && styles.disabled,
    error && styles.error
  ].filter(Boolean).join(' ')

  return (
    <div className={styles.container}>
      <div
        className={className}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && handleClick()}
        aria-label="上传文件区域"
      >
        <UploadIcon />
        <p className={styles.dropZoneText}>
          点击或拖拽 PDF 文件到框中
        </p>
        <p className={styles.dropZoneHint}>
          支持 .pdf 格式
        </p>
        {error && <div className={styles.errorText}>{error}</div>}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleChange}
          className={styles.hiddenInput}
        />
      </div>
    </div>
  )
}
