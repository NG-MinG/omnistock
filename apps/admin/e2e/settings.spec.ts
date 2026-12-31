import { randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import {
  act,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  inMenu,
  openForSale,
  signIn,
  test,
} from './support'

test('mức chung, mức riêng của cửa hàng, rồi trả về mức chung', async ({ page }) => {
  const shop = await openForSale('Quán Thiết Lập')
  const second = randomUUID()
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings?part=web`)
  const waits = page.getByLabel('Đơn chờ nhận hết hạn sau')
  await expect(waits).toHaveValue('30')

  // Ngoài giới hạn thì không gửi đi được, và nói rõ giới hạn.
  await waits.fill('3')
  await expect(page.getByText('Từ 5 phút tới 120 phút')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lưu thiết lập' })).toHaveCount(0)
  await waits.fill('20')
  await expect(page.getByRole('status').getByText('1 thay đổi')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByText('Đã lưu thiết lập')).toBeVisible()

  await page.getByRole('combobox', { name: 'Áp dụng cho' }).click()
  await page.getByRole('option', { name: 'Chi nhánh 2' }).click()
  await expect(page.getByText('Chỉ áp cho Chi nhánh 2')).toBeVisible()
  await expect(waits).toHaveValue('20')
  await waits.fill('45')
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByRole('button', { name: /^Theo mức chung: 20 phút/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lưu thiết lập' })).toHaveCount(0)

  // Còn dở mà đổi nơi áp dụng thì hỏi; không đồng ý thì ở lại.
  await waits.fill('50')
  await page.getByRole('combobox', { name: 'Áp dụng cho' }).click()
  await page.getByRole('option', { name: 'Mọi cửa hàng' }).click()
  await page
    .getByRole('alertdialog', { name: 'Bỏ 1 thay đổi chưa lưu?' })
    .getByRole('button', { name: 'Ở lại' })
    .click()
  await expect(waits).toHaveValue('50')
  await page.getByRole('button', { name: /^Theo mức chung: 20 phút/ }).click()
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByRole('button', { name: 'Lưu thiết lập' })).toHaveCount(0)
  await expect(waits).toHaveValue('20')
  await page.setViewportSize({ width: 360, height: 780 })
  await expectNoSidewaysScroll(page)

  await page.setViewportSize({ width: 1280, height: 800 })
  // Mức về tiền cũng tìm được (docs/specs/TEN-15).
  await page.getByLabel('Tìm thiết lập').fill('phi dich')
  await expect(page.getByRole('region', { name: 'Tiền và ngày bán' })).toBeVisible()
  await page.getByLabel('Tìm thiết lập').fill('khong co that')
  await expect(page.getByText('Không có thiết lập nào khớp.')).toBeVisible()
  await page.getByLabel('Tìm thiết lập').fill('khach hen')
  await expect(page.getByLabel('Khách hẹn trước tối đa')).toBeVisible()
})

test('tắt phần không dùng thì mục rời khỏi menu; quản lý xem được mà không đổi được', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const shop = await openForSale('Quán Tắt Bớt')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  const nav = page.getByRole('navigation', { name: 'Chính' })
  await expect(nav.getByRole('link', { name: 'Đa kênh' })).toBeVisible()
  await page.getByRole('switch', { name: 'Kênh bán' }).click()
  await page.getByRole('switch', { name: 'Bàn', exact: true }).click()
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  // Khu chỉ còn một trang thì mang tên trang đó.
  await expect(nav.getByRole('link', { name: 'Đa kênh' })).toHaveCount(0)
  await expect(nav.getByRole('link', { name: 'Đơn web' })).toBeVisible()
  await expect(await inMenu(page, 'Bán hàng', 'Đơn hàng')).toBeVisible()
  await expect(await inMenu(page, 'Bán hàng', 'Bàn')).toHaveCount(0)

  await hire(shop, 'MANAGER')
  const manager = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(manager, 'thu.ngan', `/shops/${shop.id}/settings`)
  await expect(manager.getByText('Chỉ chủ quán đổi được', { exact: false })).toBeVisible()
  await expect(manager.getByRole('switch')).toHaveCount(0)
  await expect(manager.getByRole('button', { name: 'Cảnh báo', exact: true })).toHaveCount(0)
  await expectAccessible(manager)
  await manager.context().close()
})

test('người phục vụ vào thẳng mục đầu tiên còn dùng', async ({ page }) => {
  const shop = await openForSale('Quán Không Bàn')
  await hire(shop, 'WAITER')
  await shop.api('PUT', '/settings', {
    storeId: shop.store,
    changes: [{ name: 'SHOW_TABLES', value: 0 }],
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}`)
  await expect(page).toHaveURL(/\/orders/)
})

test('giờ chốt ngày: đổi xong thì mọi màn nói đúng giờ mới', async ({ page }) => {
  const shop = await openForSale('Quán Khuya')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings?part=money`)
  await page.getByRole('button', { name: /^Giờ chốt ngày: 04:00/ }).click()
  await page.getByRole('combobox', { name: 'Ngày mới bắt đầu lúc' }).click()
  await page.getByRole('option', { name: '06:00' }).click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu giờ chốt ngày' }).click()
  await expect(page.getByRole('button', { name: /^Giờ chốt ngày: 06:00/ })).toBeVisible()
  await page.goto(`/shops/${shop.id}/today`)
  await page.getByRole('button', { name: 'Giải thích trang Trong ngày' }).click()
  await expect(page.getByText(/chốt lúc 06:00/)).toBeVisible()
})

test('chi nhỏ trong mức thì khỏi chờ duyệt, quá mức thì chờ', async ({ page, browser }) => {
  const shop = await openForSale('Quán Chi Lặt Vặt')
  const cashier = await hire(shop, 'CASHIER')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings?part=staff`)
  const perShift = page.getByLabel('Tổng khỏi chờ duyệt mỗi ca')
  await expect(perShift).toHaveCount(0)
  await page.getByLabel('Khoản chi khỏi chờ duyệt tới').fill('50000')
  await perShift.fill('60000')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByText('Đã lưu thiết lập')).toBeVisible()

  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const till = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(till, 'thu.ngan', `/shops/${shop.id}/shifts`)
  const spend = async (amount: string, reason: string) => {
    await act(till, 'Chi khác')
    await expect(till.getByText(/^Tiền lấy ra để chi.*Quá 50\.000/)).toBeVisible()
    await till.getByLabel('Số tiền').fill(amount)
    await till.getByLabel('Lý do').fill(reason)
    await till.getByRole('button', { name: /^Ghi chi khác/ }).click()
    await expect(till.getByRole('dialog')).toHaveCount(0)
  }
  await spend('45000', 'Mua đá')
  await expect(till.getByText(/khỏi duyệt/)).toHaveCount(1)
  await spend('20000', 'Mua chanh')
  await expect(till.getByText(/chờ duyệt/)).toHaveCount(1)
  await till.context().close()

  await page.goto(`/shops/${shop.id}/approvals`)
  await expect(page.getByText('Mua chanh')).toBeVisible()
  await expect(page.getByText('Mua đá')).toHaveCount(0)
})

test('hủy trước, duyệt sau: hết giờ chờ thì tự có nút, không được duyệt thì hiện ở Trong ngày', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000)
  const shop = await openForSale('Quán Không Kịp Duyệt')
  await hire(shop, 'CASHIER')
  await shop.api('PUT', '/settings', {
    changes: [
      { name: 'LATE_CANCEL', value: 1 },
      { name: 'LATE_CANCEL_WAIT', value: 1 },
    ],
  })
  const { session } = await shop.seat(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: 'Hủy Phở bò' }).click()
  await page.getByLabel('Số phần hủy').fill('1')
  await page.getByRole('radio', { name: 'Khách đổi ý' }).check()
  await page.getByRole('button', { name: 'Xin hủy 1 phần' }).click()
  await expect(page.getByText(/Chưa ai duyệt thì hủy trước được từ/)).toBeVisible()
  // Không tải lại trang: người đang đứng chờ phải thấy nút tự hiện.
  await page.getByRole('button', { name: /^Hủy trước, duyệt sau/ }).click({ timeout: 80_000 })
  await expect(page.getByRole('button', { name: 'Thu 50.000' })).toBeVisible()

  const owner = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/approvals`)
  await expect(owner.getByText('Đã hủy trước')).toBeVisible()
  await expectAccessible(owner)
  await owner.getByRole('button', { name: /^Không/ }).click()
  await expect(owner.getByText('Không có việc nào đang chờ.')).toBeVisible()
  await owner.goto(`/shops/${shop.id}/today`)
  await expect(owner.getByText(/không được duyệt 50\.000/)).toBeVisible()
  await expectAccessible(owner)
  await owner.context().close()
})

test('mẫu trong trợ lý: xem trước, áp rồi mới đổi', async ({ page }) => {
  const shop = await openForSale('Quán Chọn Mẫu')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  const pick = async (crew: string) => {
    await page.getByRole('button', { name: 'Trợ lý' }).click()
    await page.getByRole('radio', { name: crew }).check()
    await page.getByRole('button', { name: 'Xem thay đổi' }).click()
  }
  await pick('1–3 người')
  await expect(page.getByRole('button', { name: 'Áp dụng 4 mức' })).toBeVisible()
  await expect(
    page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Bếp bấm lúc bắt đầu nấu' }),
  ).toContainText('Tắt')
  await page.getByRole('button', { name: 'Sửa câu trả lời' }).click()

  await page.getByRole('radio', { name: 'Có quản lý trực' }).check()
  await expect(page.getByText(/chưa có quản lý nào/)).toBeVisible()
  await page.getByRole('button', { name: 'Xem thay đổi' }).click()
  await expectAccessible(page)
  await page.getByRole('button', { name: /^Áp dụng/ }).click()
  await expect(page.getByText(/^Đã áp dụng/)).toBeVisible()
  expect(await shop.api('GET', `${shop.at}/rules`)).toMatchObject({
    serveFirst: true,
    closeWhenPaid: false,
    guestInvoiceHours: 0,
  })
  await pick('1–3 người')
  await page.getByRole('button', { name: /^Áp dụng/ }).click()
  await expect(page.getByRole('link', { name: 'Bếp', exact: true })).toHaveCount(0)
})
