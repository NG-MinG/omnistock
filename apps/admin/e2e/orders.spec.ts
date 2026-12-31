import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openCart,
  openForSale,
  signIn,
  test,
} from './support'

test('bán mang đi: gửi bếp, thu tiền, giao khách, rồi tìm lại đơn', async ({ page }) => {
  const shop = await openForSale('Quán Mang Đi')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByLabel('Tiền đầu ca').fill('0')
  await page.getByRole('button', { name: /^Mở ca với/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
  await page.getByRole('button', { name: 'Bán mang đi' }).click()
  const pho = page.getByRole('button', { name: /^Phở bò/ })
  await pho.click()
  await pho.click()
  await openCart(page)
  await page.getByLabel(/^Tên gọi khách/).fill('Lan')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Gửi bếp 2 món' }).dblclick()

  // Hộp thu tiền tự mở; bỏ qua thì chưa giao được.
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mang đi 1 – Lan')
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Đang nấu').filter({ visible: true }).first()).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('link', { name: 'Thu tiền Mang đi 1 – Lan' }).click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Giao khách' }).click()
  await expect(page.getByRole('dialog')).toContainText('chưa báo xong 2 phần')
  await page.getByRole('button', { name: 'Vẫn giao' }).click()
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
  await page.getByRole('button', { name: 'Theo ngày' }).click()
  await page.getByLabel('Tìm số đơn, bàn, khách').fill('#1')
  await expect(page.getByRole('link', { name: 'Mang đi 1 – Lan' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Loại đơn' }).click()
  await page.getByRole('option', { name: 'Tại bàn' }).click()
  await expect(page.getByText('Không có mục nào khớp.')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ tìm' }).click()
  await expect(page.getByRole('link', { name: 'Mang đi 1 – Lan' })).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('phục vụ thấy đơn đang bán nhưng không thu tiền, không xem đơn các ngày', async ({ page }) => {
  const shop = await openForSale('Quán Phục Vụ')
  const asWaiter = await hire(shop, 'WAITER')
  const id = crypto.randomUUID()
  const pho = (await shop.addItem('Phở gà', 45_000)).id
  await asWaiter('PUT', `/stores/${shop.store}/takeaways/${id}`, {
    lines: [{ itemId: pho, quantity: 1, optionIds: [] }],
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders`)
  await expect(page.getByRole('link', { name: 'Mang đi 1' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Thu tiền/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Theo ngày' })).toHaveCount(0)
})
