import { expect, test } from '@playwright/test'
import { standIn } from './server'

// Máy cắm chuột thì thanh cuộn luôn hiện và chiếm bề ngang; Playwright mặc định giấu nó đi.
test.use({
  viewport: { width: 1280, height: 520 },
  launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
})

// Đại lý, nhân viên ít mục thì bày thẳng; chủ quán thì theo khu.
for (const [who, role] of [
  ['chủ', 'OWNER'],
  ['thu ngân', 'CASHIER'],
] as const) {
  test(`thanh bên của ${who}, màn thấp vẫn cuộn được và không tràn`, async ({ page }) => {
    await standIn(page, role)
    await page.goto('/shops/q1/orders')
    const side = page.getByRole('navigation', { name: 'Chính' })
    await expect(side.getByRole('link').first()).toBeVisible()
    const size = await side.evaluate((el) => ({
      long: el.scrollHeight > el.clientHeight,
      spill: el.scrollWidth - el.clientWidth,
      out: [...el.querySelectorAll('a, button, svg')].filter((item) => {
        const [box, edge] = [item.getBoundingClientRect(), el.getBoundingClientRect()]
        return box.width > 0 && (box.left < edge.left || box.right > edge.left + el.clientWidth)
      }).length,
    }))
    expect(size).toEqual({ long: true, spill: 0, out: 0 })
    await page.screenshot({
      animations: 'disabled',
      path: `preview/anh/thanh-ben-${role === 'OWNER' ? 'chu' : 'thu-ngan'}.png`,
    })
  })
}
