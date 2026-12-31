import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const width of [360, 768, 1440]) {
  test(`rộng ${width}: đọc được, không tràn ngang, không vi phạm CSP`, async ({ page }) => {
    const problems: string[] = []
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    await page.setViewportSize({ width, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.getByText('Chuyển khoản', { exact: true }).click()
    await expect(page.getByText('Một khoản vào lúc 19:42')).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([])
    expect(problems).toEqual([])
  })
}

test('tắt JavaScript vẫn dùng được; bản chưa công khai không cho tìm kiếm', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  await page.goto('/')
  await page.getByText('Tiền mặt', { exact: true }).click()
  await expect(page.getByText('Ca chiều, quầy 1 đếm thiếu')).toBeVisible()
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
})

for (const path of ['/', '/guides/', '/guides/table-service/']) {
  test(`${path}: tải nhanh trên điện thoại, 4G chậm`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    })
    await page.goto(path, { waitUntil: 'networkidle' })
    const measured = await page.evaluate(async () => {
      const read = (type: string) =>
        new Promise<PerformanceEntry[]>((done) => {
          new PerformanceObserver((list) => done(list.getEntries())).observe({
            type,
            buffered: true,
          })
          setTimeout(() => done([]), 500)
        })
      const paints = await read('largest-contentful-paint')
      const shifts = (await read('layout-shift')) as (PerformanceEntry & { value: number })[]
      const files = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
      return {
        lcp: paints.at(-1)?.startTime ?? Number.POSITIVE_INFINITY,
        cls: shifts.reduce((sum, s) => sum + s.value, 0),
        kb: files.reduce((sum, f) => sum + f.transferSize, 0) / 1024,
      }
    })
    test.info().annotations.push({ type: 'số đo', description: JSON.stringify(measured) })
    console.info(measured)
    expect(measured.lcp).toBeLessThan(2500)
    expect(measured.cls).toBeLessThan(0.1)
    expect(measured.kb).toBeLessThan(500)
  })
}
