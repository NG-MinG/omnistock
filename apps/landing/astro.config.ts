import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

// Khi phát hành phải truyền SITE_URL và ít nhất một nơi nhận đăng ký (xem src/contact.ts).
const site = process.env.SITE_URL
const { CONTACT_PHONE, CONTACT_ZALO, CONTACT_EMAIL } = process.env
if (site && !(CONTACT_PHONE || CONTACT_ZALO || CONTACT_EMAIL)) {
  throw new Error(
    'Thiếu CONTACT_PHONE, CONTACT_ZALO hoặc CONTACT_EMAIL: người đăng ký không có chỗ gửi',
  )
}

export default defineConfig({
  site: site ?? 'http://localhost:4321',
  output: 'static',
  // Máy chủ thật gửi cùng header này; test trình duyệt chạy với nó ở bản đóng gói.
  // Không gửi khi `astro dev`: Vite chèn CSS bằng script, CSP này chặn hết nên trang mất định dạng.
  server: ({ command }) => ({
    headers:
      command === 'preview'
        ? {
            'Content-Security-Policy':
              "default-src 'none'; script-src 'self'; media-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          }
        : {},
  }),
  integrations: [sitemap()],
  // Tách mọi style, script thành file để CSP không cần unsafe-inline.
  build: { inlineStylesheets: 'never' },
  vite: {
    build: { assetsInlineLimit: 0 },
    // Máy chủ thật cho trang và API chung một tên miền; lúc phát triển thì chuyển tiếp như vậy.
    server: { proxy: { '/api': process.env.API_URL ?? 'http://localhost:8080' } },
  },
})
