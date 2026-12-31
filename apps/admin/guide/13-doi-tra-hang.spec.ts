import { randomUUID } from 'node:crypto'
import { choose, expect, hire, scan, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('đổi, trả hàng: lập phiếu, đổi cỡ, duyệt, giao hàng mới', async ({ page, browser }) => {
  test.setTimeout(120_000)
  const shop = await sampleShop()
  const retail = randomUUID()
  await shop.api('PUT', `/menu/categories/${retail}`, {
    name: 'Hàng bán lẻ',
    position: 3,
    active: true,
  })
  const [medium, large, cookies] = [randomUUID(), randomUUID(), randomUUID()]
  const goods = (id: string, name: string, price: number, code: string, unit = 'cái') =>
    shop.api('PUT', `/menu/items/${id}`, {
      categoryId: retail,
      name,
      price,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods: { unit, barcodes: [code] },
    })
  await goods(medium, 'Áo thun Quán Bà Lan (Đen, M)', 150_000, '8930000000109')
  await goods(large, 'Áo thun Quán Bà Lan (Đen, L)', 160_000, '8930000000116')
  await goods(cookies, 'Bánh quy bơ', 45_000, '8930000000024', 'hộp')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const order = randomUUID()
  await cashier('PUT', `${shop.at}/counter-sales/${order}`, {
    lines: [
      { itemId: medium, optionIds: [], quantity: 2 },
      { itemId: cookies, optionIds: [], quantity: 2 },
    ],
  })
  await cashier('PUT', `${shop.at}/orders/${order}/payments/${randomUUID()}`, {
    amount: 390_000,
    tendered: 400_000,
  })
  await cashier('PUT', `${shop.at}/counter-sales/${order}/handed-over`)

  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${order}`)
  const start = page.getByRole('button', { name: 'Đổi, trả hàng' })
  await expect(start).toBeVisible()
  await shot(page, '13-1-tim-don', [start])
  await start.click()
  await expect(page.getByRole('list', { name: 'Hàng trong đơn' })).toBeVisible()
  await scan(page, '8930000000109')
  const slip = page.getByRole('form', { name: 'Phiếu đổi, trả' })
  await choose(slip.getByLabel('Lý do'), 'Không vừa, không hợp')
  await shot(page, '13-2-hang-tra', [
    page
      .getByRole('group', { name: 'Số lượng Áo thun' })
      .or(page.getByLabel(/^Số trả Áo thun/).locator('..')),
    page.getByRole('group', { name: /^Tình trạng/ }),
    slip.getByRole('status'),
    slip.getByLabel('Lý do'),
    slip.getByRole('button', { name: 'Gửi duyệt' }),
  ])
  await page.getByRole('button', { name: /^Khách lấy thay/ }).click()
  await scan(page, '8930000000116')
  await shot(page, '13-3-doi-hang', [
    page.getByRole('button', { name: /^Khách lấy thay/ }),
    page.getByRole('button', { name: /^Áo thun Quán Bà Lan \(Đen, L\)/ }).first(),
    slip.getByRole('status'),
  ])
  await slip.getByRole('button', { name: 'Gửi duyệt' }).click()
  await expect(page.getByText('Chờ duyệt')).toBeVisible()

  const boss = await browser.newContext()
  const desk = await boss.newPage()
  await signIn(desk, 'chu.quan', `/shops/${shop.id}/approvals`)
  const approve = desk.getByRole('button', { name: /^Duyệt 150\.000/ })
  await expect(approve).toBeVisible()
  await shot(desk, '13-4-duyet', [
    desk.getByRole('main').getByText('Bán lại được'),
    desk.getByText(/^Bán \d/),
    approve,
  ])
  await approve.click()
  await expect(approve).toHaveCount(0)
  await boss.close()

  await page.reload()
  await expect(page.getByText('Đã duyệt')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Đã gửi' })).toHaveCount(0)
  await shot(page, '13-5-don-moi', [
    page.getByRole('link', { name: /^Đơn gốc/ }),
    page.getByRole('button', { name: /^Thu 10\.000/ }),
  ])
})
