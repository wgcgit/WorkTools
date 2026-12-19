import styles from './styles/Result.module.css'

// Download icon
function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
    </svg>
  )
}

// Success checkmark icon
function SuccessIcon() {
  return (
    <svg className={styles.successIcon} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="32" cy="32" r="28"/>
      <path d="M20 32l8 8 16-16"/>
    </svg>
  )
}

export default function Result({ resultBytes, fileName, onBack, onDownload }) {
  const handleDownload = () => {
    if (onDownload) onDownload()
  }

  return (
    <div className={styles.container}>
      <div className={styles.successBox}>
        <SuccessIcon />
        <h1 className={styles.successTitle}>PDF 加水印成功</h1>
        <p className={styles.successDesc}>文件已处理完成，点击下方按钮下载</p>
        <div className={styles.actions}>
          <button className={styles.primaryBtn} onClick={handleDownload}>
            <DownloadIcon />
            <span>下载 PDF</span>
          </button>
          <button className={styles.secondaryBtn} onClick={onBack}>
            返回首页
          </button>
        </div>
      </div>
    </div>
  )
}
