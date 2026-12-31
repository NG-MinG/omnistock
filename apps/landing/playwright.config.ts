import { defineConfig, devices } from '@playwright/test'

/** Đổi bằng E2E_PORT khi cổng mặc định đang bận. */
const port = Number(process.env.E2E_PORT ?? 4321)
const url = `http://localhost:${port}`
/** Bản có bật PILOT_FORM: gửi đăng ký vào hệ thống. API do test đóng thế. */
export const SENDING = `http://localhost:${port + 1}`

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: url,
    ...devices['Desktop Chrome'],
    // Loa của máy kẹt thì phim đứng yên dù tệp phim đúng, nên thử không cần loa.
    launchOptions: { args: ['--disable-audio-output'] },
  },
  webServer: [
    {
      command: `pnpm build && pnpm preview --ignore-lock --port ${port}`,
      url,
      reuseExistingServer: false,
      env: { PILOT_FORM: '' },
    },
    {
      command: `pnpm build --outDir dist-pilot && pnpm preview --ignore-lock --outDir dist-pilot --port ${port + 1}`,
      url: SENDING,
      reuseExistingServer: false,
      env: { PILOT_FORM: 'true' },
    },
  ],
})
