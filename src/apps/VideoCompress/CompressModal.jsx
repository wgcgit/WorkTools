import { useEffect, useState } from 'react'
import styles from './styles/VideoCompress.module.css'

function formatDuration(sec) {
  if (!sec || !Number.isFinite(sec)) return '--:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * 压缩进度弹窗。
 * ETA = (1 - 进度) × 已用时 / 进度；进度太小的时候估不准，就不显示。
 */
export default function CompressModal({ job, onCancel, onBackground }) {
  const progress = Math.min(1, Math.max(0, job.progress || 0))
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const elapsed = job.createdAt ? Math.max(0, (now - job.createdAt) / 1000) : 0
  const eta = progress >= 0.05 ? ((1 - progress) * elapsed) / progress : null
  const processed = progress * (job.meta?.duration || 0)

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="压缩进度">
      <div className={styles.modal}>
        <div className={styles.modalTitle}>{job.stage || '处理中'}</div>

        <div className={styles.modalPct}>{Math.round(progress * 100)}%</div>

        <div className={styles.modalTrack}>
          <div className={styles.modalFill} style={{ width: `${progress * 100}%` }} />
        </div>

        <div className={styles.modalMeta}>
          <span>
            已处理 {formatDuration(processed)}
            {job.meta?.duration ? ` / ${formatDuration(job.meta.duration)}` : ''}
          </span>
          {eta !== null && <span>预计还需 {formatDuration(eta)}</span>}
        </div>

        {job.message && <div className={styles.modalNote}>{job.message}</div>}

        <div className={styles.modalActions}>
          <button type="button" className={styles.btnGhost} onClick={onBackground}>
            后台运行
          </button>
          <button type="button" className={styles.btnPrimary} onClick={onCancel}>
            取消压缩
          </button>
        </div>
      </div>
    </div>
  )
}
