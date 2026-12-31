import { defineConfig, devices } from '@playwright/test'

// `make web` nghe ở IPv6 của localhost. Chạy cạnh nó thì nghe ở 127.0.0.1, tên miền vẫn là localhost như Keycloak đòi.
const aside = !!process.env.ASIDE
const host = aside ? '127.0.0.1' : 'localhost'
const listen = aside ? ' --host 127.0.0.1' : ''

/** Chạy trên bản build có CSP, qua Keycloak và API thật: cần `make up` và `make run` trước. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'vi-VN',
    timezoneId: 'America/New_York', // giờ hiển thị phải là giờ Việt Nam dù máy đặt khác
    actionTimeout: 10_000, // 5 giây từng đỏ oan khi máy chạy nhiều ca cùng lúc
    trace: 'retain-on-failure',
    ...(aside && {
      launchOptions: { args: ['--host-resolver-rules=MAP localhost 127.0.0.1'] },
    }),
  },
  projects: [
    { name: 'may-tinh', use: { ...devices['Desktop Chrome'] } },
    { name: 'dien-thoai', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: [
    // API nối sẵn tới đây khi chạy bằng `make run-test` hoặc trên CI.
    { command: 'node e2e/fake-map.ts', url: 'http://localhost:8097', reuseExistingServer: false },
    {
      command: `pnpm build && pnpm preview${listen}`,
      url: `http://${host}:5173`,
      reuseExistingServer: false,
    },
    {
      // Khách đặt hàng và nhân viên nhận đơn nằm trong cùng một luồng nên thử chung ở đây.
      command: `pnpm --filter @omnistock/storefront build && pnpm --filter @omnistock/storefront preview${listen}`,
      url: `http://${host}:5174`,
      reuseExistingServer: false,
    },
  ],
})
