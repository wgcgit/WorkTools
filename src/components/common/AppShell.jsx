import { useNavigate } from 'react-router-dom'
import styles from './shell.module.css'

export default function AppShell({ title, subtitle, children, right = null }) {
  const navigate = useNavigate()
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => navigate('/')}>
          <span aria-hidden="true">←</span> 返回首页
        </button>
        <div className={styles.headings}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {right && <div className={styles.right}>{right}</div>}
      </header>
      <main className={styles.body}>{children}</main>
    </div>
  )
}
