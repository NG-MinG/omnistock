import { randomUUID } from 'node:crypto'
import {
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  signIn,
  test,
} from './support'

/** Quán có một bàn trống và một khách đặt bàn đó, sắp tới. */
async function openWithBooking(name: string) {
  const shop = await openForSale(name)
  const table = randomUUID()
  await shop.api('PUT', `${shop.at}/tables/${table}`, {
    area: 'Sân',
    name: 'Bàn sân',
    position: 9,
    active: true,
  })
  const booking = randomUUID()
  await shop.api('PUT', `${shop.at}/bookings/${booking}`, {
    guestName: 'Chị Lan',
    phone: '0901234567',
    guests: 4,
    startsAt: new Date(Date.now() + 60_000).toISOString(),
    minutes: 120,
    tableId: table,
  })
  return { ...shop, table, booking }
}

test('ghi khách đặt cho ngày mai, trùng bàn thì bị từ chối, hủy phải có lý do', async ({
  page,
}) => {
  const shop = await openWithBooking('Quán Đặt Bàn')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/bookings`)
  await expect(page.getByText('Chị Lan').filter({ visible: true })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Ngày sau' }).click()
  await expect(page.getByText('Ngày này chưa có khách đặt.')).toBeVisible()

  const sheet = page.getByRole('dialog')
  const fill = async (guest: string) => {
    await page.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
    await sheet.getByLabel('Tên khách').fill(guest)
    await choose(sheet.getByLabel('Giờ', { exact: true }), '19:00')
    await choose(sheet.getByLabel('Bàn', { exact: true }), 'Bàn sân')
    await sheet.getByRole('button', { name: 'Giữ chỗ' }).dblclick()
  }
  await page.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
  await sheet.getByRole('button', { name: 'Giữ chỗ' }).click()
  await expect(sheet.getByText('Nhập tên khách')).toBeVisible()
  await expect(sheet.getByText('Chọn giờ tới')).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)

  await fill('Anh Tuấn')
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('19:00').filter({ visible: true })).toBeVisible()
  await fill('Chú Hùng')
  await expect(sheet.getByRole('alert')).toContainText('Bàn sân đã có khách đặt')
  await choose(sheet.getByLabel('Bàn', { exact: true }), 'Chọn sau')
  await sheet.getByRole('button', { name: 'Giữ chỗ' }).click()
  await expect(sheet).toHaveCount(0)

  // Quán khuya: khách hẹn 00:30 vẫn nằm trong danh sách của tối hôm đó.
  await page.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
  await sheet.getByLabel('Tên khách').fill('Anh Khuya')
  await choose(sheet.getByLabel('Giờ', { exact: true }), /^00:30 \(/)
  await sheet.getByRole('button', { name: 'Giữ chỗ' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Anh Khuya', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(page.getByText('00:30').filter({ visible: true })).toBeVisible()

  await page.getByRole('button', { name: 'Việc khác của Anh Tuấn' }).click()
  await page.getByRole('menuitem', { name: 'Hủy đặt bàn' }).click()
  await sheet.getByRole('button', { name: 'Hủy đặt bàn' }).click()
  await expect(sheet.getByRole('alert')).toContainText('Chọn lý do')
  await sheet.getByRole('radio', { name: 'Khách hủy' }).check()
  await sheet.getByRole('button', { name: 'Hủy đặt bàn' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Đã hủy').filter({ visible: true })).toBeVisible()
})

test('phục vụ thấy bàn giữ chỗ trên sơ đồ, nhận khách đặt, không thấy số điện thoại', async ({
  page,
}) => {
  const shop = await openWithBooking('Quán Nhận Khách')
  await hire(shop, 'WAITER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/bookings`)
  await expect(page.getByText('Chị Lan').filter({ visible: true })).toBeVisible()
  await expect(page.getByText('0901234567')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Đặt bàn', exact: true })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/tables`)
  const tile = page.getByRole('button', { name: /^Bàn sân.*Chị Lan/ })
  await tile.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Mở Bàn sân' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Chọn khách vừa ngồi')
  await expectAccessible(page)
  await dialog.getByRole('radio', { name: 'Khách đặt, 4 người' }).check()
  await dialog.getByRole('button', { name: 'Mở Bàn sân' }).dblclick()
  await page.waitForURL(/\/tables\/[\w-]{36}/)
  const today = await shop.api<{ status: string; sessionId: string }[]>(
    'GET',
    `${shop.at}/bookings?date=${new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10)}`,
  )
  expect(today).toMatchObject([{ status: 'SEATED' }])
  expect(page.url()).toContain(today[0]?.sessionId)
})

test('nhận khách từ lịch vào bàn khác với bàn đã giữ', async ({ page }) => {
  const shop = await openWithBooking('Quán Đổi Bàn')
  await shop.api('PUT', `${shop.at}/sessions/${randomUUID()}`, { tableId: shop.table })
  await shop.api('PUT', `${shop.at}/tables/${randomUUID()}`, {
    area: 'Sân',
    name: 'Bàn cây',
    position: 10,
    active: true,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/bookings`)
  await page.getByRole('button', { name: 'Nhận khách Chị Lan' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Bàn sân đang có khách/)).toBeVisible()
  await choose(dialog.getByLabel('Bàn', { exact: true }), 'Bàn cây')
  await dialog.getByRole('button', { name: 'Mở Bàn cây' }).click()
  await page.waitForURL(/\/tables\/[\w-]{36}/)
})

test('lỡ mở bàn mà quên chọn khách đặt: gắn lần đặt vào đúng bàn đang mở', async ({ page }) => {
  const shop = await openWithBooking('Quán Quên Nhận')
  const session = randomUUID()
  await shop.api('PUT', `${shop.at}/sessions/${session}`, { tableId: shop.table })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/bookings`)
  await page.getByRole('button', { name: 'Nhận khách Chị Lan' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Bàn sân đang có khách/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Mở bàn' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Chọn một bàn')
  await choose(dialog.getByLabel('Bàn', { exact: true }), 'Bàn sân')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: 'Gắn vào Bàn sân' }).dblclick()
  await page.waitForURL(new RegExp(`/tables/${session}`))
})
