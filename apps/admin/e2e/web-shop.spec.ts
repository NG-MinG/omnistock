import { randomUUID } from 'node:crypto'
import type { Browser, Page } from '@playwright/test'
import {
  changeRole,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  openWebShop,
  rowOf,
  signIn,
  test,
} from './support'

const ORDERING = 'http://localhost:5174'

async function openShopOnline(name: string) {
  const shop = await openForSale(name)
  return { ...shop, ...(await openWebShop(shop)) }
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

/** Tới phiếu đặt hàng với hai hàng trong giỏ. */
async function toCheckout(guest: Page) {
  await guest.getByRole('button', { name: 'Thêm Nước rửa chén' }).click()
  await guest.getByLabel('Số lượng Nước rửa chén').fill('2')
  await guest.getByLabel('Số lượng Nước rửa chén').press('Enter')
  await guest.getByRole('button', { name: /Xem 2 hàng đã chọn, 100\.000/ }).click()
  await guest.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  return guest.getByRole('dialog', { name: 'Đặt hàng' })
}

test('giao tận nơi: khách đặt, quán nhận, tài xế giao và nộp tiền', async ({ page, browser }) => {
  // Hai lần chờ trang tự tải lại, mỗi lần tới 15 giây.
  test.setTimeout(60_000)
  const shop = await openShopOnline('Quán Giao Nhanh')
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

  await guest.getByRole('button', { name: 'Hàng hóa' }).click()
  form = await toCheckout(guest)
  await fill()
  await form.getByRole('button', { name: /^Gửi đơn/ }).click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toBeVisible()

  const order = rowOf(page, 'Anh Nam')
  await order.getByRole('button', { name: /^Xem, nhận/ }).click({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Từ chối' }).click()
  await page.getByRole('radio', { name: 'Hết hàng' }).check()
  await page.getByRole('button', { name: 'Từ chối đơn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(guest.getByText('Hết hàng')).toBeVisible({ timeout: 15_000 })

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
  const shop = await openShopOnline('Quán Theo Cây Số')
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
  const shop = await openShopOnline('Quán Mất Bản Đồ')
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

test('nhân viên bán hàng xem được đơn web nhưng không thu tiền, không cài trang', async ({
  page,
}) => {
  const shop = await openShopOnline('Quán Phục Vụ')
  await hire(shop, 'CASHIER')
  await changeRole(shop, 'SELLER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/web-orders`)
  await expect(page.getByText('Chưa có đơn web nào.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Trang đặt hàng' })).toHaveCount(0)
})

test('đường dẫn đăng Facebook: mở đúng hàng, giá Facebook, đơn mang kênh Facebook', async ({
  page,
  browser,
}) => {
  const shop = await openShopOnline('Quán Bán Facebook')
  const menu = await shop.api<{ categories: { items: { id: string; name: string }[] }[] }>(
    'GET',
    `${shop.at}/menu`,
  )
  const soap =
    menu.categories.flatMap((c) => c.items).find((i) => i.name === 'Nước rửa chén')?.id ?? ''
  await shop.api('PUT', `/menu/items/${soap}/channel-prices/FACEBOOK`, { price: 60_000 })

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  const setup = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await setup.getByRole('radio', { name: 'Facebook' }).check()
  await choose(setup.getByLabel('Mở sẵn'), 'Nước rửa chén')
  await expectAccessible(page)
  await setup.getByRole('button', { name: 'Chép' }).click()
  await expect(page.getByText('Đã chép đường dẫn')).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toBe(`${ORDERING}/s/${shop.code}?from=facebook&item=${soap}`)

  // Máy của Facebook đọc trang này mà không chạy script.
  const card = await (await page.request.get(link)).text()
  expect(card).toContain('property="og:title" content="Nước rửa chén')
  expect(card).toContain('60.000')
  expect(card).not.toContain('<script')

  // Facebook tự gắn thêm tham số vào đường dẫn khi người dùng bấm.
  const guest = await phone(browser, `${link}&fbclid=la`)
  const dish = guest.getByRole('dialog', { name: 'Nước rửa chén' })
  await expect(dish).toContainText('60.000')
  await expectAccessible(guest)
  await dish.getByRole('button', { name: /^Thêm/ }).last().click()
  await guest.getByRole('button', { name: /^Xem 1 hàng đã chọn, 60\.000/ }).click()
  await guest.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  const form = guest.getByRole('dialog', { name: 'Đặt hàng' })
  await form.getByText('Đến lấy').click()
  await form.getByLabel('Tên của bạn').fill('Chị Hoa')
  await form.getByLabel('Số điện thoại').fill('0912 345 678')
  await form.getByRole('button', { name: /^Gửi đơn 60\.000/ }).click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toBeVisible()
  const [order] = await shop.api<{ channel: string; typed: boolean; total: number }[]>(
    'GET',
    `${shop.at}/web-orders`,
  )
  expect(order).toMatchObject({ channel: 'FACEBOOK', typed: false, total: 60_000 })

  // Món trong bài đăng cũ đã hết: khách vẫn vào được trang và biết vì sao.
  await shop.api('PUT', `${shop.at}/menu/items/${soap}/sold-out`, { soldOut: true })
  const late = await phone(browser, link)
  await expect(late.getByText('Nước rửa chén vừa hết, mời bạn xem thứ khác.')).toBeVisible()
  await expectAccessible(late)
})

test('nhân viên nhập đơn khách chốt trong Zalo, chép tin nhắn trả lời khách', async ({ page }) => {
  const shop = await openShopOnline('Quán Chốt Zalo')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Nhập đơn', exact: true }).click()
  await page.getByRole('button', { name: /^Nước rửa chén/ }).click()
  await page.getByRole('button', { name: /^Nước rửa chén/ }).click()
  const bar = page.getByRole('button', { name: /^Hàng đã chọn/ })
  if (await bar.isVisible()) await bar.click()
  await page.getByRole('radio', { name: 'Zalo' }).check()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  const save = page.getByRole('button', { name: /^Lưu đơn/ })
  await save.click()
  const box = page.getByRole('dialog', { name: 'Người nhận' })
  await box.getByRole('button', { name: 'Xong' }).click()
  await expect(box.getByText('Nhập tên khách')).toBeVisible()
  await expect(box.getByText('Nhập địa chỉ giao')).toBeVisible()
  await expectAccessible(page)
  await box.getByLabel('Tên khách').fill('Cô Sáu')
  await box.getByLabel('Số điện thoại').fill('0912 345 678')
  await box.getByLabel('Địa chỉ').fill('12 Nguyễn Trãi, Quận 1')
  await box.getByLabel('Phí giao').fill('20000')
  await box.getByRole('button', { name: 'Xong' }).click()
  await expect(box).toHaveCount(0)
  await save.dblclick()

  const sheet = page.getByRole('dialog', { name: 'Cô Sáu' })
  await expect(sheet.getByText('Zalo, nhân viên nhập')).toBeVisible()
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Chép tin nhắn' }).click()
  await expect(page.getByText(/^Đã chép tin nhắn/)).toBeVisible()
  const message = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
    '\u00a0',
    ' ',
  )
  expect(message).toContain('2 × Nước rửa chén: 100.000 ₫')
  expect(message).toContain('Phí giao: 20.000 ₫')
  expect(message).toContain('Tổng cộng: 120.000 ₫')
  expect(message).toContain('Giao tới: 12 Nguyễn Trãi, Quận 1')
  const orders = await shop.api<object[]>('GET', `${shop.at}/web-orders`)
  expect(orders).toHaveLength(1)
  expect(orders[0]).toMatchObject({ channel: 'ZALO', typed: true, total: 120_000 })
})
