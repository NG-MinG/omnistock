import { randomUUID } from 'node:crypto'
import { expect, hire, scan, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('khách mất bill: tìm đơn theo món', async ({ page }) => {
  const shop = await sampleShop()
  const retail = randomUUID()
  await shop.api('PUT', `/menu/categories/${retail}`, {
    name: 'Hàng bán lẻ',
    position: 3,
    active: true,
  })
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const goods = async (name: string, price: number, code: string) => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/items/${id}`, {
      categoryId: retail,
      name,
      price,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods: { unit: 'cái', barcodes: [code] },
    })
    return id
  }
  const medium = await goods('Áo thun Quán Bà Lan (Đen, M)', 150_000, '8930000000109')
  const cookies = await goods('Bánh quy bơ', 45_000, '8930000000024')
  const sell = async (amount: number, ...lines: [string, number][]) => {
    const order = randomUUID()
    await cashier('PUT', `${shop.at}/counter-sales/${order}`, {
      lines: lines.map(([itemId, quantity]) => ({ itemId, optionIds: [], quantity })),
    })
    await cashier('PUT', `${shop.at}/orders/${order}/payments/${randomUUID()}`, {
      amount,
      tendered: amount,
    })
    await cashier('PUT', `${shop.at}/counter-sales/${order}/handed-over`)
  }
  await sell(150_000, [medium, 1])
  await sell(90_000, [cookies, 2])
  await sell(345_000, [medium, 2], [cookies, 1])

  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders`)
  await page.getByRole('button', { name: 'Tìm theo món' }).click()
  await scan(page, '8930000000109')
  const back = page.getByRole('link', { name: 'Đổi, trả Quầy 3' })
  await expect(back).toBeVisible()
  await shot(page, '9-5-tim-theo-mon', [
    page.getByRole('button', { name: 'Tìm theo món' }),
    page.getByLabel('Tên món, mã vạch'),
    page.getByRole('combobox', { name: 'Khoảng ngày' }),
    page.getByRole('link', { name: 'Quầy 3', exact: true }),
    back,
  ])
})
