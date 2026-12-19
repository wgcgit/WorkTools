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
  // 用户手动拖过码率滑杆后，就以用户值为准，不再跟着分辨率自动变
  const [bitrateTouched, setBitrateTouched] = useState(false)
  const [jobId, setJobId] = useState(null)
  const [restoredJob, setRestoredJob] = useState(null)
  const [error, setError] = useState('')
  const [outputDir, setOutputDir] = useState('')
  // 本次会话临时找回的原目录（只对当前这个文件有效，不写进设置）
  const [foundDir, setFoundDir] = useState('')
  const [seeking, setSeeking] = useState(false)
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
      .then((s) => setOutputDir(s?.compressOutputDir || ''))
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
    // 源比特率读不出来时（个别容器不给码率），按像素量估一个够用的默认值
    const probed = kbpsToKBps(info.videoBitrateKbps)
    const guessed = !probed && displayW ? Math.round((displayW * displayH) / 1000) : 0
    const sourceKBps = probed || guessed
    const outW = targetWidth(width, displayW)
    const outH = targetHeight(outW, displayW, displayH)
    // 码率没手动调过时，跟随分辨率按像素比例联动（降分辨率 → 码率降 → 体积降）
    const scale = displayW ? outW / displayW : 1
    const autoKBps = sourceKBps * scale
    const effKBps = clampVideoBitrateKBps(bitrateTouched ? bitrate : autoKBps)
    const audioKbps = audioBitrateFor(info.audioBitrateKbps, info.hasAudio)
    return {
      displayW,
      displayH,
      sourceKBps,
      bitrateUnknown: !probed,
      outW,
      outH,
      autoKBps,
      effKBps,
      estimate: estimateBytes(effKBps, audioKbps, info.duration)
    }
  }, [info, width, bitrate, bitrateTouched])

  const handleSelect = async (picked) => {
    setError('')
    setLastDone(null)
    setFile(null)
    setJobId(null)
    setFoundDir('')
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
      setBitrateTouched(false)
      // 拖进来的文件浏览器不给真实路径，反查本机找找它原本在哪
      if (picked.uploaded) findOrigin(picked)
    } catch (err) {
      setError(err.message || '文件无法解析，可能已损坏或受保护')
    }
  }

  /** 拖拽上传的文件：按文件名+大小在本机常见目录里反查原位置 */
  const findOrigin = async (picked) => {
    setSeeking(true)
    try {
      const res = await api.findOrigin({ name: picked.name, size: picked.size })
      if (res?.found && res.dir) setFoundDir(res.dir)
    } catch {
      /* 找不到就按默认走 */
    } finally {
      setSeeking(false)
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
        outputDir: foundDir || outputDir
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
    setFoundDir('')
  }

  const chooseOutputDir = async () => {
    try {
      const res = await api.pickDir({ title: '选择输出目录' })
      if (!res?.path) return
      setOutputDir(res.path)
      setFoundDir('')
      await api.saveSettings({ compressOutputDir: res.path })
    } catch (err) {
      setError(err.message)
    }
  }

  const resetOutputDir = async () => {
    setOutputDir('')
    setFoundDir('')
    await api.saveSettings({ compressOutputDir: '' }).catch(() => {})
  }

  const busy = Boolean(job && ['queued', 'validating', 'running'].includes(job.status))
  const failed = Boolean(job && job.status === 'error')
  const tooSmall = Boolean(derived && derived.displayW && derived.displayW < 160)
  // 生效的输出目录：本次找回的原目录优先于设置里的默认
  const effectiveDir = foundDir || outputDir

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
              value={bitrateTouched ? bitrate : Math.round(derived.autoKBps)}
              disabled={busy}
              onChange={(e) => {
                setBitrate(Number(e.target.value))
                setBitrateTouched(true)
              }}
              aria-label="比特率"
            />
            <div className={styles.sliderFoot}>
              <span>0</span>
              <span>
                {derived.bitrateUnknown
                  ? '原视频比特率读不出来，按分辨率估了个默认值'
                  : `${formatBitrate(derived.sourceKBps)} KB/s（原始）`}
              </span>
            </div>
            <p className={styles.note}>
              {bitrateTouched
                ? '码率以你设的值为准。'
                : '码率跟着分辨率走：分辨率降一半，码率和预计体积跟着降一半。'}
              {bitrateTouched && (
                <button type="button" className={styles.bannerLink} onClick={() => setBitrateTouched(false)}>
                  恢复自动
                </button>
              )}
            </p>
          </div>

          {/* 输出目录 */}
          <div className={styles.fileRow}>
            <span className={styles.note}>
              {env.picker
                ? `输出目录：${effectiveDir || '与源视频同目录（默认）'}`
                : '输出目录：服务器上的固定目录，完成后可下载'}
            </span>
            {env.picker && (
              <span className={styles.actions}>
                <button type="button" className={styles.btnGhost} onClick={chooseOutputDir} disabled={busy}>
                  选择目录
                </button>
                {(outputDir || foundDir) && (
                  <button type="button" className={styles.btnGhost} onClick={resetOutputDir} disabled={busy}>
                    恢复默认
                  </button>
                )}
              </span>
            )}
          </div>

          {file.uploaded && (
            <p className={styles.note}>
              {seeking
                ? '正在找这个文件原本的目录…'
                : foundDir
                  ? `找到了，它原本在 ${foundDir}，产物就放那儿。`
                  : '拖进来的文件浏览器拿不到它原来的目录，产物只能落在「下载」文件夹。点「选择文件」用系统对话框挑一次，就会落在原视频旁边。'}
            </p>
          )}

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
