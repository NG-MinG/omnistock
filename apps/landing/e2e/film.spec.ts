import { expect, test } from '@playwright/test'
import overview from '../src/films/buffet-service.json' with { type: 'json' }
import cashier from '../src/films/cashier.json' with { type: 'json' }
import guest from '../src/films/guest.json' with { type: 'json' }
import kitchen from '../src/films/kitchen.json' with { type: 'json' }
import manager from '../src/films/manager.json' with { type: 'json' }
import waiter from '../src/films/waiter.json' with { type: 'json' }

const films = { 'buffet-service': overview, waiter, cashier, kitchen, manager, guest }

test('mở trang chưa tải phim; bấm một đoạn thì phim chạy đúng chỗ, đoạn đó sáng lên', async ({
  page,
}) => {
  let loaded = 0
  page.on('request', (r) => {
    if (r.url().endsWith('.mp4')) loaded++
  })
  await page.goto('/guides/buffet-service-film/', { waitUntil: 'networkidle' })
  expect(loaded).toBe(0)

  const link = page.getByRole('link', { name: /^Bếp nhận món/ })
  await link.click()
  const start =
    overview.chapters.flatMap((c) => c.scenes).find((s) => s.title === 'Bếp nhận món')?.at ?? 0
  const video = page.locator('video')
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime))
    .toBeGreaterThan(start)
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(start + 8)
  await expect(link).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('.player [aria-current]')).toHaveCount(1)
})

for (const [id, film] of Object.entries(films)) {
  test(`phim ${id}: dài đúng như mục lục, có phụ đề`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto(`/guides/${id}-film/`)
    const scene = film.chapters[1]?.scenes[0]
    await page.getByRole('link', { name: new RegExp(`^${scene?.title}`) }).click()
    const video = page.locator('video')
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0)
    const length = await video.evaluate((v: HTMLVideoElement) => v.duration)
    expect(Math.abs(length - film.seconds)).toBeLessThan(1.5)
    await expect(page.locator('.now')).toContainText(scene?.lines[0]?.slice(0, 12) ?? '?')
  })
}

test('đổi sang phim của người khác', async ({ page }) => {
  await page.goto('/guides/')
  await page
    .getByRole('complementary', { name: 'Phim hướng dẫn' })
    .getByRole('link', { name: /^Thu ngân/ })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Việc của thu ngân')
  const others = page.getByRole('navigation', { name: 'Phim cho từng người' })
  await expect(others.locator('[aria-current=page]')).toHaveText('Thu ngân')
  await others.getByRole('link', { name: 'Bếp' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Việc của bếp')
})

test('tắt JavaScript vẫn mở được phim và đọc được lời', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  })
  const page = await context.newPage()
  await page.goto('/guides/')
  await page.getByRole('link', { name: /^Xem cả ca/ }).click()
  await expect(page.getByRole('link', { name: /^Mở ca/ })).toHaveAttribute(
    'href',
    /buffet-service\.mp4#t=[\d.]+$/,
  )
  await page.getByText('Lời trong phim').click()
  await expect(page.getByText('Người xin không tự duyệt được cho mình.')).toBeVisible()
  await context.close()
})
