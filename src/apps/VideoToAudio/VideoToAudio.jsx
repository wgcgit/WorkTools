import { useEffect, useState } from 'react'
import AppShell from '../../components/common/AppShell'
import MediaPicker from '../../components/common/MediaPicker'
import ProgressBar from '../../components/common/ProgressBar'
import { api } from '../../lib/api'
import { useJobs } from '../../lib/jobStore'
import { useEnv } from '../../lib/env'
import styles from '../../components/common/media.module.css'

const PRESETS = [
  { id: 'standard', name: '标准', meta: '16 kHz · 单声道 · 64 kbps' },
  { id: 'high', name: '高音质', meta: '44.1 kHz · 立体声 · 192 kbps' }
]

function formatSize(bytes) {
  if (!bytes) return '0 B'
  const mb = bytes / 1024 / 1024
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

function formatDuration(sec) {
  if (!sec) return '--:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function VideoToAudio() {
  const [file, setFile] = useState(null)
  const [quality, setQuality] = useState('standard')
  const [jobId, setJobId] = useState(null)
  const [error, setError] = useState('')
  const [outputDir, setOutputDir] = useState('')
  const { jobs } = useJobs()
  const env = useEnv()
  const job = jobId ? jobs[jobId] : null

  useEffect(() => {
    api.getSettings()
      .then((s) => {
        if (s.quality) setQuality(s.quality)
        setOutputDir(s.outputDir || '')
      })
      .catch(() => {})
  }, [])

  const chooseOutputDir = async () => {
    try {
      const res = await api.pickDir({ title: '选择输出目录' })
      if (!res?.path) return
      setOutputDir(res.path)
      await api.saveSettings({ outputDir: res.path })
    } catch (err) {
      setError(err.message)
    }
  }

  const resetOutputDir = async () => {
    setOutputDir('')
    await api.saveSettings({ outputDir: '' }).catch(() => {})
  }

  const handleSelect = async (picked) => {
    setError('')
    setFile(null)
    setJobId(null)
    try {
      const info = await api.probe(picked.path)
      if (!info.hasAudio) {
        setError('这个文件里没有音频，换一个带音轨的文件')
        return
      }
      setFile({ ...picked, info })
    } catch (err) {
      setError(err.message || '文件无法解析，可能已损坏或受保护')
    }
  }

  const handleStart = async () => {
    if (!file) return
    setError('')
    try {
      const res = await api.startConvert({ path: file.path, quality })
      setJobId(res.id)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleCancel = async () => {
    if (!jobId) return
    await api.cancelJob(jobId).catch(() => {})
  }

  const handleReset = () => {
    setFile(null)
    setJobId(null)
    setError('')
  }

  const busy = job && ['queued', 'validating', 'running'].includes(job.status)
  const done = job?.status === 'done'
  const failed = job?.status === 'error'
  const cancelled = job?.status === 'cancelled'

  const estimate =
    file && job?.meta?.estimatedSize
      ? job.meta.estimatedSize
      : file?.info?.duration
        ? Math.round((Number(quality === 'high' ? 192 : 64) * 1000 * file.info.duration) / 8)
        : 0

  return (
    <AppShell
      title="视频转音频"
      subtitle="转码成 mp3：本机模式落在源文件同目录，服务器模式完成后下载"
    >
      {!file && !busy && (
        <>
          <MediaPicker onSelect={handleSelect} />
          {error && <div className={styles.error}>{error}</div>}
        </>
      )}

      {file && (
        <div className={styles.fileCard}>
          <div className={styles.fileRow}>
            <span className={styles.fileName}>{file.name}</span>
            <span className={styles.fileMeta}>
              {formatDuration(file.info.duration)} · {formatSize(file.info.size)}
            </span>
          </div>
          <div className={styles.filePath}>{file.path}</div>

          <div className={styles.presets}>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`${styles.preset} ${quality === p.id ? styles.presetActive : ''}`}
                onClick={() => setQuality(p.id)}
                disabled={busy}
              >
                <span className={styles.presetName}>{p.name}</span>
                <span className={styles.presetMeta}>{p.meta}</span>
              </button>
            ))}
          </div>

          <div className={styles.fileRow}>
            <span className={styles.note}>预计输出体积约 {formatSize(estimate)}</span>
          </div>

          <div className={styles.fileRow}>
            <span className={styles.note}>
              {env.picker
                ? `输出目录：${outputDir || '与源文件同目录（默认）'}`
                : '输出目录：服务器上的固定目录，完成后可下载'}
            </span>
            {env.picker && (
              <span className={styles.actions}>
                <button type="button" className={styles.btnGhost} onClick={chooseOutputDir} disabled={busy}>
                  选择目录
                </button>
                {outputDir && (
                  <button type="button" className={styles.btnGhost} onClick={resetOutputDir} disabled={busy}>
                    恢复默认
                  </button>
                )}
              </span>
            )}
          </div>

          {error && <div className={styles.error}>{error}</div>}

          {busy && (
            <div className={styles.progressCard}>
              <div className={styles.progressHead}>
                <span className={styles.stage}>{job.stage || '处理中'}</span>
                <span className={styles.progressPct}>{Math.round((job.progress || 0) * 100)}%</span>
              </div>
              <ProgressBar progress={(job.progress || 0) * 100} showText={false} />
              <div className={styles.actions}>
                <button type="button" className={styles.btnGhost} onClick={handleCancel}>
                  取消
                </button>
              </div>
            </div>
          )}

          {done && job.result && (
            <div className={styles.resultCard}>
              <div className={styles.resultTitle}>转换完成</div>
              <div className={styles.resultPath}>{job.result.outputPath}</div>
              {job.result.silent && (
                <div className={styles.warning}>
                  这个文件的音轨是静音，输出里没有有效声音（文件已保留）
                </div>
              )}
              <div className={styles.actions}>
                {env.picker ? (
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => api.reveal(job.result.outputPath)}
                  >
                    打开所在文件夹
                  </button>
                ) : (
                  <a
                    className={styles.btnPrimary}
                    href={api.downloadUrl(job.result.outputPath)}
                    download
                  >
                    下载 mp3
                  </a>
                )}
                <button type="button" className={styles.btnGhost} onClick={handleStart}>
                  再转一个
                </button>
                <button type="button" className={styles.btnGhost} onClick={handleReset}>
                  换一个文件
                </button>
              </div>
            </div>
          )}

          {failed && (
            <div className={styles.errorCard}>
              <div className={styles.errorTitle}>{job.error?.message || '转换失败'}</div>
              <div className={styles.actions}>
                <button type="button" className={styles.btnPrimary} onClick={handleStart}>
                  重试
                </button>
                <button type="button" className={styles.btnGhost} onClick={handleReset}>
                  换一个文件
                </button>
              </div>
            </div>
          )}

          {cancelled && (
            <div className={styles.errorCard}>
              <div className={styles.errorTitle}>已取消，没有留下半成品</div>
              <div className={styles.actions}>
                <button type="button" className={styles.btnPrimary} onClick={handleStart}>
                  重新开始
                </button>
                <button type="button" className={styles.btnGhost} onClick={handleReset}>
                  换一个文件
                </button>
              </div>
            </div>
          )}

          {!busy && !done && !failed && !cancelled && (
            <div className={styles.actions}>
              <button type="button" className={styles.btnPrimary} onClick={handleStart}>
                开始转换
              </button>
              <button type="button" className={styles.btnGhost} onClick={handleReset}>
                移除
              </button>
            </div>
          )}
        </div>
      )}
    </AppShell>
  )
}
