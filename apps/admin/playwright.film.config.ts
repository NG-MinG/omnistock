import { defineConfig } from '@playwright/test'
import base from './playwright.config'

/**
 * Quay màn hình thật cho phim hướng dẫn, ghi vào apps/studio/quay (ADR-0013).
 * Cần `make up`, API chạy riêng như `make e2e-aside`, và lời đọc: `pnpm voice` ở apps/studio.
 */
export default defineConfig({
  ...base,
  testDir: 'film',
  timeout: 15 * 60_000,
  workers: 1,
  // Quay đi quay lại nhiều lần thì mở sẵn ba máy chủ một lần rồi đặt GIU=1.
  webServer: [base.webServer ?? []]
    .flat()
    .map((s) => ({ ...s, reuseExistingServer: !!process.env.GIU })),
  projects: [{ name: 'phim' }],
  use: {
    ...base.use,
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: {
      args: [
        ...(base.use?.launchOptions?.args ?? []),
        // Chromium chỉ xuất khung hình nét gấp đôi khi bật ở lúc mở máy, không theo từng trang.
        '--force-device-scale-factor=2',
      ],
    },
  },
})
