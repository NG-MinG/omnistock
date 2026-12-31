import { defineConfig } from '@playwright/test'
import base from './playwright.config'

/** Chụp ảnh cho docs/huong-dan. Chạy `make guide`; cần `make up` và `make run` trước. */
export default defineConfig({
  ...base,
  testDir: 'guide',
  projects: [
    {
      name: 'anh',
      use: {
        viewport: { width: 1180, height: 760 },
        deviceScaleFactor: 1.5,
        timezoneId: 'Asia/Ho_Chi_Minh',
        contextOptions: { reducedMotion: 'reduce' },
      },
    },
  ],
})
