import { randomUUID } from 'node:crypto'
import type { Browser, Page } from '@playwright/test'
import {
  changeRole,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

const ORDERING = 'http://localhost:5174'

/** Quán nhận đơn cả ngày, giao 15.000, đủ 200.000 thì miễn phí. */
async function openWebShop(name: string) {
  const shop = await openForSale(name)
  const { code } = await shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
    accepting: true,
    opensAt: 0,
    closesAt: 1440,
    pickup: true,
    delivery: true,
    leadMinutes: 30,
    minTotal: 0,
    freeShipFrom: 200_000,
    checkStock: false,
    booking: false,
    zones: [
      { id: randomUUID(), name: 'Dưới 3 km', fee: 15_000 },
      { id: randomUUID(), name: 'Từ 3 tới 6 km', fee: 25_000 },
    ],
    feeBy: 'ZONE',
    distanceFees: [],
    version: null,
  })
  return { ...shop, code }
}

/** Điện thoại của khách. Hỏng nếu trang vi phạm CSP hoặc có lỗi JavaScript. */
async function phone(browser: Browser, link: string) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } })
  const page = await context.newPage()
  page.on('pageerror', (e) => {
    throw e
  })
  page.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) throw new Error(m.text())
  })
  await page.goto(link)
  return page
}

/** Tới phiếu đặt hàng với hai phở trong giỏ. */
async function toCheckout(guest: Page) {
  await guest.getByRole('button', { name: 'Thêm Phở bò' }).click()
  await guest.getByLabel('Số lượng Phở bò').fill('2')
  await guest.getByLabel('Số lượng Phở bò').press('Enter')
  await guest.getByRole('button', { name: /Xem 2 món đã chọn, 100\.000/ }).click()
  await guest.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  return guest.getByRole('dialog', { name: 'Đặt hàng' })
}

test('giao tận nơi: khách đặt, quán nhận, tài xế giao và nộp tiền', async ({ page, browser }) => {
  // Hai lần chờ trang tự tải lại, mỗi lần tới 15 giây.
  test.setTimeout(60_000)
  const shop = await openWebShop('Quán Giao Nhanh')
  await hire(shop, 'DRIVER')
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const guest = await phone(browser, `${ORDERING}/#shop=${shop.code}`)
  await expect(guest.getByRole('heading', { name: /Quán Giao Nhanh/ })).toBeVisible()
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  const form = await toCheckout(guest)
  await form.getByRole('button', { name: /^Gửi đơn/ }).click()
  await expect(form.getByText('Chọn khu vực giao')).toBeVisible()
  await expectAccessible(guest)
  await form.getByText('Dưới 3 km').click()
  await form.getByLabel('Địa chỉ').fill('12 Nguyễn Trãi, Quận 1')
  await form.getByLabel('Tên của bạn').fill('Chị Hoa')
  await form.getByLabel('Số điện thoại').fill('0912 345 678')
  await expect(form.getByText('115.000').first()).toBeVisible()
  await expectNoSidewaysScroll(guest)
  await form.getByRole('button', { name: /^Gửi đơn 115\.000/ }).dblclick()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toHaveCount(1)
  await expectAccessible(guest)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  const order = rowOf(page, 'Chị Hoa')
  await order.getByRole('button', { name: /^Xem, nhận/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Chị Hoa' })
  await expect(sheet.getByText('12 Nguyễn Trãi, Quận 1')).toBeVisible()
  await expect(sheet.getByRole('link', { name: '0912345678' })).toBeVisible()
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Nhận đơn' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(guest.getByRole('heading', { name: 'Đang chuẩn bị' })).toBeVisible({
    timeout: 15_000,
  })

  const [cooking] = await shop.api<{ id: string }[]>('GET', `${shop.at}/web-orders`)
  const sale = await shop.api<{ lines: { id: string }[] }>(
    'GET',
    `${shop.at}/orders/${cooking?.id}`,
  )
  for (const line of sale.lines) {
    for (const status of ['PREPARING', 'READY']) {
      await shop.api('PUT', `${shop.at}/order-lines/${line.id}/status`, { status })
    }
  }
  await order.getByRole('button', { name: /^Giao đi/ }).click({ timeout: 15_000 })
  const dispatch = page.getByRole('dialog')
  await dispatch.getByRole('radio', { name: 'thu.ngan' }).check()
  await expectAccessible(page)
  await dispatch.getByRole('button', { name: 'Giao đi' }).click()
  await expect(order.getByRole('button', { name: /^Đã giao/ })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  const rider = await (
    await browser.newContext({ viewport: { width: 360, height: 740 } })
  ).newPage()
  await signIn(rider, 'thu.ngan', `http://localhost:5173/shops/${shop.id}/web-orders`)
  await expect(rider.getByRole('heading', { name: 'Chị Hoa' })).toBeVisible()
  await expect(rider.getByRole('link', { name: 'Tiền và ca' })).toHaveCount(0)
  await expectAccessible(rider)
  await expectNoSidewaysScroll(rider)
  await rider.getByRole('button', { name: /^Đã giao, thu 115\.000/ }).click()
  await expect(rider.getByRole('region', { name: /Phải nộp thu ngân/ })).toContainText('115.000')
  await expectAccessible(rider)

  // Đã giao chưa phải là đã thu: khách thấy xong, còn quán vẫn chờ tiền.
  await order.getByRole('button', { name: /^Nhận tiền/ }).click({ timeout: 15_000 })
  const collect = page.getByRole('dialog')
  await expectAccessible(page)
  await collect.getByRole('button', { name: /^Đã nhận 115\.000/ }).dblclick()
  await expect(collect).toHaveCount(0)
  await expect(rowOf(page, 'Chị Hoa')).toHaveCount(0)
  const closed = await shop.api<{ status: string; paid: number }>(
    'GET',
    `${shop.at}/orders/${cooking?.id}`,
  )
  expect(closed).toMatchObject({ status: 'COMPLETED', paid: 115_000 })
  await expect(rider.getByText('Chưa có đơn nào giao cho bạn.')).toBeVisible({ timeout: 15_000 })
})

test('mở trang từ màn hình, khách hẹn giờ đến lấy rồi tự hủy, quán từ chối đơn sau', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Hẹn Giờ')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Mở trang đặt hàng' }).click()
  const setup = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await setup.getByLabel('Từ', { exact: false }).first().fill('00:00')
  await setup.getByLabel('Tới').fill('00:00')
  await setup.getByRole('switch', { name: 'Giao tận nơi' }).check()
  await setup.getByRole('button', { name: 'Mở trang' }).click()
  await expect(setup.getByRole('alert').first()).toBeVisible()
  await setup.getByLabel('Tên khu vực 1').fill('Trong phường')
  await setup.getByLabel('Phí giao khu vực 1').fill('10000')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await setup.getByRole('button', { name: 'Mở trang' }).click()
  await expect(setup).toHaveCount(0)

  const { code } = await shop.api<{ code: string }>('GET', `${shop.at}/web-shop`)
  const guest = await phone(browser, `${ORDERING}/#shop=${code}`)
  let form = await toCheckout(guest)
  const fill = async () => {
    await form.getByText('Đến lấy').click()
    await form.getByLabel('Tên của bạn').fill('Anh Nam')
    await form.getByLabel('Số điện thoại').fill('0987654321')
  }
  await fill()
  await form.getByText('Hẹn giờ').click()
  await form.getByRole('button', { name: 'Ngày mai' }).click()
  await form.getByRole('button', { name: '10:00' }).click()
  await expectAccessible(guest)
  await form.getByRole('button', { name: /^Gửi đơn 100\.000/ }).click()
  await expect(guest.getByText(/^Hẹn 10:00/)).toBeVisible()
  await guest.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await guest.getByRole('button', { name: 'Hủy đơn này' }).click()
  await expect(guest.getByRole('heading', { name: 'Đã hủy' })).toBeVisible()

  await guest.getByRole('button', { name: 'Thực đơn' }).click()
  form = await toCheckout(guest)
  await fill()
  await form.getByRole('button', { name: /^Gửi đơn/ }).click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toBeVisible()

  const order = rowOf(page, 'Anh Nam')
  await order.getByRole('button', { name: /^Xem, nhận/ }).click({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Từ chối' }).click()
  await page.getByRole('radio', { name: 'Hết món' }).check()
  await page.getByRole('button', { name: 'Từ chối đơn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(guest.getByText('Hết món')).toBeVisible({ timeout: 15_000 })

  // Đổi đường dẫn thì trang cũ chết ngay.
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  await page.getByRole('button', { name: 'Đổi đường dẫn' }).click()
  await page
    .getByRole('alertdialog')
    .or(page.getByRole('dialog'))
    .last()
    .getByRole('button', { name: 'Đổi đường dẫn' })
    .click()
  await expect(async () => {
    await guest.reload()
    await expect(guest.getByText('Đường dẫn này không dùng được nữa')).toBeVisible()
  }).toPass()
})

test('phí theo km: quán đặt bậc phí, khách chọn địa chỉ, đơn ghi đúng quãng đường', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000)
  const shop = await openWebShop('Quán Theo Cây Số')
  const { mapProvider } = await shop.api<{ mapProvider?: string }>('GET', `${shop.at}/web-shop`)
  test.skip(!mapProvider, 'API chạy không nối bản đồ: dùng `make run-test`')

  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  const setup = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await setup.getByRole('radio', { name: 'Theo km' }).check()
  await setup.getByRole('button', { name: 'Lưu' }).click()
  await expect(setup.getByText('Chọn vị trí cửa hàng từ gợi ý').first()).toBeVisible()
  await setup.getByLabel('Vị trí cửa hàng').fill('227 Nguyễn Văn Cừ')
  await page.getByRole('option', { name: /^227 Đường Nguyễn Văn Cừ/ }).click()
  await expect(setup.getByRole('button', { name: 'Đổi vị trí' })).toBeVisible()
  await setup.getByLabel('Bậc 1, tới bao nhiêu km').fill('3')
  await setup.getByLabel('Bậc 1, phí giao').fill('18000')
  await setup.getByLabel('Thử một địa chỉ').fill('Võ Văn Ngân')
  await page.getByRole('option', { name: /^1 Đường Võ Văn Ngân/ }).click()
  await expect(setup.getByText('9,0 km, không giao')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await setup.getByRole('button', { name: 'Lưu' }).click()
  await expect(setup).toHaveCount(0)

  const guest = await phone(browser, `${ORDERING}/#shop=${shop.code}`)
  const form = await toCheckout(guest)
  await form.getByRole('button', { name: /^Gửi đơn/ }).click()
  await expect(form.getByText('Tìm rồi chọn một địa chỉ gợi ý')).toBeVisible()
  await form.getByLabel('Địa chỉ giao').fill('Nguyễn Văn Cừ')
  await expect(form.getByRole('list', { name: 'Gợi ý địa chỉ' })).toBeVisible()
  // Hai cửa chợ chung một địa chỉ: phải thấy tên mới phân biệt được.
  await expect(
    form.getByRole('button', { name: /^Cửa Đông - Chợ Bến Thành, Phường/ }),
  ).toBeVisible()
  await expect(form.getByRole('button', { name: /^Cửa Nam - Chợ Bến Thành, Phường/ })).toBeVisible()
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  // Xa hơn bậc cuối thì nói ngay, và chọn lại được.
  await form.getByRole('button', { name: /Võ Văn Ngân/ }).click()
  await expect(form.getByText(/^Cửa hàng chỉ giao trong 3 km/)).toBeVisible()
  await form.getByLabel('Địa chỉ giao').fill('227 Nguyễn Văn Cừ')
  await form.getByRole('button', { name: /^227 Đường Nguyễn Văn Cừ/ }).click()
  await expect(form.getByText('2,4 km, 18.000')).toBeVisible()
  await form.getByLabel('Số nhà, hẻm, tầng').fill('Hẻm 5, tầng 2')
  await form.getByLabel('Tên của bạn').fill('Chị Hoa')
  await form.getByLabel('Số điện thoại').fill('0912 345 678')
  await expectAccessible(guest)
  await form.getByRole('button', { name: /^Gửi đơn 118\.000/ }).click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toBeVisible()

  await rowOf(page, 'Chị Hoa')
    .getByRole('button', { name: /^Xem, nhận/ })
    .click({ timeout: 15_000 })
  const sheet = page.getByRole('dialog', { name: 'Chị Hoa' })
  await expect(sheet.getByText('Khách ghi thêm: Hẻm 5, tầng 2')).toBeVisible()
  await expect(sheet.getByText('2,4 km', { exact: true })).toBeVisible()
  await expect(sheet.getByText('118.000').first()).toBeVisible()
})

test('bản đồ hỏng thì khách vẫn đặt được bằng khu vực, chữ đã gõ còn nguyên', async ({
  browser,
}) => {
  const shop = await openWebShop('Quán Mất Bản Đồ')
  type Shop = { mapProvider?: string; version: number; settings: Record<string, unknown> }
  const now = await shop.api<Shop>('GET', `${shop.at}/web-shop`)
  test.skip(!now.mapProvider, 'API chạy không nối bản đồ: dùng `make run-test`')
  await shop.api('PUT', `${shop.at}/web-shop`, {
    ...now.settings,
    feeBy: 'DISTANCE',
    place: {
      label: '1 Lê Lợi',
      region: 'Thành phố Hồ Chí Minh',
      latitude: 10_776_900,
      longitude: 106_700_000,
    },
    distanceFees: [{ km: 3, fee: 18_000 }],
    version: now.version,
  })
  const guest = await phone(browser, `${ORDERING}/#shop=${shop.code}`)
  const form = await toCheckout(guest)
  await form.getByLabel('Địa chỉ giao').fill('12 ngõ hỏng')
  await expect(form.getByText('Chưa đo được quãng đường. Bạn chọn khu vực giúp nhé.')).toBeVisible()
  await expect(form.getByLabel('Địa chỉ')).toHaveValue('12 ngõ hỏng')
  await form.getByText('Dưới 3 km').click()
  await form.getByLabel('Tên của bạn').fill('Anh Nam')
  await form.getByLabel('Số điện thoại').fill('0987654321')
  await expectAccessible(guest)
  await form.getByRole('button', { name: /^Gửi đơn 115\.000/ }).click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toBeVisible()
  const [order] = await shop.api<{ zone: string }[]>('GET', `${shop.at}/web-orders`)
  expect(order?.zone).toBe('Dưới 3 km, chưa đo được quãng đường')
})

test('phục vụ xem được đơn web nhưng không thu tiền, không cài trang', async ({ page }) => {
  const shop = await openWebShop('Quán Phục Vụ')
  await hire(shop, 'CASHIER')
  await changeRole(shop, 'WAITER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/web-orders`)
  await expect(page.getByText('Chưa có đơn web nào.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Trang đặt hàng' })).toHaveCount(0)
})

test('khách tự đặt bàn, quán trả lời, khách trả lại chỗ', async ({ page, browser }) => {
  const shop = await openForSale('Quán Giữ Chỗ')
  const { code } = await shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
    accepting: false,
    opensAt: 0,
    closesAt: 1440,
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
  const guest = await phone(browser, `${ORDERING}/#shop=${code}`)
  await guest.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
  await guest.getByLabel('Số lượng khách').fill('6')
  await guest.getByRole('button', { name: 'Gửi yêu cầu' }).click()
  await expect(guest.getByText('Chọn giờ tới')).toBeVisible()
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await guest.getByRole('button', { name: 'Ngày mai' }).click()
  await guest.getByRole('button', { name: '18:30' }).click()
  await guest.getByLabel('Tên của bạn').fill('Chị Hoa')
  await guest.getByLabel('Số điện thoại').fill('0912 345 678')
  await guest.getByRole('button', { name: 'Gửi yêu cầu' }).dblclick()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng xác nhận' })).toHaveCount(1)
  await expectAccessible(guest)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/bookings`)
  await rowOf(page, 'Chị Hoa')
    .getByRole('button', { name: /^Trả lời/ })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Khách tự đặt bàn' })
  await expect(sheet.getByLabel('Số khách')).toHaveValue('6')
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Giữ chỗ' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(rowOf(page, 'Chị Hoa')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ngày sau' }).click()
  await expect(rowOf(page, 'Chị Hoa')).toHaveCount(1)

  await expect(guest.getByRole('heading', { name: 'Đã giữ bàn' })).toBeVisible({ timeout: 20_000 })
  await guest.getByRole('button', { name: 'Hủy đặt bàn' }).click()
  await guest.getByRole('button', { name: 'Hủy lần đặt này' }).click()
  await expect(guest.getByText('Đã hủy')).toBeVisible()
  await page.reload()
  await expect(rowOf(page, 'Chị Hoa')).toContainText('Đã hủy')
})
