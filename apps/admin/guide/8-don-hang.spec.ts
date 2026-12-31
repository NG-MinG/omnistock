import { expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('đơn hàng và bán mang đi', async ({ page }) => {
  const shop = await sampleShop()
  await hire(shop, 'CASHIER')
  await shop.seat(3)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByLabel('Tiền đầu ca').fill('500000')
  await page.getByRole('button', { name: /^Mở ca với/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/takeaway`)
  const pho = page.getByRole('button', { name: /^Phở bò/ })
  await pho.click()
  await pho.click()
  await page.getByLabel(/^Tên gọi khách/).fill('Lan')
  const send = page.getByRole('button', { name: 'Gửi bếp 2 món' })
  await shot(page, '9-1-ban-mang-di', [pho, page.getByLabel(/^Tên gọi khách/), send])
  await send.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()

  await page.goto(`/shops/${shop.id}/orders`)
  const collect = page.getByRole('link', { name: /^Thu tiền Mang đi/ })
  await expect(collect).toBeVisible()
  await shot(page, '9-2-dang-ban', [
    page.getByLabel('Tìm số đơn, bàn, khách'),
    page.getByRole('combobox', { name: 'Lọc' }),
    page.getByLabel('Loại đơn'),
    collect,
  ])
  await collect.click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  const give = page.getByRole('button', { name: 'Giao khách' })
  await expect(give).toBeVisible()
  await expect(page.getByText(/^Đã thu .*₫$/)).toHaveCount(0, { timeout: 20_000 })
  await shot(page, '9-3-giao-khach', [give])
  await give.click()
  await page.getByRole('button', { name: 'Vẫn giao' }).click()
  await expect(give).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await page.getByRole('button', { name: 'Theo ngày' }).click()
  await expect(page.getByRole('link', { name: /^Mang đi/ })).toBeVisible()
  await expect(page.getByText(/^Đã giao/)).toHaveCount(0, { timeout: 20_000 })
  await shot(page, '9-4-theo-ngay', [
    page.getByRole('button', { name: 'Ngày trước' }),
    page.getByRole('button', { name: 'Tổng', exact: true }),
  ])
})
