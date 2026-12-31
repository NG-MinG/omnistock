import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

// Khi phát hành phải truyền SITE_URL và CONTACT_URL (tel:… hoặc https://zalo.me/…).
const site = process.env.SITE_URL
if (site && !process.env.CONTACT_URL) {
  throw new Error('Thiếu CONTACT_URL: nút đăng ký sẽ không dẫn tới đâu')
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
              "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          }
        : {},
  }),
  integrations: [sitemap()],
  // Tách mọi style, script thành file để CSP không cần unsafe-inline.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
})
