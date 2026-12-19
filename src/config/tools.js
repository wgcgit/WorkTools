export const TOOLS = [
  {
    id: 'pdf-watermark',
    name: 'PDF 加水印',
    description: '为 PDF 文档添加文字水印',
    formats: 'PDF',
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
    path: '/pdf-watermark'
  },
  {
    id: 'video-to-audio',
    name: '视频转音频',
    description: '本地转码成 mp3，文件不出本机',
    formats: 'mp4 / mov / mkv / avi / mp3 / wav / m4a / flac',
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    path: '/video-to-audio'
  },
  {
    id: 'audio-to-text',
    name: '音视频文案提取',
    description: '本地识别语音，输出一份纯文本文稿',
    formats: 'mp4 / mov / mkv / mp3 / wav / m4a / flac',
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h8M8 17h5"/></svg>`,
    path: '/audio-to-text'
  },
  {
    id: 'video-compress',
    name: '视频压缩',
    description: '降分辨率与码率，体积立减',
    formats: 'mp4 / mov / mkv / avi / webm / m4v',
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 9l6 3-6 3V9z"/></svg>`,
    path: '/video-compress'
  }
]
