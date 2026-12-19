// 部署在子路径时（如 /tools/），接口要跟着走
const BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: options.body instanceof Blob ? options.headers : { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { error: text }
  }
  if (!res.ok) {
    const err = new Error(data?.error || `请求失败 (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  /** 运行环境信息（有没有原生对话框等） */
  envInfo: () => req('/fs/info'),

  /** 产物下载地址（服务器部署时用来把文件取回本地） */
  downloadUrl: (path) => `${BASE}/files/download?path=${encodeURIComponent(path)}`,

  /** 弹原生对话框选文件 */
  pickFiles: (payload = {}) => req('/fs/pick-files', { method: 'POST', body: JSON.stringify(payload) }),

  /** 弹原生对话框选目录 */
  pickDir: (payload = {}) => req('/fs/pick-dir', { method: 'POST', body: JSON.stringify(payload) }),

  /** 探测媒体信息 */
  probe: (path) => req('/media/probe', { method: 'POST', body: JSON.stringify({ path }) }),

  /** 找回拖拽上传的文件原本在哪（浏览器不给真实路径，只能反查） */
  findOrigin: (payload) => req('/media/find-origin', { method: 'POST', body: JSON.stringify(payload) }),

  /** 视频转音频 */
  startConvert: (payload) => req('/jobs/convert', { method: 'POST', body: JSON.stringify(payload) }),

  /** 视频压缩 */
  startCompress: (payload) => req('/jobs/compress', { method: 'POST', body: JSON.stringify(payload) }),

  /** 缩略图地址（子路径部署时也要跟着走） */
  getThumbUrl: (jobId) => `${BASE}/thumbs/${encodeURIComponent(jobId)}`,

  /** 任务列表（SSE 不回放快照，刷新页面后要单独拉一次） */
  getJobs: () => req('/jobs'),

  /** 音视频文案提取 */
  startTranscribe: (payload) => req('/jobs/transcribe', { method: 'POST', body: JSON.stringify(payload) }),

  getJob: (id) => req(`/jobs/${id}`),

  cancelJob: (id) => req(`/jobs/${id}/cancel`, { method: 'POST', body: JSON.stringify({}) }),

  /** 写回校对后的文稿 */
  saveText: (id, text) => req(`/jobs/${id}/text`, { method: 'POST', body: JSON.stringify({ text }) }),

  /** 在资源管理器中定位 */
  reveal: (path) => req('/fs/reveal', { method: 'POST', body: JSON.stringify({ path }) }),

  /** 打开目录 */
  openFolder: (path) => req('/fs/open', { method: 'POST', body: JSON.stringify({ path }) }),

  getSettings: () => req('/settings'),

  saveSettings: (patch) => req('/settings', { method: 'PUT', body: JSON.stringify(patch) }),

  getTerms: () => req('/terms'),

  saveTerms: (terms) => req('/terms', { method: 'PUT', body: JSON.stringify({ terms }) }),

  /** 拖拽进来的文件：字节上传到本机临时工作区 */
  uploadFile: (file, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${BASE}/upload`)
      xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name))
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total)
      }
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText)
          if (xhr.status >= 200 && xhr.status < 300) resolve(data)
          else reject(new Error(data?.error || '上传失败'))
        } catch (err) {
          reject(new Error('上传失败'))
        }
      }
      xhr.onerror = () => reject(new Error('上传失败，请重试'))
      xhr.send(file)
    })
}

/** 订阅任务事件流 */
export function subscribeJobs(onJob) {
  const es = new EventSource(`${BASE}/jobs/stream`)
  es.onmessage = (e) => {
    try {
      onJob(JSON.parse(e.data))
    } catch {
      /* 忽略坏包 */
    }
  }
  return () => es.close()
}
