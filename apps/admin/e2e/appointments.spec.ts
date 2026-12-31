import { randomUUID } from 'node:crypto'
import { businessDay } from '../src/lib/format'
import {
  act,
  checkout,
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  signIn,
  test,
} from './support'

/** Tiệm tóc có hai dịch vụ, một thợ, và một khách hẹn sau một phút. */
async function openSalon(name: string) {
  const shop = await openForSale(name)
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'SERVICES' })
  const sample = await shop.addItem('Dầu gội', 90_000)
  const service = async (title: string, price: number) => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/items/${id}`, {
      ...sample.body,
      name: title,
      price,
      goods: { unit: 'lần', barcodes: [], service: true },
    })
    return id
  }
  const cut = await service('Cắt tóc', 80_000)
  const wash = await service('Gội đầu', 50_000)
  const hoa = randomUUID()
  await shop.api('PUT', `${shop.at}/workers/${hoa}`, {
    name: 'Hoa',
    active: true,
    commissionPercent: 30,
  })
  const appointment = randomUUID()
  await shop.api('PUT', `${shop.at}/appointments/${appointment}`, {
    guestName: 'Chị Lan',
    phone: '0901234567',
    startsAt: new Date(Date.now() + 60_000).toISOString(),
    minutes: 60,
    workerId: hoa,
    serviceIds: [cut, wash],
  })
  return shop
}

test('thêm thợ, ghi lịch cho ngày mai, trùng thợ thì bị từ chối, hủy phải có lý do', async ({
  page,
}) => {
  const shop = await openSalon('Salon Lịch Hẹn')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/appointments`)
  await expect(page.getByText('Chị Lan').filter({ visible: true })).toBeVisible()
  const sheet = page.getByRole('dialog')
  await act(page, 'Người làm')
  await sheet.getByRole('button', { name: 'Thêm người' }).click()
  await sheet.getByLabel('Tên người thứ 2').fill('Minh')
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Lưu' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Chưa có khách').filter({ visible: true })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await page.getByRole('button', { name: 'Ngày sau' }).click()
  await expect(page.getByText('Ngày này chưa có lịch hẹn.')).toBeVisible()
  const write = page.getByRole('button', { name: 'Ghi lịch', exact: true })
  const save = sheet.getByRole('button', { name: 'Ghi lịch' })
  await write.click()
  await save.click()
  await expect(sheet.getByText('Nhập tên khách')).toBeVisible()
  await expect(sheet.getByText('Chọn giờ hẹn')).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)

  const fill = async (guest: string) => {
    await write.click()
    await sheet.getByLabel('Tên khách').fill(guest)
    await choose(sheet.getByLabel('Giờ', { exact: true }), '14:00')
    await choose(sheet.getByLabel('Người làm'), 'Minh')
    await choose(sheet.getByLabel('Thêm dịch vụ'), 'Cắt tóc')
    await save.dblclick()
  }
  await fill('Anh Tuấn')
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('đến 15:00').filter({ visible: true })).toBeVisible()
  await fill('Chú Hùng')
  await expect(sheet.getByRole('alert')).toContainText('Minh đã có khách')
  await choose(sheet.getByLabel('Người làm'), 'Hoa')
  await save.click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Việc khác của Anh Tuấn' }).click()
  await page.getByRole('menuitem', { name: 'Hủy lịch' }).click()
  await sheet.getByRole('button', { name: 'Hủy lịch' }).click()
  await expect(sheet.getByRole('alert')).toContainText('Chọn lý do')
  await sheet.getByRole('radio', { name: 'Khách hủy' }).check()
  await sheet.getByRole('button', { name: 'Hủy lịch' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Đã hủy').filter({ visible: true })).toBeVisible()
})

test('khách tới, làm xong thì quầy có sẵn dịch vụ, tải lại trang không thêm lần nữa', async ({
  page,
}) => {
  const shop = await openSalon('Salon Cô Ba')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/appointments`)
  await expect(page.getByText('Chị Lan').filter({ visible: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Người làm', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Khách tới Chị Lan' }).dblclick()
  await page.getByRole('link', { name: 'Tính tiền Chị Lan' }).click()
  await expect(page).toHaveURL(/\/counter\?store=[^&]+$/)
  await checkout(page)
  await expect(page.getByLabel('Người làm Cắt tóc')).toHaveText(/Hoa/)
  await expect(page.getByLabel('Người làm Gội đầu')).toHaveText(/Hoa/)
  await page.getByRole('button', { name: /^Thu 130\.000/ }).click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Quầy', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Bỏ Cắt tóc/ })).toHaveCount(0)

  // Lịch đã có đơn: không còn nút tính tiền, chỉ mở được đơn đó.
  await page.goto(`/shops/${shop.id}/appointments`)
  await expect(page.getByText('Đã tính tiền').filter({ visible: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tính tiền Chị Lan' })).toHaveCount(0)
  await expectFilter(page, 'Chưa tính tiền', 0)
  await expectAccessible(page)
  await page.getByRole('link', { name: /^Xem đơn Quầy 1/ }).click()
  await expect(page.getByRole('heading', { name: /^Quầy 1/, level: 1 })).toBeVisible()
})

test('mở hai màn cùng tính tiền một lịch: màn sau bị chặn, nói rõ đơn nào', async ({ page }) => {
  const shop = await openSalon('Salon Hai Quầy')
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/appointments`)
  await page.getByRole('button', { name: 'Khách tới Chị Lan' }).click()
  await page.getByRole('link', { name: 'Tính tiền Chị Lan' }).click()
  const [booked] = (await shop.api('GET', `${shop.at}/appointments?date=${businessDay()}`)) as {
    id: string
  }[]
  const comb = await shop.addItem('Lược', 10_000)
  await shop.api('PUT', `/menu/items/${comb.id}`, {
    ...comb.body,
    version: 0,
    goods: { unit: 'cái', barcodes: [] },
  })
  await shop.api('PUT', `${shop.at}/counter-sales/${randomUUID()}`, {
    appointmentId: booked?.id,
    lines: [{ itemId: comb.id, optionIds: [], quantity: 1 }],
  })
  await checkout(page)
  await page.getByRole('button', { name: /^Thu 130\.000/ }).click()
  await expect(page.getByText(/Lịch này đã tính tiền ở đơn Quầy 1/)).toBeVisible()
})
