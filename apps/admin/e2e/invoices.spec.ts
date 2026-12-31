import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  holdPrint,
  openForSale,
  type Shop,
  signIn,
  test,
} from './support'

const ORDERING = 'http://localhost:5174'
type Selling = Awaited<ReturnType<typeof openForSale>>

async function paidOrder(shop: Selling, cashier: Shop['api'], quantity = 1) {
  const { orderId } = await shop.order(quantity)
  await cashier('PUT', `${shop.at}/orders/${orderId}/payments/${randomUUID()}`, {
    method: 'CASH',
    amount: 50_000 * quantity,
    tendered: 50_000 * quantity,
  })
  await shop.api('PUT', `${shop.at}/takeaways/${orderId}/handed-over`)
  return orderId
}

async function selling(name: string) {
  const shop = await openForSale(name)
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  return { shop, cashier }
}

const allowGuests = (shop: Selling) =>
  shop.api('PUT', '/settings', { changes: [{ name: 'INVOICE_BY_GUEST', value: 1 }] })

async function fill(page: Page, name: string) {
  await page.getByLabel('Mã số thuế').fill('0312345678')
  await page.getByLabel('Tên đơn vị').fill(name)
  await page.getByLabel('Địa chỉ').fill('9 Hai Bà Trưng, Quận 1')
}

test('thu ngân ghi yêu cầu; chủ quán ghi số, đính chính, tải bảng kê', async ({
  page,
  browser,
}) => {
  const { shop, cashier } = await selling('Quán Hóa Đơn')
  const orderId = await paidOrder(shop, cashier, 2)
  await paidOrder(shop, cashier)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await page.getByRole('button', { name: 'Lấy hóa đơn' }).click()
  const sheet = page.getByRole('dialog', { name: 'Lấy hóa đơn' })
  await sheet.getByRole('button', { name: 'Ghi yêu cầu' }).click()
  await expect(sheet.getByText('Nhập mã số thuế')).toBeVisible()
  await fill(page, '=Công ty Hoa Sen')
  await sheet.getByRole('button', { name: 'Ghi yêu cầu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const row = page.getByRole('region', { name: 'Hóa đơn' })
  await expect(row).toContainText('Chờ xuất')
  await expect(page.getByRole('button', { name: 'Lấy hóa đơn' })).toHaveCount(0)
  await row.getByRole('button').click()
  await expect(page.getByRole('dialog').getByText('100.000')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ghi số hóa đơn' })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/invoices`)
  await expect(page.getByText('Bạn không có quyền xem phần này')).toBeVisible()

  const owner = await (
    await browser.newContext({ viewport: page.viewportSize(), baseURL: 'http://localhost:5173' })
  ).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/invoices`)
  const buyer = owner.getByRole('button', { name: '=Công ty Hoa Sen' })
  await expect(buyer).toBeVisible()
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)
  await buyer.click()
  await owner.getByRole('button', { name: 'Ghi số hóa đơn' }).click()
  const dialog = owner.getByRole('dialog')
  await dialog.getByLabel('Ký hiệu').fill('1c26taa')
  await dialog.getByPlaceholder('00000125').fill('126')
  await dialog.getByRole('button', { name: 'Ghi số' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(owner.getByText('Không có đơn nào chờ xuất.')).toBeVisible()

  await owner.getByRole('button', { name: /^Đã ghi số/ }).click()
  await expect(owner.getByText('1C26TAA 00000126').filter({ visible: true })).toBeVisible()
  await buyer.click()
  await inDialog(owner, 'Đính chính số hóa đơn')
  await dialog.getByPlaceholder('00000125').fill('127')
  await dialog.getByRole('button', { name: 'Ghi đính chính' }).click()
  await expect(dialog.getByText('Ghi lý do đính chính')).toBeVisible()
  await dialog.getByLabel('Lý do').fill('Gõ nhầm số')
  await dialog.getByRole('button', { name: 'Ghi đính chính' }).click()
  await expect(dialog).toHaveCount(0)
  await buyer.click()
  await expect(dialog.getByText('1C26TAA 00000126')).toBeVisible()
  await expect(dialog.getByText('Đính chính: Gõ nhầm số')).toBeVisible()
  await owner.keyboard.press('Escape')

  const saved = owner.waitForEvent('download')
  await owner.getByRole('button', { name: 'Tải bảng kê (CSV)' }).click()
  const csv = await readFile(await (await saved).path(), 'utf8')
  expect(csv).toContain(`"'=Công ty Hoa Sen"`)
  expect(csv).toContain('"00000127"')

  await owner.getByRole('button', { name: /^Chưa có hóa đơn/ }).click()
  await owner.getByRole('link', { name: /^Mang đi 2/ }).click()
  await owner.waitForURL('**/orders/**')
  await owner.goto(`/shops/${shop.id}/today`)
  await owner.getByRole('link', { name: '1 chưa có hóa đơn' }).click()
  await owner.waitForURL(/invoices\?.*view=missing/)
  await owner.context().close()
})

/** Nút "…" trong hộp thoại; `act` chỉ dùng cho nút trên trang. */
async function inDialog(page: Page, name: string) {
  await page.getByRole('dialog').getByRole('button', { name: 'Việc khác' }).click()
  await page.getByRole('menuitem', { name }).click()
}

test('khách quét mã trên phiếu, tự điền; mở lại không thấy thông tin đã điền', async ({
  page,
  browser,
}) => {
  const { shop, cashier } = await selling('Quán Khách Tự Điền')
  const { orderId } = await shop.order(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${orderId}`)
  const print = page.getByRole('button', { name: /^In (tạm tính|lại)/ })
  const paper = page.locator('.slip-room')
  await expect(print).toBeVisible()
  await holdPrint(page)
  await print.click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await expect(paper.locator('.slip-qr')).toHaveCount(0)
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  await expect(paper).toHaveCount(0)

  await allowGuests(shop)
  await holdPrint(page)
  await print.click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await expect(paper.locator('.slip-qr')).toContainText('24 giờ')

  const { code } = await cashier<{ code: string }>(
    'PUT',
    `${shop.at}/orders/${orderId}/invoice-code`,
  )
  const phone = await (
    await browser.newContext({ viewport: { width: 360, height: 740 } })
  ).newPage()
  phone.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) throw new Error(m.text())
  })
  await phone.goto(`${ORDERING}/#bill=${code}`)
  await expect(phone.getByRole('heading', { name: 'Quán Khách Tự Điền' })).toBeVisible()
  await expectAccessible(phone)
  await expectNoSidewaysScroll(phone)
  await phone.getByRole('button', { name: 'Gửi cho cửa hàng' }).click()
  await expect(phone.getByText('Nhập tên đơn vị')).toBeVisible()
  await fill(phone, 'Công ty Hoa Sen')

  // Mất mạng thì chữ đã gõ còn nguyên.
  await phone.route('**/public/invoice', (route) => route.abort())
  await phone.getByRole('button', { name: 'Gửi cho cửa hàng' }).click()
  await expect(phone.getByRole('alert')).toBeVisible()
  await expect(phone.getByLabel('Tên đơn vị')).toHaveValue('Công ty Hoa Sen')
  await phone.unroute('**/public/invoice')
  await phone.getByRole('button', { name: 'Gửi cho cửa hàng' }).click()
  await expect(phone.getByText('Đã gửi cho cửa hàng')).toBeVisible()

  const other = await (await browser.newContext()).newPage()
  await other.goto(`${ORDERING}/#bill=${code}`)
  await expect(other.getByText('Bill này đã có thông tin hóa đơn')).toBeVisible()
  await expect(other.getByText('Hoa Sen')).toHaveCount(0)
  await phone.reload()
  await phone.getByRole('button', { name: 'Điền lại' }).click()
  await expect(phone.getByLabel('Tên đơn vị')).toHaveValue('')

  // Chưa trả tiền thì chưa vào danh sách chờ xuất.
  await page.goto(`/shops/${shop.id}/invoices`)
  await expect(page.getByText('Chưa bán đơn nào trong khoảng này.')).toBeVisible()
  await cashier('PUT', `${shop.at}/orders/${orderId}/payments/${randomUUID()}`, {
    method: 'CASH',
    amount: 50_000,
    tendered: 50_000,
  })
  await shop.api('PUT', `${shop.at}/takeaways/${orderId}/handed-over`)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Công ty Hoa Sen' })).toBeVisible()
  await page.goto(`/shops/${shop.id}/orders/${orderId}`)
  await act(page, 'In phiếu thanh toán')
  await Promise.all([phone.context().close(), other.context().close()])
})
