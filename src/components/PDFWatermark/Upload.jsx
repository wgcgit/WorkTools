import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DropZone from '../common/DropZone'
import ProgressBar from '../common/ProgressBar'
import { readFileAsArrayBuffer } from '../../utils/pdf-watermark'
import styles from './styles/Upload.module.css'

// Back arrow icon
function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 12L6 8l4-4"/>
    </svg>
  )
}

export default function Upload({ onFileSelect }) {
  const navigate = useNavigate()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const handleFileSelect = async (file) => {
    setUploading(true)
    setProgress(0)

    // Simulate progress (actual file reading can't track precise progress)
    const progressInterval = setInterval(() => {
      setProgress(p => Math.min(p + 10, 90))
    }, 100)

    try {
      const arrayBuffer = await readFileAsArrayBuffer(file)
      clearInterval(progressInterval)
      setProgress(100)

      const pdfBytes = new Uint8Array(arrayBuffer)
      onFileSelect(pdfBytes, file.name)
    } catch (err) {
      clearInterval(progressInterval)
      setUploading(false)
      setProgress(0)
      alert('文件读取失败')
    }
  }

  const handleBack = () => {
    navigate('/')
  }

  if (uploading) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button className={styles.backBtn} onClick={handleBack}>
            <ArrowLeftIcon />
            <span>返回</span>
          </button>
        </div>
        <div className={styles.uploading}>
          <ProgressBar progress={progress} />
          <div className={styles.uploadingText}>正在读取文件...</div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={handleBack}>
          <ArrowLeftIcon />
          <span>返回</span>
        </button>
        <h1 className={styles.title}>PDF 加水印</h1>
      </div>
      <div className={styles.dropZoneWrapper}>
        <DropZone onFileSelect={handleFileSelect} accept="pdf" />
      </div>
    </div>
  )
}
