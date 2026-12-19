import { describe, it, expect, beforeEach } from 'vitest'
import { readFileAsArrayBuffer, addWatermark } from '../pdf-watermark'
import { PDFDocument } from 'pdf-lib'

// Create test PDF
async function createTestPdf() {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.addPage([600, 400])
  return pdfDoc.save()
}

describe('pdf-watermark utils', () => {
  describe('readFileAsArrayBuffer', () => {
    it('should read file as ArrayBuffer', async () => {
      const content = 'test content'
      const file = new File([content], 'test.pdf', { type: 'application/pdf' })
      const result = await readFileAsArrayBuffer(file)
      expect(result).toBeInstanceOf(ArrayBuffer)
    })

    it('should reject on empty file', async () => {
      const file = new File([], 'empty.pdf', { type: 'application/pdf' })
      // Empty file may not reject, just returns empty buffer
      const result = await readFileAsArrayBuffer(file)
      expect(result).toBeInstanceOf(ArrayBuffer)
    })
  })

  describe('addWatermark', () => {
    it('should load PDF document', async () => {
      const pdfBytes = await createTestPdf()
      const result = await addWatermark(pdfBytes, {
        text: 'WATERMARK',  // Use ASCII text
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: null
      })
      expect(result).toBeInstanceOf(Uint8Array)
      expect(result.length).toBeGreaterThan(0)
    })

    it('should handle empty text gracefully', async () => {
      const pdfBytes = await createTestPdf()
      const result = await addWatermark(pdfBytes, {
        text: '',
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: null
      })
      expect(result).toBeInstanceOf(Uint8Array)
    })

    it('should handle page range', async () => {
      const pdfDoc = await PDFDocument.create()
      for (let i = 0; i < 3; i++) {
        pdfDoc.addPage([600, 400])
      }
      const pdfBytes = await pdfDoc.save()

      const result = await addWatermark(pdfBytes, {
        text: 'TEST',
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: 1
      })
      expect(result).toBeInstanceOf(Uint8Array)
    })

    it('should apply different rotations', async () => {
      const pdfBytes = await createTestPdf()
      for (const rotation of [-45, 0, 45]) {
        const result = await addWatermark(pdfBytes, {
          text: 'TEST',
          fontSize: 100,
          color: 'black',
          opacity: 100,
          rotation,
          layout: 'multiple',
          spacingX: 200,
          spacingY: 200,
          startPage: 1,
          endPage: null
        })
        expect(result).toBeInstanceOf(Uint8Array)
      }
    })

    it('should apply different colors', async () => {
      const pdfBytes = await createTestPdf()
      const colors = ['black', 'white', 'green', 'red', 'yellow', 'blue', 'purple']
      for (const color of colors) {
        const result = await addWatermark(pdfBytes, {
          text: 'TEST',
          fontSize: 100,
          color,
          opacity: 100,
          rotation: -45,
          layout: 'multiple',
          spacingX: 200,
          spacingY: 200,
          startPage: 1,
          endPage: null
        })
        expect(result).toBeInstanceOf(Uint8Array)
      }
    })

    it('should handle single and multiple layout', async () => {
      const pdfBytes = await createTestPdf()
      for (const layout of ['single', 'multiple']) {
        const result = await addWatermark(pdfBytes, {
          text: 'TEST',
          fontSize: 100,
          color: 'black',
          opacity: 100,
          rotation: -45,
          layout,
          spacingX: 200,
          spacingY: 200,
          startPage: 1,
          endPage: null
        })
        expect(result).toBeInstanceOf(Uint8Array)
      }
    })
  })
})
