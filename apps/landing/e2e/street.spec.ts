import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/**
 * Máy chạy test không có card đồ họa nên trang tự để ảnh tĩnh (xem street/start.ts).
 * Ở đây bỏ điều kiện đó để cảnh 3D chạy bằng CPU: chậm, nhưng đủ biết nó dựng được dưới CSP thật.
 */
const allowSoftware = () => {
  const real = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    kind: string,
    o?: object,
  ) {
    return real.call(this, kind, { ...o, failIfMajorPerformanceCaveat: false }) as null
  } as typeof real
}

test('cảnh 3D: dựng được, chọn nghề thì tới đúng tiệm, dừng được', async ({ page }) => {
  test.setTimeout(90_000)
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  await page.setViewportSize({ width: 640, height: 480 })
  await page.addInitScript(allowSoftware)
  await page.goto('/')
  await expect(page.locator('.street.live canvas')).toBeVisible({ timeout: 30_000 })

  const jump = page.getByRole('navigation', { name: 'Chọn nghề' })
  await jump.getByRole('link', { name: 'Cà phê' }).click()
  await expect(jump.getByRole('link', { name: 'Cà phê' })).toHaveAttribute('aria-current', 'true', {
    timeout: 30_000,
  })
  await expect(page.getByRole('link', { name: 'Xem cách đặt giờ vàng' })).toBeInViewport()

  // Trong lúc chuyển cảnh chữ mờ dần; đo tương phản khi chữ cũ đã tan hẳn và chữ mới hiện đủ.
  await expect(page.locator('#cafe .work')).toHaveCSS('opacity', '1', { timeout: 30_000 })
  await expect(page.locator('#grocery .work')).toHaveCSS('opacity', '0')

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([])

  const hold = page.locator('.helm').getByRole('button', { name: 'Dừng hình' })
  await hold.click()
  await expect(hold).toHaveAttribute('aria-pressed', 'true')
  expect(problems).toEqual([])
})

test('mở thẳng một nghề, rồi tải lại trang: vẫn đứng đúng nghề đó', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 640, height: 480 })
  await page.addInitScript(allowSoftware)
  const jump = page.getByRole('navigation', { name: 'Chọn nghề' })
  const at = (name: string) =>
    expect(jump.getByRole('link', { name })).toHaveAttribute('aria-current', 'true', {
      timeout: 30_000,
    })
  await page.goto('/#cafe')
  await at('Cà phê')
  await jump.getByRole('link', { name: 'Mỹ phẩm' }).click()
  await at('Mỹ phẩm')
  await page.goto('/')
  await expect(page.locator('.street.live')).toBeAttached({ timeout: 30_000 })
  await page.locator('#fashion').evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await at('Thời trang')
  await page.reload()
  await at('Thời trang')
})

test('tắt chuyển động: không tải three.js, phim; mỗi nghề vẫn có ảnh và chữ', async ({ page }) => {
  const heavy: string[] = []
  page.on('request', (r) => /\/stalls\/|\/media\/|stage\./.test(r.url()) && heavy.push(r.url()))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(allowSoftware)
  await page.goto('/', { waitUntil: 'networkidle' })
  for (const name of ['Tạp hóa', 'Quán ăn', 'Cà phê', 'Thời trang', 'Mỹ phẩm', 'Salon, spa']) {
    const stall = page.locator('.stall', { has: page.getByRole('heading', { name }) })
    await stall.scrollIntoViewIfNeeded()
    await expect(stall.getByRole('img')).toBeVisible()
  }
  expect(heavy).toEqual([])
})
