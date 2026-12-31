import { randomUUID } from 'node:crypto'
import {
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

test('nhận cọc, trừ vào bill, trả phần dư, đếm khớp', async ({ page }) => {
  const shop = await openForSale('Quán Tiệc Lan')
  const cashier = await hire(shop, 'CASHIER')
  const shift = randomUUID()
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/shifts?view=deposits`)
  await page.getByRole('button', { name: 'Nhận cọc' }).click()
  // Chưa mở ca thì tiền không có chỗ vào.
  await expect(page.getByRole('dialog')).toContainText('Bạn chưa mở ca')
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await cashier('PUT', `${shop.at}/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 })
  await page.reload()

  await page.getByRole('button', { name: 'Nhận cọc' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Nhận cọc' }).click()
  await expect(dialog.getByText('Nhập tên khách')).toBeVisible()
  await dialog.getByLabel(/^Tên khách/).fill('Chị Lan')
  await dialog.getByLabel('Số điện thoại').fill('0901 234 567')
  await dialog.getByLabel(/^Tiền cọc/).fill('300000')
  await dialog.getByLabel('Cọc cho việc gì').fill('Tiệc 20 người')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /^Đã nhận 300\.000/ }).dblclick()
  await expect(dialog).toHaveCount(0)
  await expect(rowOf(page, 'Chị Lan')).toHaveCount(1)
  await expect(rowOf(page, 'Chị Lan')).toContainText('300.000')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  const { session } = await shop.seat(4)
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: /^Thu 200\.000/ }).click()
  await page.getByRole('radio', { name: 'Trừ cọc' }).check()
  await choose(dialog.getByLabel(/^Cọc của/), /^Chị Lan/)
  await expect(dialog).toContainText(/Còn giữ 100\.000/)
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /^Trừ cọc 200\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Thu / })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/shifts?view=deposits`)
  await page.getByRole('button', { name: 'Việc khác của Chị Lan' }).click()
  await expect(page.getByRole('menuitem', { name: 'Giữ cọc' })).toHaveCount(0)
  await page.getByRole('menuitem', { name: 'Trả lại khách' }).click()
  await dialog.getByLabel(/^Lý do/).fill('Tiệc ít người hơn')
  await dialog.getByRole('button', { name: /^Trả 100\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(rowOf(page, 'Chị Lan')).toContainText('Chờ duyệt')
  await page.getByRole('button', { name: 'Chị Lan', exact: true }).click()
  await expect(dialog.getByRole('list', { name: 'Sổ cọc' }).getByRole('listitem')).toHaveCount(3)
  await expectAccessible(page)

  const waiting = await shop.api<{ id: string }[]>('GET', `${shop.at}/cash-approvals`)
  await shop.api('PUT', `${shop.at}/cash-movements/${waiting[0]?.id}/decision`, { approve: true })
  await page.goto(`/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Đóng ca' }).click()
  await dialog.getByLabel('Tiền đếm được').fill('200000')
  await dialog.getByRole('button', { name: /^Đã đếm 200\.000/ }).click()
  await expect(page.getByText('Khớp')).toBeVisible()
  await page.getByText('Xem cách tính').click()
  await expect(page.getByText('Trừ cọc, đã vào két từ trước')).toBeVisible()
})

test('khách đặt bàn đã cọc, không tới, quản lý giữ cọc', async ({ page }) => {
  const shop = await openForSale('Quán Tiệc Tuấn')
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await shop.api('PUT', `${shop.at}/bookings/${randomUUID()}`, {
    guestName: 'Anh Tuấn',
    phone: '0901234567',
    guests: 10,
    startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    minutes: 120,
    tableId: null,
    note: null,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/bookings`)
  await page.getByRole('button', { name: 'Việc khác của Anh Tuấn' }).click()
  await page.getByRole('menuitem', { name: 'Nhận cọc' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Tiền cọc/).fill('500000')
  await dialog.getByRole('button', { name: /^Đã nhận 500\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(rowOf(page, 'Anh Tuấn')).toContainText('Đã cọc')

  await page.goto(`/shops/${shop.id}/shifts?view=deposits`)
  await page.getByRole('button', { name: 'Việc khác của Anh Tuấn' }).click()
  await page.getByRole('menuitem', { name: 'Giữ cọc' }).click()
  await dialog.getByRole('button', { name: /^Giữ 500\.000/ }).click()
  await expect(dialog.getByText('Nhập lý do')).toBeVisible()
  await dialog.getByLabel(/^Lý do/).fill('Khách không tới')
  await dialog.getByRole('button', { name: /^Giữ 500\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(rowOf(page, 'Anh Tuấn')).toContainText('Quán giữ')
})
