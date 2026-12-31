import { randomUUID } from 'node:crypto'
import { choose, expect, signIn, test } from '../e2e/support'
import { phonePage, sampleShop, shot } from './shots'

test('đặt bàn trước', async ({ page }) => {
  const shop = await sampleShop()
  const table = randomUUID()
  await shop.api('PUT', `${shop.at}/tables/${table}`, {
    area: 'Sân vườn',
    name: 'Bàn sân 1',
    position: 20,
    active: true,
  })
  const book = (guestName: string, minutes: number, guests: number, tableId: string | null) =>
    shop.api('PUT', `${shop.at}/bookings/${randomUUID()}`, {
      guestName,
      phone: '0901234567',
      guests,
      startsAt: new Date(Date.now() + minutes * 60_000).toISOString(),
      minutes: 120,
      tableId,
      note: null,
    })
  await book('Chị Lan', 40, 4, table)
  await book('Anh Tuấn', 90, 10, null)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/bookings`)
  await expect(page.getByRole('button', { name: 'Chị Lan', exact: true })).toBeVisible()
  await shot(page, '18-1-lich-dat-ban', [
    page.getByRole('button', { name: /^Chọn ngày/ }),
    page.getByRole('button', { name: 'Đặt bàn', exact: true }),
    page.getByRole('button', { name: 'Nhận khách Chị Lan' }),
    page.getByRole('button', { name: 'Việc khác của Chị Lan' }),
  ])
  await page.getByRole('button', { name: 'Ngày sau' }).click()
  await page.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Tên khách').fill('Cô Sáu')
  await sheet.getByLabel('Số điện thoại').fill('0912 345 678')
  await sheet.getByLabel('Số khách').fill('6')
  await choose(sheet.getByLabel('Giờ', { exact: true }), '18:30')
  await choose(sheet.getByLabel('Bàn', { exact: true }), 'Bàn sân 1')
  const save = sheet.getByRole('button', { name: 'Giữ chỗ' })
  await shot(page, '18-2-ghi-khach-dat', [
    sheet.getByLabel('Tên khách'),
    sheet.getByLabel('Giờ', { exact: true }),
    sheet.getByLabel('Bàn', { exact: true }),
    save,
  ])
  await save.click()
  await expect(sheet).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/tables`)
  const tile = page.getByRole('button', { name: /^Bàn sân 1/ })
  await tile.scrollIntoViewIfNeeded()
  await shot(page, '18-3-ban-dang-giu', [tile])
  await tile.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: /^Khách đặt/ }).check()
  await shot(page, '18-4-khach-vua-ngoi', [
    dialog.locator('label').filter({ hasText: 'Khách đặt' }),
    dialog.locator('label').filter({ hasText: 'Khách khác' }),
    dialog.getByRole('button', { name: 'Mở Bàn sân 1' }),
  ])
})

test('khách tự đặt bàn qua web', async ({ page, browser }) => {
  test.slow()
  const shop = await sampleShop()
  const { code } = await shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
    accepting: true,
    opensAt: 600,
    closesAt: 1320,
    pickup: true,
    delivery: false,
    leadMinutes: 30,
    minTotal: 0,
    freeShipFrom: null,
    checkStock: false,
    booking: true,
    zones: [],
    feeBy: 'ZONE',
    distanceFees: [],
    version: null,
  })
  await page.setViewportSize({ width: 1280, height: 900 })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  const setting = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await shot(page, '18-5-bat-dat-ban', [
    setting.getByRole('switch', { name: /^Nhận đặt bàn/ }),
    setting.getByRole('button', { name: 'Chép' }),
  ])
  await setting.getByRole('button', { name: 'Bỏ qua' }).click()

  const guest = await phonePage(browser)
  await guest.goto(`http://localhost:5174/#shop=${code}`)
  await guest.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
  await guest.getByLabel('Số lượng khách').fill('6')
  await guest.getByRole('button', { name: 'Ngày mai' }).click()
  await guest.getByRole('button', { name: '18:30' }).click()
  await guest.getByLabel('Tên của bạn').fill('Chị Hoa')
  await guest.getByLabel('Số điện thoại').fill('0912 345 678')
  await guest.getByLabel('Ghi chú cho cửa hàng').fill('2 ghế trẻ em')
  await shot(guest, '18-6-khach-tu-dat', [
    guest.getByLabel('Số lượng khách'),
    guest.getByRole('button', { name: '18:30' }),
    guest.getByRole('button', { name: 'Gửi yêu cầu' }),
  ])
  await guest.getByRole('button', { name: 'Gửi yêu cầu' }).click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng xác nhận' })).toBeVisible()

  await page.goto(`/shops/${shop.id}/bookings`)
  const reply = page.getByRole('button', { name: /^Trả lời Chị Hoa/ })
  await expect(reply).toBeVisible()
  await shot(page, '18-7-cho-tra-loi', [
    reply,
    page.getByRole('button', { name: 'Việc khác của Chị Hoa' }),
  ])
  await reply.click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Giữ chỗ' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(guest.getByRole('heading', { name: 'Đã giữ bàn' })).toBeVisible({ timeout: 20_000 })
  await guest.evaluate(() => scrollTo(0, 0))
  await shot(guest, '18-8-khach-thay', [
    guest.getByRole('heading', { name: 'Đã giữ bàn' }),
    guest.getByRole('button', { name: 'Hủy đặt bàn' }),
  ])
})
