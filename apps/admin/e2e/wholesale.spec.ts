import { randomUUID } from 'node:crypto'
import {
  checkout,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

test('đặt giá sỉ rồi bán ở quầy: đủ số lượng thì giá đổi, dịch vụ bán chung một đơn', async ({
  page,
}) => {
  const shop = await openForSale('Tạp Hóa Cô Sáu')
  const pho = await shop.addItem('Hàng mồi', 1000)
  const sell = (name: string, price: number, goods: object) =>
    shop.api('PUT', `/menu/items/${randomUUID()}`, { ...pho.body, name, price, goods })
  await sell('Nước suối', 10_000, { unit: 'chai', barcodes: ['8930000000017'] })
  await sell('Gói quà', 15_000, { unit: 'lần', barcodes: [], service: true })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await rowOf(page, 'Nước suối').getByRole('button', { name: 'Nước suối' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('button', { name: 'Thêm mức' }).click()
  await form.getByLabel('Mức 1: mua từ').fill('10')
  await form.getByLabel('Mức 1: giá mỗi chai').fill('12000')
  await form.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(form.getByText('Giá sỉ phải thấp hơn giá bán')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await form.getByLabel('Mức 1: giá mỗi chai').fill('9000')
  await form.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(form).toHaveCount(0)
  // Mở lại phiếu thì mức vẫn còn, và lưu việc khác không làm mất nó.
  await rowOf(page, 'Nước suối').getByRole('button', { name: 'Nước suối' }).click()
  await expect(form.getByLabel('Mức 1: mua từ')).toHaveValue('10')
  await form.getByLabel('Mô tả').fill('Chai nhỏ')
  await form.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(form).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  await page
    .getByRole('button', { name: /^Nước suối/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /^Gói quà/ })
    .first()
    .click()
  await checkout(page)
  const water = page.getByRole('listitem').filter({ hasText: 'Nước suối' }).last()
  await water.getByRole('textbox').fill('9')
  await water.getByRole('textbox').blur()
  await expect(page.getByRole('button', { name: /^Thu 105\.000/ })).toBeVisible()
  await water.getByRole('textbox').fill('10')
  await water.getByRole('textbox').blur()
  await expect(water).toContainText('giá sỉ')
  // Máy chủ tính ra cùng số thì mới thu được ngay.
  await page.getByRole('button', { name: /^Thu 105\.000/ }).click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()
})
