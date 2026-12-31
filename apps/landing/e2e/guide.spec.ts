import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const pages = [
  '',
  'getting-started/',
  'menu/',
  'table-service/',
  'qr-ordering/',
  'payments-and-shifts/',
  'alerts-and-tips/',
  'stock/',
  'sales-channels/',
  'bookings/',
  'online-orders/',
  'deposits/',
  'appointments/',
  'group-prices/',
  'staff-commission/',
  'quotes/',
  'printing/',
  'buffet-tickets/',
  'buffet-service-film/',
  'waiter-film/',
  'cashier-film/',
  'kitchen-film/',
  'manager-film/',
  'guest-film/',
].map((path) => `/guides/${path}`)

for (const path of pages) {
  test(`${path}: ba cỡ màn hình, đủ ảnh, không vi phạm CSP`, async ({ page }) => {
    const problems: string[] = []
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `tràn ngang ở ${width}`).toBeLessThanOrEqual(0)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([])
    }
    for (const image of await page.locator('main img').all()) {
      await image.scrollIntoViewIfNeeded()
      await expect
        .poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
        .toBe(true)
    }
    expect(problems).toEqual([])
  })
}

test('mọi đường dẫn, mục và ảnh lớn đều có thật; không lộ phần nội bộ', async ({ page }) => {
  const ids = new Map<string, Set<string>>()
  const links = new Set<string>()
  for (const path of ['/', ...pages]) {
    await page.goto(path)
    const found = await page.evaluate(() => ({
      ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
      links: [...document.querySelectorAll('a')].map((a) => a.href),
      text: document.body.textContent,
    }))
    ids.set(path, new Set(found.ids))
    for (const link of found.links) links.add(link)
    expect(found.text).not.toMatch(/người vận hành|đặc tả|kiểm thử|make /i)
  }
  for (const link of links) {
    const { pathname, hash } = new URL(link)
    const known = ids.get(pathname)
    if (known) {
      if (hash) expect(known, link).toContain(decodeURIComponent(hash.slice(1)))
    } else {
      expect((await page.request.get(link)).status(), link).toBe(200)
    }
  }
})

test('tắt JavaScript: từ trang chủ tới đúng việc cần xem, bấm ảnh thì mở bản lớn', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 800 },
  })
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Hướng dẫn sử dụng' }).click()
  await page.getByRole('group').getByText('Bán tại bàn, bếp, hủy món').click()
  await page.getByRole('group').getByRole('link', { name: 'Tách bill', exact: true }).click()
  await expect(page.getByRole('heading', { name: '9. Tách bill' })).toBeInViewport()
  await page.getByRole('link', { name: 'Chọn món để tách' }).click()
  await expect(page).toHaveURL(/\.webp$/)
})

test('mỗi ảnh đứng cạnh các bước của nó, hai ảnh liền nhau không dính vào nhau', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/guides/appointments/')
  const blocks = await page.locator('.shown').evaluateAll((all) =>
    all.map((block) => {
      const [image, steps] = [...block.children].map((e) => e.getBoundingClientRect())
      const { top, bottom } = block.getBoundingClientRect()
      return { top, bottom, imageRight: image?.right ?? 0, stepsLeft: steps?.left ?? 0 }
    }),
  )
  expect(blocks).toHaveLength(5)
  for (const [i, block] of blocks.entries()) {
    expect(block.stepsLeft - block.imageRight).toBeGreaterThanOrEqual(24)
    if (i > 0) expect(block.top - (blocks[i - 1]?.bottom ?? 0)).toBeGreaterThanOrEqual(32)
  }
})
