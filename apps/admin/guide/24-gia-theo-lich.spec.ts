import { randomUUID } from 'node:crypto'
import { expect, openWebShop, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('giá theo lịch', async ({ page, browser }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=prices`)
  const add = page.getByRole('button', { name: 'Thêm lịch' })
  await expect(add).toBeVisible()
  await shot(page, '24-1-chua-co-lich', [page.getByRole('button', { name: 'Giá theo lịch' }), add])
  // Phiếu dài: khung cao hơn để mọi chỗ khoanh cùng nằm trong ảnh.
  await page.setViewportSize({ width: 1180, height: 900 })
  await add.click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Phần trăm giảm').fill('20')
  await form.getByLabel('Tên khách thấy').fill('Giờ vàng')
  await shot(page, '24-2-them-lich', [
    form.getByRole('group', { name: 'Cách đổi' }),
    form.getByLabel('Phần trăm giảm'),
    form.getByLabel('Tên khách thấy'),
    form.getByRole('switch', { name: 'Theo khung giờ' }),
    form.getByRole('group', { name: 'Ngày trong tuần' }),
    form.getByRole('switch', { name: 'Trong khoảng ngày' }),
    form.getByRole('switch', { name: 'Cả đơn web, kênh khác' }),
    form.getByRole('button', { name: 'Lưu lịch' }),
  ])
  await form.getByRole('radio', { name: 'Đồng giá' }).check()
  await form.getByLabel('Giá bán').fill('29000')
  await form.getByRole('radio', { name: 'Chọn nhóm' }).check()
  await shot(page, '24-8-dong-gia', [
    form.getByRole('radio', { name: 'Đồng giá' }).locator('..'),
    form.getByLabel('Giá bán'),
    form.getByRole('radio', { name: 'Chọn nhóm' }).locator('..'),
  ])
  await form.getByRole('radio', { name: 'Mọi mặt hàng' }).check()
  await form.getByRole('radio', { name: 'Giảm giá' }).check()
  // Ảnh sau phải thấy lịch đang áp, bất kể chụp lúc mấy giờ.
  await form.getByRole('switch', { name: 'Theo khung giờ' }).click()
  await form.getByRole('switch', { name: 'Cả đơn web, kênh khác' }).click()
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)
  await page.setViewportSize({ width: 1180, height: 760 })
  await shop.api('PUT', `/menu/price-schedules/${randomUUID()}`, {
    name: 'Phụ thu Tết',
    percent: 10,
    categoryIds: [],
    startsOn: '2030-02-02',
    endsOn: '2030-02-06',
    days: [1, 2, 3, 4, 5, 6, 7],
    online: true,
    active: true,
  })
  await page.reload()
  const row = page.getByRole('row', { name: /Giờ vàng/ })
  await expect(row).toBeVisible()
  await shot(page, '24-3-danh-sach', [
    page.getByText('Đang áp', { exact: true }).last(),
    page.getByRole('button', { name: 'Giờ vàng', exact: true }),
  ])

  const { orderId } = await shop.order(1)
  await page.goto(`/shops/${shop.id}/orders/${orderId}?store=${shop.store}&view=add-items`)
  await expect(page.getByText('Đang áp giá Giờ vàng')).toBeVisible()
  await shot(page, '24-4-nhan-vien-thay', [
    page.getByText('Đang áp giá Giờ vàng'),
    page.getByRole('button', { name: /^Nước rửa chén/ }),
  ])

  const { code } = await openWebShop(shop)
  const context = await browser.newContext({
    viewport: { width: 390, height: 760 },
    deviceScaleFactor: 2,
    locale: 'vi-VN',
  })
  const guest = await context.newPage()
  await guest.goto(`http://localhost:5174/#shop=${code}`)
  const label = guest.getByText('Giờ vàng', { exact: true })
  await expect(label).toBeVisible()
  await shot(guest, '24-5-khach-thay', [label, guest.getByText('giá thường').first().locator('..')])
  await context.close()
})
