import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openCart,
  openForSale,
  signIn,
  startTakeaway,
  test,
} from './support'

test('bán mang đi: lưu đơn, thu tiền, rồi tìm lại đơn', async ({ page }) => {
  const shop = await openForSale('Quán Mang Đi')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByLabel('Tiền đầu ca').fill('0')
  await page.getByRole('button', { name: /^Mở ca với/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
  await startTakeaway(page, shop)
  const soap = page.getByRole('button', { name: /^Nước rửa chén/ })
  await soap.click()
  await soap.click()
  await openCart(page)
  await page.getByLabel(/^Tên gọi khách/).fill('Lan')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu đơn 2 hàng' }).dblclick()

  // Hộp thu tiền tự mở; bỏ qua thì chưa giao được.
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mang đi 1 – Lan')
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByRole('link', { name: 'Thu tiền Mang đi 1 – Lan' })).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('link', { name: 'Thu tiền Mang đi 1 – Lan' }).click()
  const closed = page.waitForResponse((r) => r.url().endsWith('/handed-over'))
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Thu đủ thì đơn tự đóng.
  expect((await closed).ok()).toBe(true)
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
  await page.getByRole('button', { name: 'Theo ngày' }).click()
  await page.getByLabel('Tìm số đơn, khách').fill('#1')
  await expect(page.getByRole('link', { name: 'Mang đi 1 – Lan' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Loại đơn' }).click()
  await page.getByRole('option', { name: 'Tại quầy' }).click()
  await expect(page.getByText('Không có mục nào khớp.')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ tìm' }).click()
  await expect(page.getByRole('link', { name: 'Mang đi 1 – Lan' })).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('nhân viên bán hàng thấy đơn đang bán nhưng không thu tiền, không xem đơn các ngày', async ({
  page,
}) => {
  const shop = await openForSale('Quán Phục Vụ')
  const asSeller = await hire(shop, 'SELLER')
  const id = crypto.randomUUID()
  const soap = (await shop.addItem('Nước lau sàn', 45_000)).id
  await asSeller('PUT', `/stores/${shop.store}/takeaways/${id}`, {
    lines: [{ itemId: soap, quantity: 1, optionIds: [] }],
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders`)
  await expect(page.getByRole('link', { name: 'Mang đi 1' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Thu tiền/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Theo ngày' })).toHaveCount(0)
})
