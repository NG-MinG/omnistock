import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// Cổng riêng để chụp được cả khi `make web` đang mở ở 5173.
const url = 'http://localhost:5183'

/** Xem giao diện với dữ liệu xấu, không cần Docker hay API. Chạy `make preview`; ảnh ở preview/anh. */
export default defineConfig({
  ...base,
  testDir: 'preview',
  use: { ...base.use, baseURL: url },
  webServer: [
    { command: 'pnpm build && pnpm preview --port 5183', url, reuseExistingServer: false },
    {
      command:
        'pnpm --filter @omnistock/storefront build && pnpm --filter @omnistock/storefront preview --port 5184',
      url: 'http://localhost:5184',
      reuseExistingServer: false,
    },
  ],
  projects: [
    {
      name: 'xem-thu',
      use: { timezoneId: 'Asia/Ho_Chi_Minh', contextOptions: { reducedMotion: 'reduce' } },
    },
  ],
})
