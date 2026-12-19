import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 部署到服务器的子路径时用 BASE_PATH 覆盖，例如 BASE_PATH=/tools/ npm run build
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: true
  }
})
