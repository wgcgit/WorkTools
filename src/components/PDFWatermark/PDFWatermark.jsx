import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Upload from './Upload'
import Config from './Config'
import Result from './Result'
import { addWatermark, downloadBlob } from '../../utils/pdf-watermark'

const DEFAULT_CONFIG = {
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
}

export default function PDFWatermark() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [pdfBytes, setPdfBytes] = useState(null)
  const [fileName, setFileName] = useState('')
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [resultBytes, setResultBytes] = useState(null)
  const [processing, setProcessing] = useState(false)

  const handleFileSelect = (bytes, name) => {
    setPdfBytes(bytes)
    setFileName(name.replace('.pdf', '') + '_watermarked.pdf')
    setStep(2)
  }

  const handleConfigChange = (newConfig) => {
    setConfig(newConfig)
  }

  const handleConfirm = async () => {
    setProcessing(true)
    try {
      const result = await addWatermark(pdfBytes, config)
      setResultBytes(result)
      setStep(3)
    } catch (err) {
      alert('水印添加失败：' + err.message)
    } finally {
      setProcessing(false)
    }
  }

  const handleDownload = () => {
    const blob = new Blob([resultBytes], { type: 'application/pdf' })
    downloadBlob(blob, fileName)
  }

  const handleBack = () => {
    navigate('/')
  }

  const handleBackToUpload = () => {
    setStep(1)
    setPdfBytes(null)
    setFileName('')
    setConfig(DEFAULT_CONFIG)
    setResultBytes(null)
  }

  if (processing) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 20px' }}>
        <div style={{ fontSize: '18px', color: '#6B7280' }}>正在处理中...</div>
      </div>
    )
  }

  return (
    <>
      {step === 1 && (
        <Upload onFileSelect={handleFileSelect} />
      )}
      {step === 2 && (
        <Config
          pdfBytes={pdfBytes}
          config={config}
          onChange={handleConfigChange}
          onConfirm={handleConfirm}
          onBack={handleBackToUpload}
        />
      )}
      {step === 3 && (
        <Result
          resultBytes={resultBytes}
          fileName={fileName}
          onBack={handleBack}
          onDownload={handleDownload}
        />
      )}
    </>
  )
}
