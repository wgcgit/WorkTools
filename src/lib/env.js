import { useEffect, useState } from 'react'
import { api } from './api'

/**
 * 运行环境信息：
 *   picker=true  → 本机部署，有原生文件对话框（Windows）
 *   picker=false → 服务器部署，只能走浏览器上传 + 下载产物
 */
export function useEnv() {
  const [env, setEnv] = useState({ picker: true, platform: 'win32', ready: false })

  useEffect(() => {
    let alive = true
    api
      .envInfo()
      .then((info) => {
        if (!alive) return
        setEnv({ picker: !!info?.picker, platform: info?.platform || '', ready: true })
      })
      .catch(() => alive && setEnv({ picker: false, platform: '', ready: true }))
    return () => {
      alive = false
    }
  }, [])

  return env
}
