import { useEffect, useMemo, useState } from 'react'
import AppShell from '../../components/common/AppShell'
import MediaPicker from '../../components/common/MediaPicker'
import ProgressBar from '../../components/common/ProgressBar'
import { api } from '../../lib/api'
import { useJobs } from '../../lib/jobStore'
import { useEnv } from '../../lib/env'
import styles from '../../components/common/media.module.css'

function formatDuration(sec) {
  if (!sec) return '--:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** 预计耗时：按 1 小时音频 2~5 分钟估算，首次运行给区间 */
function estimateMinutes(durationSec) {
  if (!durationSec) return ''
  const hours = durationSec / 3600
  const lo = Math.max(1, Math.round(hours * 2))
  const hi = Math.max(2, Math.round(hours * 5))
  return `预计耗时 ${lo}~${hi} 分钟`
}

export default function AudioToText() {
  const [file, setFile] = useState(null)
  const [jobId, setJobId] = useState(null)
  const [error, setError] = useState('')
  const [terms, setTerms] = useState([])
  const [showTerms, setShowTerms] = useState(false)
  const [termInput, setTermInput] = useState('')
  const [text, setText] = useState('')
  const [outputDir, setOutputDir] = useState('')
  const [edited, setEdited] = useState(false)
  const [saveState, setSaveState] = useState('')
  const { jobs } = useJobs()
  const env = useEnv()
  const job = jobId ? jobs[jobId] : null

  useEffect(() => {
    api.getTerms().then((r) => setTerms(r.terms || [])).catch(() => {})
    api.getSettings().then((s) => setOutputDir(s.outputDir || '')).catch(() => {})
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

  useEffect(() => {
    if (job?.status === 'done' && job.result?.text !== undefined) {
      setText(job.result.text || '')
    }
  }, [job?.status, job?.result?.text])

  const handleSelect = async (picked) => {
    setError('')
    setFile(null)
    setJobId(null)
    setText('')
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
    setText('')
    try {
      const res = await api.startTranscribe({ path: file.path })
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
    setText('')
    setError('')
  }

  const addTerm = async () => {
    const correct = termInput.trim()
    if (!correct) return
    const next = [...terms, { correct, aliases: [] }]
    setTerms(next)
    setTermInput('')
    await api.saveTerms(next).catch(() => {})
  }

  const removeTerm = async (idx) => {
    const next = terms.filter((_, i) => i !== idx)
    setTerms(next)
    await api.saveTerms(next).catch(() => {})
  }

  const busy = job && ['queued', 'validating', 'running'].includes(job.status)
  const done = job?.status === 'done'
  const failed = job?.status === 'error'
  const cancelled = job?.status === 'cancelled'

  const issues = useMemo(() => job?.result?.issues || [], [job?.result?.issues])

  /** 文本 + 疑似错词高亮；点击高亮块即替换 */
  const rendered = useMemo(() => {
    if (!text) return null
    const nodes = []
    let cursor = 0
    issues.forEach((issue, i) => {
      if (issue.start < cursor) return
      nodes.push(text.slice(cursor, issue.start))
      nodes.push(
        <mark
          key={`${issue.start}-${i}`}
          title={`点击替换为「${issue.suggestion}」`}
          onClick={() => {
            const next = text.slice(0, issue.start) + issue.suggestion + text.slice(issue.end)
            setText(next)
            setEdited(true)
          }}
        >
          {text.slice(issue.start, issue.end)}
        </mark>
      )
      cursor = issue.end
    })
    nodes.push(text.slice(cursor))
    return nodes
  }, [text, issues])

  return (
    <AppShell
      title="音视频文案提取"
      subtitle="识别成纯文本 txt：本机模式落在源文件同目录，服务器模式完成后下载"
      right={
        <button type="button" className={styles.btnGhost} onClick={() => setShowTerms((v) => !v)}>
          术语表（{terms.length}）
        </button>
      }
    >
      {showTerms && (
        <div className={styles.termsBox}>
          <div className={styles.note}>
            识别完成后按术语表做拼音近似匹配，把疑似写错的词高亮出来，由你点一下替换。
          </div>
          <div className={styles.termRow}>
            <input
              className={styles.termInput}
              placeholder="例如：张伟"
              value={termInput}
              onChange={(e) => setTermInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTerm()}
            />
            <button type="button" className={styles.btnGhost} onClick={addTerm}>
              添加
            </button>
          </div>
          {terms.map((t, i) => (
            <div className={styles.termRow} key={`${t.correct}-${i}`}>
              <span className={styles.note}>{t.correct}</span>
              <button type="button" className={styles.iconBtn} onClick={() => removeTerm(i)}>
                移除
              </button>
            </div>
          ))}
        </div>
      )}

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
              {formatDuration(file.info.duration)} · {estimateMinutes(file.info.duration)}
            </span>
          </div>
          <div className={styles.filePath}>{file.path}</div>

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
            <>
              <div className={styles.resultCard}>
                <div className={styles.resultTitle}>
                  {job.result.noSpeech ? '没有检测到说话内容，没有生成文件' : '提取完成'}
                </div>
                {job.result.outputPath && <div className={styles.resultPath}>{job.result.outputPath}</div>}
                <div className={styles.actions}>
                  {job.result.outputPath &&
                    (env.picker ? (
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
                        下载 txt
                      </a>
                    ))}
                  <button type="button" className={styles.btnGhost} onClick={handleStart}>
                    再提取一个
                  </button>
                  <button type="button" className={styles.btnGhost} onClick={handleReset}>
                    换一个文件
                  </button>
                </div>
              </div>
              {text && (
                <div className={styles.preview}>
                  {rendered}
                </div>
              )}
              {edited && job.result?.outputPath && (
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={async () => {
                      setSaveState('保存中…')
                      try {
                        await api.saveText(job.id, text)
                        setSaveState('已保存到文件')
                        setEdited(false)
                      } catch (err) {
                        setSaveState(err.message)
                      }
                    }}
                  >
                    保存修改到文件
                  </button>
                  {saveState && <span className={styles.note}>{saveState}</span>}
                </div>
              )}
            </>
          )}

          {failed && (
            <div className={styles.errorCard}>
              <div className={styles.errorTitle}>{job.error?.message || '提取失败'}</div>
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
              <div className={styles.errorTitle}>已取消，没有留下半截文件</div>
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
                开始提取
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
