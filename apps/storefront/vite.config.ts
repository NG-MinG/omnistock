import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// nginx gửi cùng header này ở máy chủ (infra/web/nginx.conf.template); test trình duyệt chạy với nó.
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')
const api = process.env.API_URL ?? 'http://localhost:8080'
const proxy = {
  '/api/v1/public': api,
  // Thẻ xem trước khi dán đường dẫn lên Facebook, Zalo (docs/specs/CHN-9).
  '^/s/[\\w-]+(\\?|$)': {
    target: api,
    rewrite: (path: string) => path.replace('/s/', '/api/v1/public/share/'),
  },
}

export default defineConfig({
  build: {
    assetsInlineLimit: 0, // CSP cấm font và ảnh nhúng dạng data:
  },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5174, strictPort: true, proxy },
  preview: {
    port: 5174,
    strictPort: true,
    proxy,
    headers: { 'Content-Security-Policy': csp },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
})
