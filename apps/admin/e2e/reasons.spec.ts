import { expect } from '@playwright/test'
import { expectAccessible, hire, openForSale, signIn, test } from './support'

test('chủ cửa hàng thêm lý do hủy; thu ngân bấm chọn, người duyệt đọc đúng chữ đó', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Lý Do')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings?part=reasons`)
  await page.getByRole('button', { name: /^Hủy hàng:/ }).click()
  const box = page.getByRole('dialog')
  const add = box.getByLabel('Thêm giá trị Lý do')
  await add.fill('Khách về sớm')
  await add.press('Enter')
  await add.fill('khách về sớm')
  await add.press('Enter')
  await expect(box.getByRole('button', { name: /^Bỏ khách về sớm$/i })).toHaveCount(1)
  await expectAccessible(page)
  await box.getByRole('button', { name: 'Lưu lý do' }).click()
  await expect(box).toHaveCount(0)
  await expect(page.getByText('Khách về sớm')).toBeVisible()

  await hire(shop, 'CASHIER')
  const { orderId } = await shop.order(1)
  const desk = await (await browser.newContext()).newPage()
  await signIn(desk, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await desk.getByRole('button', { name: 'Hủy Nước rửa chén' }).click()
  await desk.getByRole('radio', { name: 'Khách về sớm' }).check()
  await desk.getByRole('button', { name: 'Xin hủy 1 cái' }).click()
  await expect(desk.getByText('Chờ duyệt hủy: Khách về sớm')).toBeVisible()
  await desk.context().close()

  await page.goto(`/shops/${shop.id}/approvals`)
  await expect(page.getByText('Khách về sớm')).toBeVisible()
  await expect(page.getByText('Lý do khác')).toHaveCount(0)
})
