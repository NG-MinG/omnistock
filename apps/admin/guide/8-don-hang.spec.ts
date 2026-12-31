import { expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('đơn hàng và bán mang đi', async ({ page }) => {
  const shop = await sampleShop()
  await hire(shop, 'CASHIER')
  await shop.order(3)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByLabel('Tiền đầu ca').fill('500000')
  await page.getByRole('button', { name: /^Mở ca với/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/takeaway`)
  const soap = page.getByRole('button', { name: /^Nước rửa chén/ })
  await soap.click()
  await soap.click()
  await page.getByLabel(/^Tên gọi khách/).fill('Lan')
  const send = page.getByRole('button', { name: 'Lưu đơn 2 hàng' })
  await shot(page, '9-1-ban-mang-di', [soap, page.getByLabel(/^Tên gọi khách/), send])
  await send.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()

  await page.goto(`/shops/${shop.id}/orders`)
  const collect = page.getByRole('link', { name: 'Thu tiền Mang đi 2 – Lan' })
  await expect(collect).toBeVisible()
  await shot(page, '9-2-dang-ban', [
    page.getByLabel('Tìm số đơn, khách'),
    page.getByRole('button', { name: /^Chờ thu/ }),
    page.getByLabel('Loại đơn'),
    collect,
  ])
  await collect.click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  // Thu đủ thì đơn tự giao và đóng.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const back = page.getByRole('button', { name: 'Đổi, trả hàng' })
  await expect(back).toBeVisible()
  await expect(page.getByText(/^Đã thu .*₫$/)).toHaveCount(0, { timeout: 20_000 })
  await shot(page, '9-3-da-giao', [page.getByRole('heading', { level: 1 }), back])

  await page.goto(`/shops/${shop.id}/orders`)
  await page.getByRole('button', { name: 'Theo ngày' }).click()
  await expect(page.getByRole('link', { name: /^Mang đi/ }).first()).toBeVisible()
  await expect(page.getByText(/^Đã giao/)).toHaveCount(0, { timeout: 20_000 })
  await shot(page, '9-4-theo-ngay', [
    page.getByRole('button', { name: 'Ngày trước' }),
    page.getByRole('button', { name: 'Tổng', exact: true }),
  ])
})
