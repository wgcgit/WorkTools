import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './components/Home/Home'
import PDFWatermark from './components/PDFWatermark/PDFWatermark'
import VideoToAudio from './apps/VideoToAudio/VideoToAudio'
import AudioToText from './apps/AudioToText/AudioToText'
import VideoCompress from './apps/VideoCompress/VideoCompress'
import VideoCompressResult from './apps/VideoCompress/Result'
import { JobProvider } from './lib/jobStore'

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <JobProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/pdf-watermark" element={<PDFWatermark />} />
          <Route path="/video-to-audio" element={<VideoToAudio />} />
          <Route path="/audio-to-text" element={<AudioToText />} />
          <Route path="/video-compress" element={<VideoCompress />} />
          <Route path="/video-compress/result/:jobId" element={<VideoCompressResult />} />
        </Routes>
      </JobProvider>
    </BrowserRouter>
  )
}

export default App
