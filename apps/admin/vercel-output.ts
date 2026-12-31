import { createHash } from 'node:crypto'
import { appendFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

/**
 * Gói trang quản trị theo Build Output API của Vercel: node vercel-output.ts, sau `pnpm build`.
 * Cùng header và cách định tuyến với infra/web/nginx.conf.template; đổi bên này thì đổi cả bên kia.
 */
const origin = (name: string, required: boolean) => {
  const value = process.env[name]?.trim()
  if (!value && !required) return undefined
  const url = value && URL.canParse(value) ? new URL(value) : undefined
  if (url?.protocol !== 'https:' || url.origin !== value) {
    throw new Error(
      `${name} phải là địa chỉ https, không có đường dẫn, ví dụ https://api.example.vn`,
    )
  }
  return url.origin
}

const api = origin('API_ORIGIN', true)
const auth = origin('AUTH_ORIGIN', true)
const ordering = origin('ORDER_ORIGIN', true)
const guide = origin('GUIDE_ORIGIN', false)

const out = '.vercel/output'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync('dist', `${out}/static`, { recursive: true })
writeFileSync(
  `${out}/static/config.json`,
  JSON.stringify({
    issuer: `${auth}/realms/omnistock`,
    orderingUrl: ordering,
    ...(guide && { guideUrl: `${guide}/guides` }),
  }),
)

const headers = {
  'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' ${auth}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}
// Trang không đổi thì trình duyệt cũ nhận 304 và giữ CSP cũ, chặn mất địa chỉ Keycloak mới.
const version = createHash('sha256').update(JSON.stringify(headers)).digest('hex').slice(0, 12)
appendFileSync(`${out}/static/index.html`, `<!-- ${version} -->\n`)

const routes = [
  { src: '/.*', headers, continue: true },
  // Hai luật chồng nhau thì `no-cache` thắng (đo trên Vercel 30/12/2026), nên phải tách riêng.
  { src: '/(?!assets/).*', headers: { 'Cache-Control': 'no-cache' }, continue: true },
  {
    src: '/assets/.*',
    headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    continue: true,
  },
  // Cùng tên miền với trang nên không cần CORS.
  { src: '/api/(.*)', dest: `${api}/api/$1` },
  { handle: 'filesystem' },
  // Thiếu file thì báo thiếu, không trả index.html; 404 không được lưu lại cả năm.
  { src: '/assets/.*', status: 404, headers: { 'Cache-Control': 'no-cache' } },
  { src: '/.*', dest: '/index.html' },
]
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes }, null, 2))
