/**
 * pm2 进程配置（Linux 服务器部署用）。
 * 用法：cd /opt/worktools/backend && pm2 start ecosystem.config.cjs && pm2 save
 */
module.exports = {
  apps: [
    {
      name: 'worktools',
      script: 'server/index.js',
      cwd: '/opt/worktools/backend',
      instances: 1,
      autorestart: true,
      // 服务器只有 1.8 GB 内存，超过 700 MB 就重启，避免被 OOM killer 干掉
      max_memory_restart: '700M',
      env: {
        NODE_ENV: 'production',
        PORT: '8787',
        FFMPEG_PATH: '/opt/worktools/bin/ffmpeg',
        WORKTOOLS_HOME: '/opt/worktools/home',
        WORKTOOLS_MODELS_DIR: '/opt/worktools/models',
        WORKTOOLS_ENGINE: 'sherpa'
      }
    }
  ]
}
