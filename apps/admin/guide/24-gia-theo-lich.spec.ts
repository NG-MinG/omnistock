import { randomUUID } from 'node:crypto'
import { expect, signIn, test } from '../e2e/support'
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
  await form.getByRole('radio', { name: 'Mọi món' }).check()
  await form.getByRole('radio', { name: 'Giảm giá' }).check()
  // Ảnh sau phải thấy lịch đang áp, bất kể chụp lúc mấy giờ.
  await form.getByRole('switch', { name: 'Theo khung giờ' }).click()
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

  const { session } = await shop.seat(1)
  await page.goto(`/shops/${shop.id}/tables/${session}?store=${shop.store}&view=add-items`)
  await expect(page.getByText('Đang áp giá Giờ vàng')).toBeVisible()
  await shot(page, '24-4-nhan-vien-thay', [
    page.getByText('Đang áp giá Giờ vàng'),
    page.getByRole('button', { name: /^Phở bò/ }),
  ])

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const context = await browser.newContext({
    viewport: { width: 390, height: 760 },
    deviceScaleFactor: 2,
    locale: 'vi-VN',
  })
  const guest = await context.newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  const label = guest.getByText('Giờ vàng', { exact: true })
  await expect(label).toBeVisible()
  await shot(guest, '24-5-khach-thay', [label, guest.getByText('giá thường').first().locator('..')])
  await context.close()
})

test('giá phòng theo khung giờ', async ({ page, browser }) => {
  const shop = await sampleShop()
  await shop.api('PUT', `${shop.at}/tables/${shop.table}`, {
    area: 'Tầng trệt',
    name: 'Phòng hát 1',
    position: 1,
    active: true,
    hourlyRate: 60_000,
    minuteStep: 15,
    version: 0,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=prices`)
  await page.getByRole('button', { name: 'Thêm lịch' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('radio', { name: 'Tăng giá' }).check()
  await form.getByLabel('Phần trăm tăng').fill('50')
  await form.getByLabel('Tên khách thấy').fill('Giờ đông')
  await form.getByLabel('Từ', { exact: true }).fill('18:00')
  await form.getByLabel('Đến', { exact: true }).fill('02:00')
  const target = form.getByRole('radio', { name: 'Tiền giờ của bàn' })
  await target.check()
  await shot(page, '24-6-gia-phong-theo-gio', [
    form.getByRole('group', { name: 'Cách đổi' }),
    form.getByLabel('Phần trăm tăng'),
    form.getByLabel('Đến', { exact: true }),
    form.getByRole('group', { name: 'Giá của' }),
  ])
  // Ảnh trang khách phải thấy lúc đổi giá, bất kể chụp lúc mấy giờ.
  const at = (hours: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(Date.now() + hours * 3_600_000)
  await form.getByLabel('Từ', { exact: true }).fill(at(1))
  await form.getByLabel('Đến', { exact: true }).fill(at(3))
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await (
    await browser.newContext({
      viewport: { width: 390, height: 760 },
      deviceScaleFactor: 2,
      locale: 'vi-VN',
    })
  ).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  const told = guest.getByText(/tiền giờ/)
  await expect(told).toBeVisible()
  await shot(guest, '24-7-khach-biet-truoc', [told])
  await guest.context().close()
})
