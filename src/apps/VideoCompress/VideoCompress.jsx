import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import AppShell from '../../components/common/AppShell'
import MediaPicker from '../../components/common/MediaPicker'
import CompressModal from './CompressModal'
import { api } from '../../lib/api'
import { useJobs } from '../../lib/jobStore'
import { useEnv } from '../../lib/env'
import {
  kbpsToKBps,
  formatBitrate,
  clampVideoBitrateKBps,
  targetWidth,
  targetHeight,
  audioBitrateFor,
  estimateBytes
} from '../../../shared/compress.js'
import styles from './styles/VideoCompress.module.css'

export function formatSize(bytes) {
  if (!bytes) return '0 B'
  const mb = bytes / 1024 / 1024
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

export function formatDuration(sec) {
  if (!sec) return '--:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function VideoCompress() {
  const [searchParams] = useSearchParams()
  // 「再压一个」带 ?new=1：这是一次全新的开始，不做恢复检查
  const isFresh = searchParams.get('new') === '1'

  const [file, setFile] = useState(null)
  const [width, setWidth] = useState(0)
  const [bitrate, setBitrate] = useState(0)
  const [jobId, setJobId] = useState(null)
  const [restoredJob, setRestoredJob] = useState(null)
  const [error, setError] = useState('')
  const [outputDir, setOutputDir] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [lastDone, setLastDone] = useState(null)

  const { jobs } = useJobs()
  const env = useEnv()
  const navigate = useNavigate()
  const job = jobId ? (jobs[jobId] || restoredJob) : null

  // 挂载时拉一次全量任务（SSE 只推未来事件，刷新后列表是空的）
  useEffect(() => {
    if (isFresh) return undefined
    let alive = true
    api
      .getJobs()
      .then((res) => {
        if (!alive) return
        const list = (res?.jobs || []).filter((j) => j.app === 'video-compress')
        const latest = list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0]
        if (!latest) return
        if (['queued', 'validating', 'running'].includes(latest.status)) {
          // 上次跑到一半（或后台运行中）：接管进度
          setJobId(latest.id)
          setRestoredJob(latest)
          setShowModal(true)
        } else if (latest.status === 'done') {
          setLastDone(latest)
        } else if (latest.status === 'error') {
          setError(latest.error?.message || '上次的压缩失败了')
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [isFresh])

  useEffect(() => {
    api
      .getSettings()
      .then((s) => setOutputDir(s?.outputDir || ''))
      .catch(() => {})
  }, [])

  // 任务完成 → 进结果页
  useEffect(() => {
    if (job?.status === 'done' && job.result) {
      setShowModal(false)
      navigate(`/video-compress/result/${job.id}`)
    }
  }, [job?.status, job?.result, job?.id, navigate])

  const info = file?.info || null

  const derived = useMemo(() => {
    if (!info) return null
    const displayW = info.displayWidth || info.videoWidth || 0
    const displayH = info.displayHeight || info.videoHeight || 0
    const sourceKBps = kbpsToKBps(info.videoBitrateKbps)
    const outW = targetWidth(width, displayW)
    const outH = targetHeight(outW, displayW, displayH)
    const effKBps = clampVideoBitrateKBps(bitrate)
    const audioKbps = audioBitrateFor(info.audioBitrateKbps, info.hasAudio)
    return {
      displayW,
      displayH,
      sourceKBps,
      outW,
      outH,
      effKBps,
      estimate: estimateBytes(effKBps, audioKbps, info.duration)
    }
  }, [info, width, bitrate])

  const handleSelect = async (picked) => {
    setError('')
    setLastDone(null)
    setFile(null)
    setJobId(null)
    try {
      const probed = await api.probe(picked.path)
      if (!probed.hasVideo) {
        setError('这个文件里没有视频轨，换一个带画面的文件')
        return
      }
      const displayW = probed.displayWidth || probed.videoWidth || 0
      setFile({ ...picked, info: probed })
      setWidth(displayW)
      setBitrate(kbpsToKBps(probed.videoBitrateKbps))
    } catch (err) {
      setError(err.message || '文件无法解析，可能已损坏或受保护')
    }
  }

  const handleStart = async () => {
    if (!file || !derived) return
    setError('')
    try {
      const res = await api.startCompress({
        path: file.path,
        width: derived.outW,
        bitrateKBps: derived.effKBps,
        outputDir
      })
      setJobId(res.id)
      setRestoredJob(null)
      setShowModal(true)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleCancel = async () => {
    if (!jobId) return
    await api.cancelJob(jobId).catch(() => {})
    setShowModal(false)
  }

  const handleReset = () => {
    setFile(null)
    setJobId(null)
    setError('')
    setLastDone(null)
  }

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

  const busy = Boolean(job && ['queued', 'validating', 'running'].includes(job.status))
  const failed = Boolean(job && job.status === 'error')
  const tooSmall = Boolean(derived && derived.displayW && derived.displayW < 160)

  return (
    <AppShell
      title="视频压缩"
      subtitle="降分辨率与码率，产物默认落在源视频目录"
    >
      {lastDone && !file && (
        <div className={styles.banner}>
          <span>上次压缩已完成</span>
          <button
            type="button"
            className={styles.bannerLink}
            onClick={() => navigate(`/video-compress/result/${lastDone.id}`)}
          >
            查看结果
          </button>
          <button type="button" className={styles.bannerClose} onClick={() => setLastDone(null)}>
            知道了
          </button>
        </div>
      )}

      {error && (
        <div className={styles.errorCard}>
          <div className={styles.errorTitle}>{error}</div>
          <div className={styles.actions}>
            {file && (
              <button type="button" className={styles.btnPrimary} onClick={handleStart}>
                重试
              </button>
            )}
            <button type="button" className={styles.btnGhost} onClick={handleReset}>
              换一个文件
            </button>
          </div>
        </div>
      )}

      {!file && !busy && (
        <MediaPicker onSelect={handleSelect} filter="video" />
      )}

      {file && derived && (
        <div className={styles.card}>
          <div className={styles.fileRow}>
            <span className={styles.fileName}>{file.name}</span>
            <span className={styles.fileMeta}>
              {formatDuration(info.duration)} · {formatSize(info.size)}
            </span>
          </div>
          <div className={styles.filePath}>{file.path}</div>

          {/* 原视频 vs 压缩后 */}
          <div className={styles.compare}>
            <div className={styles.compareHead}>
              <span className={styles.compareCol}>原视频</span>
              <span className={styles.compareCol}>压缩后</span>
            </div>
            <div className={styles.compareRow}>
              <span className={styles.compareLabel}>大小</span>
              <span className={styles.compareVal}>{formatSize(info.size)}</span>
              <span className={styles.compareVal}>
                {formatSize(derived.estimate)}
                <span className={styles.tag}>估算</span>
              </span>
            </div>
            <div className={styles.compareRow}>
              <span className={styles.compareLabel}>分辨率</span>
              <span className={styles.compareVal}>
                {derived.displayW}×{derived.displayH}
              </span>
              <span className={styles.compareVal}>
                {derived.outW}×{derived.outH}
              </span>
            </div>
            <div className={styles.compareRow}>
              <span className={styles.compareLabel}>比特率</span>
              <span className={styles.compareVal}>
                {formatBitrate(derived.sourceKBps)} KB/s
              </span>
              <span className={styles.compareVal}>{formatBitrate(derived.effKBps)} KB/s</span>
            </div>
          </div>

          {/* 分辨率滑杆 */}
          <div className={styles.sliderBlock}>
            <div className={styles.sliderHead}>
              <span className={styles.sliderTitle}>分辨率</span>
              <span className={styles.sliderValue}>
                {derived.outW}×{derived.outH}
              </span>
            </div>
            <input
              type="range"
              className={styles.slider}
              min={0}
              max={derived.displayW}
              step={1}
              value={width}
              disabled={tooSmall || busy}
              onChange={(e) => setWidth(Number(e.target.value))}
              aria-label="分辨率"
            />
            <div className={styles.sliderFoot}>
              <span>0</span>
              <span>
                {tooSmall
                  ? '源片尺寸过小，不做缩放'
                  : `${derived.displayW}×${derived.displayH}（原始）`}
              </span>
            </div>
          </div>

          {/* 比特率滑杆 */}
          <div className={styles.sliderBlock}>
            <div className={styles.sliderHead}>
              <span className={styles.sliderTitle}>比特率</span>
              <span className={styles.sliderValue}>
                {formatBitrate(derived.effKBps)} KB/s
              </span>
            </div>
            <input
              type="range"
              className={styles.slider}
              min={0}
              max={Math.round(derived.sourceKBps) || 1}
              step={1}
              value={bitrate}
              disabled={busy}
              onChange={(e) => setBitrate(Number(e.target.value))}
              aria-label="比特率"
            />
            <div className={styles.sliderFoot}>
              <span>0</span>
              <span>{formatBitrate(derived.sourceKBps)} KB/s（原始）</span>
            </div>
            <p className={styles.note}>拖动滑杆即时估算压缩后的大小，数值仅供参考。</p>
          </div>

          {/* 输出目录 */}
          <div className={styles.fileRow}>
            <span className={styles.note}>
              {env.picker
                ? `输出目录：${outputDir || '与源视频同目录（默认）'}`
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

          {failed && (
            <div className={styles.errorInline}>
              {job?.error?.message || '压缩失败'}
            </div>
          )}

          {!busy && (
            <div className={styles.actions}>
              <button type="button" className={styles.btnPrimary} onClick={handleStart}>
                开始压缩
              </button>
              <button type="button" className={styles.btnGhost} onClick={handleReset}>
                换一个文件
              </button>
            </div>
          )}
        </div>
      )}

      {showModal && job && (
        <CompressModal
          job={job}
          onCancel={handleCancel}
          onBackground={() => setShowModal(false)}
        />
      )}
    </AppShell>
  )
}
