import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import AppShell from '../../components/common/AppShell'
import { api } from '../../lib/api'
import { useEnv } from '../../lib/env'
import { formatSize, formatDuration } from './VideoCompress'
import styles from './styles/VideoCompress.module.css'

export default function VideoCompressResult() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const env = useEnv()
  const [job, setJob] = useState(null)
  const [missing, setMissing] = useState(false)
  const [thumbFailed, setThumbFailed] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .getJob(jobId)
      .then((data) => {
        if (!alive) return
        if (!data || data.status !== 'done') {
          setMissing(true)
          return
        }
        setJob(data)
      })
      .catch(() => alive && setMissing(true))
    return () => {
      alive = false
    }
  }, [jobId])

  if (missing) {
    return (
      <AppShell title="压缩结果" subtitle="这个任务的结果已经过期了">
        <div className={styles.errorCard}>
          <div className={styles.errorTitle}>这个任务的结果已经过期了，请重新压缩</div>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} onClick={() => navigate('/video-compress?new=1')}>
              重新压缩
            </button>
            <button type="button" className={styles.btnGhost} onClick={() => navigate('/')}>
              回首页
            </button>
          </div>
        </div>
      </AppShell>
    )
  }

  if (!job) {
    return (
      <AppShell title="压缩结果">
        <div className={styles.note}>正在读取结果…</div>
      </AppShell>
    )
  }

  const r = job.result
  const src = r.source || {}
  const ratio = r.width && r.height ? r.width / r.height : 16 / 9

  const rows = [
    ['文件名称', r.outputName],
    ['分辨率', `${r.width}×${r.height}`],
    ['比特率', `${Math.round(r.bitrateKBps)} KB/s`],
    ['大小', formatSize(r.size)],
    ['时长', formatDuration(r.duration)]
  ]

  return (
    <AppShell title="压缩完成" subtitle={r.outputPath}>
      <div className={styles.resultCard}>
        <div className={styles.previewWrap} style={{ aspectRatio: String(ratio) }}>
          {thumbFailed ? (
            <div className={styles.previewFallback}>
              <span>截图不可用</span>
            </div>
          ) : (
            <img
              className={styles.preview}
              src={api.getThumbUrl(job.id)}
              alt="压缩后视频的第一帧"
              onError={() => setThumbFailed(true)}
            />
          )}
        </div>

        <dl className={styles.resultTable}>
          {rows.map(([label, value]) => (
            <div className={styles.resultRow} key={label}>
              <dt className={styles.resultLabel}>{label}</dt>
              <dd className={styles.resultValue}>{value}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.compare}>
          <div className={styles.compareHead}>
            <span className={styles.compareCol}>原视频</span>
            <span className={styles.compareCol}>压缩后</span>
          </div>
          <div className={styles.compareRow}>
            <span className={styles.compareLabel}>大小</span>
            <span className={styles.compareVal}>{formatSize(src.size)}</span>
            <span className={styles.compareVal}>{formatSize(r.size)}</span>
          </div>
          <div className={styles.compareRow}>
            <span className={styles.compareLabel}>分辨率</span>
            <span className={styles.compareVal}>
              {src.width}×{src.height}
            </span>
            <span className={styles.compareVal}>
              {r.width}×{r.height}
            </span>
          </div>
          <div className={styles.compareRow}>
            <span className={styles.compareLabel}>比特率</span>
            <span className={styles.compareVal}>{Math.round(src.bitrateKBps)} KB/s</span>
            <span className={styles.compareVal}>{Math.round(r.bitrateKBps)} KB/s</span>
          </div>
        </div>

        <div className={styles.actions}>
          {env.picker ? (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => api.reveal(r.outputPath)}
            >
              打开所在文件夹
            </button>
          ) : (
            <a className={styles.btnPrimary} href={api.downloadUrl(r.outputPath)} download>
              下载 mp4
            </a>
          )}
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => navigate('/video-compress?new=1')}
          >
            再压一个
          </button>
        </div>
      </div>
    </AppShell>
  )
}
