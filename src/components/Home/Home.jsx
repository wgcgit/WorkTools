import { useNavigate } from 'react-router-dom'
import { TOOLS } from '../../config/tools'
import { useActiveJob } from '../../lib/jobStore'
import styles from './Home.module.css'

// Arrow icon
function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h10M9 4l4 4-4 4"/>
    </svg>
  )
}

const APP_LABELS = {
  'video-to-audio': '视频转音频',
  'audio-to-text': '音视频文案提取',
  'video-compress': '视频压缩'
}

export default function Home() {
  const navigate = useNavigate()
  const activeJob = useActiveJob()

  const handleToolClick = (tool) => {
    navigate(tool.path)
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>办公常用工具</h1>
        <p className={styles.subtitle}>简洁高效的在线工具，提升您的工作效率</p>
      </header>
      <div className={styles.grid}>
        {TOOLS.map((tool, index) => {
          const isRunning = activeJob?.app === tool.id
          return (
            <article
              key={tool.id}
              className={styles.card}
              style={{ '--delay': `${80 + index * 70}ms` }}
              onClick={() => handleToolClick(tool)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleToolClick(tool)}
            >
              {isRunning && (
                <span className={styles.badge}>
                  {activeJob.stage || '处理中'}
                  {activeJob.status === 'queued' ? ' · 排队中' : ''}
                </span>
              )}
              <span className={styles.cardIndex}>{String(index + 1).padStart(2, '0')}</span>
              <div
                className={styles.cardIcon}
                dangerouslySetInnerHTML={{ __html: tool.icon }}
              />
              <div className={styles.cardContent}>
                <h2 className={styles.cardName}>{tool.name}</h2>
                <p className={styles.cardDesc}>{tool.description}</p>
                {tool.formats && <p className={styles.cardFormats}>{tool.formats}</p>}
              </div>
              <div className={styles.cardArrow}>
                <span>{isRunning ? '查看进度' : '开始使用'}</span>
                <ArrowIcon />
              </div>
            </article>
          )
        })}
      </div>
      {activeJob && (
        <p className={styles.queueHint}>
          当前正在跑：{APP_LABELS[activeJob.app] || activeJob.app}（同一时间只跑一个任务）
        </p>
      )}
    </div>
  )
}
