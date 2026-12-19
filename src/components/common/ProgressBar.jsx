import styles from './common.module.css'

export default function ProgressBar({ progress, showText = true }) {
  const clampedProgress = Math.min(100, Math.max(0, progress))

  return (
    <div className={styles.progressContainer}>
      <div className={styles.progressTrack}>
        <div
          className={styles.progressBar}
          style={{ width: `${clampedProgress}%` }}
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
      {showText && (
        <div className={styles.progressText}>
          {Math.round(clampedProgress)}%
        </div>
      )}
    </div>
  )
}
