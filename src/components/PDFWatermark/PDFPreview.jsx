import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'

// Use unpkg CDN - more reliable for pdfjs worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`

export default function PDFPreview({ pdfBytes, watermarkConfig }) {
  const canvasRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!pdfBytes) return

    let cancelled = false

    const renderPage = async () => {
      try {
        setLoading(true)
        setError(null)

        // Clone bytes to avoid ArrayBuffer detachment when worker transfers data
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes) })
        const pdf = await loadingTask.promise

        if (cancelled) return

        const page = await pdf.getPage(1)
        const canvas = canvasRef.current
        if (!canvas) return

        const ctx = canvas.getContext('2d')
        const viewport = page.getViewport({ scale: 1.5 })

        canvas.width = viewport.width
        canvas.height = viewport.height

        await page.render({
          canvasContext: ctx,
          viewport
        }).promise

        // Draw watermark preview
        if (watermarkConfig.text) {
          drawWatermarkPreview(ctx, viewport.width, viewport.height, watermarkConfig)
        }

        setLoading(false)
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
          setLoading(false)
        }
      }
    }

    renderPage()

    return () => {
      cancelled = true
    }
  }, [pdfBytes, watermarkConfig])

  return (
    <div style={{
      background: '#fff',
      borderRadius: '12px',
      padding: '16px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
    }}>
      {loading && <div style={{ textAlign: 'center', padding: '40px' }}>加载中...</div>}
      {error && <div style={{ textAlign: 'center', padding: '40px', color: '#EF4444' }}>{error}</div>}
      <canvas
        ref={canvasRef}
        style={{
          display: loading || error ? 'none' : 'block',
          maxWidth: '100%',
          height: 'auto'
        }}
      />
    </div>
  )
}

function drawWatermarkPreview(ctx, width, height, config) {
  const {
    text,
    fontSize = 50,
    color = 'black',
    opacity = 100,
    rotation = -45,
    layout = 'multiple',
    spacingX = 100,
    spacingY = 100
  } = config

  ctx.save()

  const colorMap = {
    black: 'rgba(0,0,0,',
    white: 'rgba(255,255,255,',
    green: 'rgba(0,255,0,',
    red: 'rgba(255,0,0,',
    yellow: 'rgba(255,255,0,',
    blue: 'rgba(0,0,255,',
    purple: 'rgba(128,0,128,'
  }

  ctx.fillStyle = (colorMap[color] || colorMap.black) + (opacity / 100) + ')'
  ctx.font = `${fontSize}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const angleRad = rotation * Math.PI / 180
  ctx.translate(width / 2, height / 2)
  ctx.rotate(angleRad)
  ctx.translate(-width / 2, -height / 2)

  if (layout === 'single') {
    ctx.fillText(text, width / 2, height / 2)
  } else {
    // Fixed horizontal spacing: 2 Chinese characters wide (~1.2 * fontSize)
    // Ensures adjacent watermarks don't overlap regardless of text length
    const stepX = spacingX || Math.max(fontSize * 1.2, 60)
    const stepY = spacingY || fontSize * 2.5

    for (let y = -height; y < height * 2; y += stepY) {
      for (let x = -width; x < width * 2; x += stepX) {
        ctx.fillText(text, x, y)
      }
    }
  }

  ctx.restore()
}
