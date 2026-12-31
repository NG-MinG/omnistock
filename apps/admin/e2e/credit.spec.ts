import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import {
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

const field = (page: Page, label: string | RegExp) => page.getByRole('dialog').getByLabel(label)

async function pick(page: Page, typed: string, name: string) {
  await field(page, 'Khách').fill(typed)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click()
}

test('thêm khách, ghi nợ bill, thu nợ trong ca, đếm khớp', async ({ page, browser }) => {
  const shop = await openForSale('Quán Ghi Nợ')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 100_000,
  })
  const { session } = await shop.seat(4)

  const boss = await (
    await browser.newContext(page.viewportSize() ? { viewport: page.viewportSize() } : {})
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/customers`)
  await boss.getByRole('button', { name: 'Thêm khách' }).first().click()
  await boss.getByRole('button', { name: 'Lưu khách' }).click()
  await expect(boss.getByText('Nhập tên khách')).toBeVisible()
  await field(boss, /^Tên/).fill('Chú Hùng')
  await field(boss, 'Số điện thoại').fill('0901 234 567')
  await field(boss, 'Được nợ tối đa').fill('150000')
  await expectAccessible(boss)
  await boss.getByRole('button', { name: 'Lưu khách' }).click()
  await expect(rowOf(boss, 'Chú Hùng')).toContainText('Hết nợ')

  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: /^Thu 200\.000/ }).click()
  await page.getByRole('radio', { name: 'Ghi nợ' }).check()
  await page.getByRole('button', { name: /^Ghi nợ 200\.000/ }).click()
  await expect(page.getByText('Chọn khách ghi nợ')).toBeVisible()
  await pick(page, '0901234', 'Chú Hùng')
  await expect(page.getByRole('dialog')).toContainText('•••567')
  await expect(page.getByRole('dialog')).not.toContainText('0901')
  await page.getByRole('button', { name: /^Ghi nợ 200\.000/ }).click()
  await expect(page.getByText(/chỉ được nợ thêm 150\.000/)).toBeVisible()
  await field(page, 'Số tiền ghi nợ').fill('150000')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: /^Ghi nợ 150\.000/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Ghi nợ Chú Hùng')).toBeVisible()
  // Phần còn lại trả tiền mặt.
  await page.getByRole('button', { name: /^Thu 50\.000/ }).click()
  await page.getByRole('button', { name: /^Đã nhận 50\.000/ }).click()
  await expect(page.getByRole('button', { name: /^Thu / })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Các lần thu' }).getByRole('listitem')).toHaveCount(
    2,
  )

  await page.goto(`/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Thu nợ' }).click()
  await pick(page, 'hung', 'Chú Hùng')
  await field(page, /^Số tiền khách trả/).fill('100000')
  await expect(page.getByText(/^Còn nợ 50\.000/)).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: /^Đã nhận 100\.000/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('main').getByText('Chú Hùng')).toBeVisible()
  // 100.000 đầu ca + 50.000 tiền mặt + 100.000 thu nợ.
  await page.getByRole('button', { name: 'Đóng ca' }).click()
  await field(page, 'Tiền đếm được').fill('250000')
  await page.getByRole('button', { name: /^Đã đếm 250\.000/ }).click()
  await expect(page.getByText('Khớp', { exact: true })).toBeVisible()
  await page.getByText('Xem cách tính').click()
  await expect(page.getByText('Khách trả nợ')).toBeVisible()
  await expect(page.getByText('Khách ghi nợ, không tính vào két')).toBeVisible()

  await boss.reload()
  await expectFilter(boss, 'Đang nợ', 1)
  await rowOf(boss, 'Chú Hùng').getByRole('button', { name: 'Chú Hùng' }).click()
  const book = boss.getByRole('dialog')
  await expect(book.getByText('Nợ 50.000').first()).toBeVisible()
  await expect(book.getByRole('listitem')).toHaveCount(2)
  await expectAccessible(boss)
  await inSheet(boss, 'Điều chỉnh nợ')
  await boss.getByLabel(/^Số nợ đúng/).fill('0')
  await boss.getByLabel(/^Lý do/).fill('Bỏ cho khách quen')
  await boss.getByRole('button', { name: 'Ghi điều chỉnh' }).click()
  await expect(book.getByText('Hết nợ').first()).toBeVisible()
  await inSheet(boss, 'Xóa thông tin khách')
  await boss.getByRole('button', { name: 'Xóa thông tin', exact: true }).click()
  await expect(boss.getByText('Chưa có khách nào.')).toBeVisible()
  await boss.close()
})

/** Việc nằm trong "…" của phiếu đang mở. */
async function inSheet(page: Page, name: string) {
  await page.getByRole('dialog').getByRole('button', { name: 'Việc khác' }).click()
  await page.getByRole('menuitem', { name }).click()
}

test('hoàn bill ghi nợ: trừ nợ, không đưa tiền mặt; thu ngân không mở được danh sách khách', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Hoàn Nợ')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const customer = randomUUID()
  await shop.api('PUT', `/customers/${customer}`, {
    name: 'Chị Mai',
    phone: null,
    marketing: false,
    creditLimit: 500_000,
    creditDays: 30,
    version: null,
  })
  const { session, orderId } = await shop.seat(2)
  await cashier('PUT', `${shop.at}/orders/${orderId}/credits/${randomUUID()}`, {
    customerId: customer,
    amount: 100_000,
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/customers`)
  await expect(page.getByText(/không có quyền/)).toBeVisible()
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: 'Hoàn tiền' }).click()
  await expect(page.getByText(/trừ vào nợ của Chị Mai/)).toBeVisible()
  await field(page, 'Số tiền hoàn').fill('40000')
  await field(page, /^Lý do/).fill('Món nguội')
  await page.getByRole('button', { name: /^Xin hoàn 40\.000/ }).click()
  await expect(page.getByText(/Trừ nợ 40\.000.*chờ duyệt/)).toBeVisible()

  const boss = await (await browser.newContext()).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/approvals`)
  await expect(boss.getByText(/^Trừ nợ 40\.000/)).toBeVisible()
  await expect(boss.getByText(/^Tiền mặt 0/)).toBeVisible()
  await expectAccessible(boss)
  await boss.getByRole('button', { name: /^Duyệt 40\.000/ }).click()
  await expect(boss.getByText('Không có việc nào đang chờ.')).toBeVisible()
  await boss.goto(`/shops/${shop.id}/customers`)
  await expect(rowOf(boss, 'Chị Mai')).toContainText('60.000')
  await boss.close()
})
