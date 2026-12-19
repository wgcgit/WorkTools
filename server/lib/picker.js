import { spawn } from 'node:child_process'
import os from 'node:os'

/**
 * 调用 Windows 原生文件/目录对话框，拿到真实路径。
 * 浏览器给不出真实路径，所以由本机服务代劳。
 */

const MEDIA_FILTER = '媒体文件|*.mp4;*.mov;*.mkv;*.avi;*.mp3;*.wav;*.m4a;*.flac;*.aac;*.ogg;*.wma|所有文件|*.*'
const VIDEO_FILTER = '视频文件|*.mp4;*.mov;*.mkv;*.avi;*.webm;*.m4v|所有文件|*.*'
const AUDIO_FILTER = '音频文件|*.mp3;*.wav;*.m4a;*.flac;*.aac;*.ogg;*.wma|所有文件|*.*'

/**
 * 命名 filter → PowerShell 过滤串。
 * 前端只传名字（'video' / 'audio' / 'media'），不碰平台细节。
 */
const FILTERS = { media: MEDIA_FILTER, video: VIDEO_FILTER, audio: AUDIO_FILTER }

function runPowerShell(script) {
  return new Promise((resolve) => {
    const ps = spawn(
      'powershell.exe',
      ['-NoProfile', '-STA', '-WindowStyle', 'Hidden', '-Command', '-'],
      { windowsHide: true }
    )
    let out = ''
    let err = ''
    ps.stdout.setEncoding('utf8')
    ps.stderr.setEncoding('utf8')
    ps.stdout.on('data', (d) => { out += d })
    ps.stderr.on('data', (d) => { err += d })
    ps.on('error', () => resolve({ out: '', err: '无法启动 PowerShell' }))
    ps.on('close', (code) => resolve({ out: out.trim(), err: err.trim(), code }))
    ps.stdin.write(script)
    ps.stdin.end()
  })
}

/** 弹出文件选择框，返回选中的路径数组（取消返回空数组） */
export async function pickFiles({ filter = 'media', multiple = true } = {}) {
  const filterString = FILTERS[filter] || MEDIA_FILTER
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$d = New-Object System.Windows.Forms.OpenFileDialog
$d.Filter = '${filterString}'
$d.Multiselect = ${multiple ? '$true' : '$false'}
$d.Title = '选择要处理的媒体文件'
if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::Out.Write(($d.FileNames -join [char]10))
}
`
  const { out } = await runPowerShell(script)
  if (!out) return []
  return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
}

/** 弹出目录选择框，返回目录路径（取消返回 null） */
export async function pickDirectory({ title = '选择输出目录' } = {}) {
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$d = New-Object System.Windows.Forms.FolderBrowserDialog
$d.Description = '${title}'
$d.ShowNewFolderButton = $true
if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::Out.Write($d.SelectedPath)
}
`
  const { out } = await runPowerShell(script)
  return out || null
}

/** 在资源管理器中定位文件 */
export async function revealInExplorer(targetPath) {
  return new Promise((resolve) => {
    const ps = spawn('explorer.exe', [`/select,${targetPath}`], { windowsHide: true })
    ps.on('error', () => resolve(false))
    ps.on('close', () => resolve(true))
  })
}

/** 打开目录 */
export async function openFolder(dirPath) {
  return new Promise((resolve) => {
    const ps = spawn('explorer.exe', [dirPath], { windowsHide: true })
    ps.on('error', () => resolve(false))
    ps.on('close', () => resolve(true))
  })
}

export const homeDir = os.homedir()
