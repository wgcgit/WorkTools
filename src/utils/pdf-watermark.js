import { PDFDocument, rgb, degrees } from 'pdf-lib'

const COLOR_MAP = {
  black: rgb(0, 0, 0),
  white: rgb(1, 1, 1),
  green: rgb(0, 1, 0),
  red: rgb(1, 0, 0),
  yellow: rgb(1, 1, 0),
  blue: rgb(0, 0, 1),
  purple: rgb(0.5, 0, 0.5)
}

/**
 * Add watermark to PDF
 * @param {Uint8Array} pdfBytes - Original PDF bytes
 * @param {Object} config - Watermark configuration
 * @returns {Promise<Uint8Array>} PDF bytes with watermark
 */
export async function addWatermark(pdfBytes, config) {
  const {
    text,
    fontSize = 100,
    color = 'black',
    opacity = 100,
    rotation = -45,
    layout = 'multiple',
    spacingX = 200,
    spacingY = 200,
    startPage = 1,
    endPage = null
  } = config

  if (!text || text.trim().length === 0) {
    // No text, return original
    return pdfBytes
  }

  const pdfDoc = await PDFDocument.load(pdfBytes)
  const pages = pdfDoc.getPages()
  const totalPages = pages.length
  const end = endPage || totalPages

  const pdfColor = COLOR_MAP[color] || COLOR_MAP.black
  const alpha = opacity / 100

  for (let i = startPage - 1; i < Math.min(end, totalPages); i++) {
    const page = pages[i]
    const { width, height } = page.getSize()

    if (layout === 'single') {
      drawSingleWatermark(page, text, fontSize, pdfColor, alpha, rotation, width, height)
    } else {
      drawMultipleWatermarks(page, text, fontSize, pdfColor, alpha, rotation, spacingX, spacingY, width, height)
    }
  }

  return pdfDoc.save()
}

/**
 * Draw single watermark in center of page
 */
function drawSingleWatermark(page, text, fontSize, color, alpha, rotation, pageWidth, pageHeight) {
  page.drawText(text, {
    x: pageWidth / 2,
    y: pageHeight / 2,
    size: fontSize,
    color: color,
    opacity: alpha,
    rotate: degrees(rotation)
  })
}

/**
 * Draw multiple watermarks in a tiled pattern
 * Fixed algorithm: grid-based approach starting from top-left
 */
function drawMultipleWatermarks(page, text, fontSize, color, alpha, rotation, spacingX, spacingY, pageWidth, pageHeight) {
  const angleRad = rotation * Math.PI / 180
  const cos = Math.cos(angleRad)
  const sin = Math.sin(angleRad)

  // Fixed horizontal spacing: 2 Chinese characters wide (~1.2 * fontSize)
  // This ensures adjacent watermarks don't overlap regardless of text length
  const fixedSpacingX = Math.max(spacingX, fontSize * 1.2)
  const fixedSpacingY = Math.max(spacingY, fontSize * 2.5)

  // Calculate rotated bounding box for coverage calculation
  const textWidth = fontSize * text.length * 0.6
  const textHeight = fontSize
  const rotatedWidth = Math.abs(textWidth * cos) + Math.abs(textHeight * sin)
  const rotatedHeight = Math.abs(textWidth * sin) + Math.abs(textHeight * cos)

  // Use fixed spacing for horizontal, rotation-adjusted for vertical coverage
  const effectiveSpacingX = fixedSpacingX
  const effectiveSpacingY = fixedSpacingY

  // Calculate how many watermarks we need
  // Add buffer to ensure full coverage including rotation
  const bufferX = rotatedWidth
  const bufferY = rotatedHeight

  const numCols = Math.ceil((pageWidth + bufferX * 2) / effectiveSpacingX)
  const numRows = Math.ceil((pageHeight + bufferY * 2) / effectiveSpacingY)

  // Start from a position that ensures coverage even with rotation
  const startX = -bufferX
  const startY = pageHeight + bufferY

  for (let row = 0; row < numRows; row++) {
    for (let col = 0; col < numCols; col++) {
      // Calculate grid position
      const gridX = startX + col * effectiveSpacingX
      const gridY = startY - row * effectiveSpacingY

      // Apply rotation around the watermark center
      // Rotate the grid point back to get the actual draw position
      const centerX = pageWidth / 2
      const centerY = pageHeight / 2

      // Translate to origin, rotate, translate back
      const dx = gridX - centerX
      const dy = gridY - centerY

      const rotatedX = dx * cos - dy * sin + centerX
      const rotatedY = dx * sin + dy * cos + centerY

      // Check if this position is within the page bounds (with small margin)
      const margin = -20
      if (rotatedX < margin || rotatedX > pageWidth + margin ||
          rotatedY < margin || rotatedY > pageHeight + margin) {
        continue
      }

      page.drawText(text, {
        x: rotatedX,
        y: rotatedY,
        size: fontSize,
        color: color,
        opacity: alpha,
        rotate: degrees(rotation)
      })
    }
  }
}

/**
 * Read file as ArrayBuffer
 */
export function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Download blob as file
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
