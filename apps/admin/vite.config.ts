import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import config from './public/config.json' with { type: 'json' }

// Bản cho máy cá nhân. Trên máy chủ, nginx trả config.json khác (infra/web/nginx.conf.template).
const issuer: string = config.issuer

// nginx gửi cùng header này ở máy chủ; test trình duyệt chạy với nó.
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${new URL(issuer).origin}`,
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')
const proxy = { '/api': process.env.API_URL ?? 'http://localhost:8080' }

export default defineConfig({
  build: {
    assetsInlineLimit: 0, // CSP cấm font và ảnh nhúng dạng data:
  },
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: true, proxy },
  preview: {
    port: 5173,
    strictPort: true,
    proxy,
    headers: { 'Content-Security-Policy': csp },
  },
  test: {
    environment: 'jsdom',
    setupFiles: 'src/test-setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
