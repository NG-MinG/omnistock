import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

/**
 * Gói trang khách theo Build Output API của Vercel: node vercel-output.ts, sau `pnpm build`.
 * Cùng header và cách định tuyến với cổng 8081 ở infra/web/nginx.conf.template; đổi bên này thì đổi
 * cả bên kia.
 */
const value = process.env.API_ORIGIN?.trim()
const api = value && URL.canParse(value) ? new URL(value) : undefined
if (api?.protocol !== 'https:' || api.origin !== value) {
  throw new Error(
    'API_ORIGIN phải là địa chỉ https, không có đường dẫn, ví dụ https://api.example.vn',
  )
}

const out = '.vercel/output'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync('dist', `${out}/static`, { recursive: true })

const headers = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

const routes = [
  { src: '/.*', headers, continue: true },
  { src: '/(?!assets/).*', headers: { 'Cache-Control': 'no-cache' }, continue: true },
  {
    src: '/assets/.*',
    headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    continue: true,
  },
  // Trang khách chỉ được tới đường công khai của API; `..` sẽ thoát ra khỏi đó.
  { src: '/api/v1/public/((?!.*\\.\\.).*)', dest: `${api.origin}/api/v1/public/$1` },
  // Thẻ xem trước khi dán đường dẫn lên Facebook, Zalo (docs/specs/CHN-9).
  { src: '/s/([\\w-]+)', dest: `${api.origin}/api/v1/public/share/$1` },
  { src: '/api/.*', status: 404 },
  { handle: 'filesystem' },
  { src: '/assets/.*', status: 404, headers: { 'Cache-Control': 'no-cache' } },
  { src: '/.*', dest: '/index.html' },
]
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes }, null, 2))
