import PDFPreview from './PDFPreview'
import styles from './styles/Config.module.css'

const COLORS = [
  { value: 'black', label: '黑' },
  { value: 'white', label: '白' },
  { value: 'green', label: '绿' },
  { value: 'red', label: '红' },
  { value: 'yellow', label: '黄' },
  { value: 'blue', label: '蓝' },
  { value: 'purple', label: '紫' }
]

const ROTATIONS = [
  { value: -45, label: '-45°' },
  { value: 0, label: '0°' },
  { value: 45, label: '45°' }
]

const LAYOUTS = [
  { value: 'multiple', label: '多排' },
  { value: 'single', label: '单排' }
]

// Back arrow icon
function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 12L6 8l4-4"/>
    </svg>
  )
}

export default function Config({ pdfBytes, config, onChange, onConfirm, onBack }) {
  const handleBack = () => {
    if (onBack) onBack()
  }

  const updateConfig = (key, value) => {
    onChange({ ...config, [key]: value })
  }

  const canConfirm = config.text && config.text.trim().length > 0

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button className={styles.backBtn} onClick={handleBack}>
          <ArrowLeftIcon />
          <span>重新选择文件</span>
        </button>
        <h1 className={styles.title}>配置水印</h1>
      </header>

      <div className={styles.content}>
        <div className={styles.preview}>
          <div className={styles.previewLabel}>预览</div>
          <PDFPreview pdfBytes={pdfBytes} watermarkConfig={config} />
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>水印设置</h2>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              水印文字
              <span className={styles.labelHint}>（必填）</span>
            </label>
            <input
              type="text"
              className={styles.input}
              value={config.text || ''}
              onChange={e => updateConfig('text', e.target.value.slice(0, 20))}
              placeholder="请输入水印文字"
              maxLength={20}
            />
            <div className={styles.inputMeta}>
              <span>最多 20 个字符</span>
              <span>{(config.text || '').length}/20</span>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>字号大小</label>
            <select
              className={styles.select}
              value={config.fontSize || 100}
              onChange={e => updateConfig('fontSize', Number(e.target.value))}
            >
              {[10, 20, 30, 50, 75, 100, 150, 200, 300, 500].map(size => (
                <option key={size} value={size}>{size}号</option>
              ))}
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>字体颜色</label>
            <select
              className={styles.select}
              value={config.color || 'black'}
              onChange={e => updateConfig('color', e.target.value)}
            >
              {COLORS.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>透明度</label>
            <div className={styles.rangeContainer}>
              <input
                type="range"
                className={styles.range}
                min="0"
                max="100"
                value={config.opacity ?? 100}
                onChange={e => updateConfig('opacity', Number(e.target.value))}
              />
              <span className={styles.rangeValue}>{config.opacity ?? 100}%</span>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>旋转角度</label>
            <div className={styles.radioGroup}>
              {ROTATIONS.map(r => (
                <label key={r.value} className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="rotation"
                    value={r.value}
                    checked={config.rotation === r.value}
                    onChange={() => updateConfig('rotation', r.value)}
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>排列方式</label>
            <div className={styles.radioGroup}>
              {LAYOUTS.map(l => (
                <label key={l.value} className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="layout"
                    value={l.value}
                    checked={config.layout === l.value}
                    onChange={() => updateConfig('layout', l.value)}
                  />
                  <span>{l.label}</span>
                </label>
              ))}
            </div>
          </div>

          {config.layout === 'multiple' && (
            <div className={styles.formGroup}>
              <label className={styles.label}>平铺间距</label>
              <div className={styles.row}>
                <input
                  type="number"
                  className={styles.input}
                  value={config.spacingX || 200}
                  onChange={e => updateConfig('spacingX', Number(e.target.value))}
                  placeholder="横向"
                  min="50"
                  max="1000"
                />
                <input
                  type="number"
                  className={styles.input}
                  value={config.spacingY || 200}
                  onChange={e => updateConfig('spacingY', Number(e.target.value))}
                  placeholder="纵向"
                  min="50"
                  max="1000"
                />
              </div>
            </div>
          )}

          <div className={styles.formGroup}>
            <label className={styles.label}>页面范围</label>
            <div className={styles.row}>
              <input
                type="number"
                className={styles.input}
                value={config.startPage || 1}
                onChange={e => updateConfig('startPage', Math.max(1, Number(e.target.value)))}
                placeholder="起始页"
                min="1"
              />
              <input
                type="number"
                className={styles.input}
                value={config.endPage || ''}
                onChange={e => {
                  const val = e.target.value
                  updateConfig('endPage', val === '' ? null : Math.max(1, Number(val)))
                }}
                placeholder="结束页（留空全部）"
                min="1"
              />
            </div>
          </div>

          <button
            className={styles.confirmBtn}
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            确认添加水印
          </button>
        </div>
      </div>
    </div>
  )
}
