import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import styles from './media.module.css'

const EXT_HINT = '支持 mp4 / mov / mkv / avi / mp3 / wav / m4a / flac'
const VIDEO_EXT_HINT = '支持 mp4 / mov / mkv / avi / webm / m4v'

/** 不同应用的拖拽 accept：视频压缩只收视频 */
const ACCEPT = {
  video: 'video/*,.mp4,.mov,.mkv,.avi,.webm,.m4v',
  media: 'video/*,audio/*,.mp4,.mov,.mkv,.avi,.mp3,.wav,.m4a,.flac,.aac,.ogg,.wma'
}

function formatSize(bytes) {
  if (!bytes) return '0 B'
  const mb = bytes / 1024 / 1024
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

/**
 * 文件接入：
 *   - 本机（Windows）：点一下弹原生对话框，直接拿到真实路径；
 *   - 服务器部署：没有原生对话框，改用浏览器的文件选择框上传到服务器。
 * 拖拽进来同样是上传通道。上传时显示进度条。两种方式都不会自动启动处理。
 */
export default function MediaPicker({ onSelect, disabled = false, hint, filter = 'media' }) {
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hasNativePicker, setHasNativePicker] = useState(null) // null = 还没问过服务端
  const [upload, setUpload] = useState(null) // { name, size, percent }
  const inputRef = useRef(null)

  const hintText = hint || (filter === 'video' ? VIDEO_EXT_HINT : EXT_HINT)

  useEffect(() => {
    let alive = true
    api
      .envInfo()
      .then((info) => alive && setHasNativePicker(!!info?.picker))
      .catch(() => alive && setHasNativePicker(false))
    return () => {
      alive = false
    }
  }, [])

  const uploadFile = async (file) => {
    setBusy(true)
    setError('')
    setUpload({ name: file.name, size: file.size, percent: 0 })
    try {
      const uploaded = await api.uploadFile(file, (ratio) => {
        const percent = Math.min(100, Math.max(0, ratio * 100))
        setUpload((prev) => (prev ? { ...prev, percent } : prev))
      })
      onSelect(uploaded)
    } catch (err) {
      setError(err.message)
    } finally {
      setUpload(null)
      setBusy(false)
    }
  }

  const handlePick = async () => {
    if (hasNativePicker === false) {
      inputRef.current?.click()
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.pickFiles({ filter })
      const file = res?.paths?.[0]
      if (file) onSelect(file)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setDragging(false)
    if (disabled || busy) return
    const file = e.dataTransfer?.files?.[0]
    if (!file) return
    await uploadFile(file)
  }

  const className = [
    styles.dropZone,
    dragging && styles.dragging,
    (disabled || busy) && styles.disabled
  ].filter(Boolean).join(' ')

  return (
    <div className={styles.pickerWrap}>
      <input
        ref={inputRef}
        type="file"
        className={styles.hiddenFileInput}
        accept={ACCEPT[filter] || ACCEPT.media}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) uploadFile(file)
        }}
      />
      <div
        className={className}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled && !busy) setDragging(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragging(false)
        }}
        onDrop={handleDrop}
        onClick={() => !disabled && !busy && handlePick()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && !disabled && handlePick()}
        aria-label="选择或拖入媒体文件"
      >
        <svg className={styles.dropIcon} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 32V16M16 24l8-8 8 8" />
          <path d="M8 36v4a4 4 0 004 4h24a4 4 0 004-4v-4" />
        </svg>
        {upload ? (
          <div className={styles.uploadBox}>
            <p className={styles.uploadName}>{upload.name}</p>
            <p className={styles.uploadMeta}>
              {formatSize(upload.size)} · 正在上传 {Math.round(upload.percent)}%
            </p>
            <div
              className={styles.uploadTrack}
              role="progressbar"
              aria-valuenow={Math.round(upload.percent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="上传进度"
            >
              <div className={styles.uploadFill} style={{ width: `${upload.percent}%` }} />
            </div>
          </div>
        ) : (
          <>
            <p className={styles.dropText}>
              {busy
                ? '正在读取文件…'
                : hasNativePicker === false
                  ? '点击选择文件，或把文件拖到这里（文件会上传到服务器处理）'
                  : '点击选择文件，或把文件拖到这里'}
            </p>
            <p className={styles.dropHint}>{hintText}</p>
          </>
        )}
        {error && <div className={styles.errorText}>{error}</div>}
      </div>
    </div>
  )
}
