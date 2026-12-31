import { randomUUID } from 'node:crypto'
import {
  act,
  checkout,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

test('chủ lập báo giá, thu ngân giao hai chuyến theo giá đã hứa, không giao quá số còn lại', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Vật Liệu Báo Giá')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'MATERIALS' })
  const sample = await shop.addItem('Hàng mồi', 1000)
  const goods = { unit: 'bao', barcodes: [] }
  const cement = { ...sample.body, name: 'Xi măng', price: 90_000, goods }
  const cementId = randomUUID()
  await shop.api('PUT', `/menu/items/${cementId}`, cement)
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    ...sample.body,
    name: 'Đinh',
    price: 20_000,
    goods,
  })
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const customer = randomUUID()
  await shop.api('PUT', `/customers/${customer}`, {
    name: 'Anh Thầu Năm',
    phone: '0901234568',
    marketing: false,
    creditLimit: 0,
    creditDays: 30,
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/quotes`)
  await page.getByRole('link', { name: 'Chọn hàng ở Quầy' }).click()
  await page
    .getByRole('button', { name: /^Xi măng/ })
    .first()
    .click()
  await checkout(page)
  const box = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Chọn khách' }).click()
  await box.getByLabel('Khách', { exact: true }).fill('thầu năm')
  await box.getByRole('button', { name: /^Anh Thầu Năm/ }).click()
  await box.getByRole('button', { name: 'Chọn khách này' }).click()
  await expect(box).toHaveCount(0)
  await act(page, 'Lập báo giá')
  const make = box.getByRole('button', { name: 'Lập báo giá' })
  await make.click()
  await expect(box.getByText('Nhập tên công trình hoặc tên gọi')).toBeVisible()
  await box.getByLabel('Tên công trình').fill('Nhà anh Tư')
  await box.getByLabel('Số lượng Xi măng').fill('50')
  const price = box.getByLabel('Giá báo Xi măng')
  await price.fill('95000')
  await make.click()
  await expect(box.getByText('Giá báo của Xi măng đang cao hơn giá bán')).toBeVisible()
  await price.fill('80000')
  await expect(box.getByText(/^Giá bán 90\.000/)).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await make.click()

  await expect(page.getByRole('heading', { name: 'Nhà anh Tư', level: 1 })).toBeVisible()
  await expect(page.getByText('Đã giao 0/50')).toBeVisible()
  await expect(page.getByText('Chưa giao chuyến nào.')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Giá bán tăng sau khi đã hứa.
  await shop.api('PUT', `/menu/items/${cementId}`, { ...cement, price: 100_000, version: 0 })

  const desk = await (
    await browser.newContext({ locale: 'vi-VN', viewport: page.viewportSize() })
  ).newPage()
  await signIn(desk, 'thu.ngan', `/shops/${shop.id}/quotes`)
  await expect(rowOf(desk, 'Nhà anh Tư')).toContainText('Chưa giao')
  await expectAccessible(desk)
  await expectNoSidewaysScroll(desk)
  await desk.getByRole('link', { name: 'Nhà anh Tư' }).click()
  await desk.getByRole('link', { name: 'Giao hàng' }).click()
  await expect(desk).not.toHaveURL(/quote=/)
  await checkout(desk)
  await expect(desk.getByText('Giao theo báo giá số 1')).toBeVisible()
  await expect(desk.getByText('Anh Thầu Năm')).toBeVisible()
  await expect(desk.getByRole('button', { name: 'Bỏ Anh Thầu Năm' })).toHaveCount(0)
  const amount = desk.getByLabel('Số lượng Xi măng')
  await expect(amount).toHaveValue('50')
  await amount.fill('70')
  await expect(amount).toHaveValue('50')
  await amount.fill('30')
  await expectAccessible(desk)
  await desk.getByRole('button', { name: /^Thu 2\.400\.000/ }).click()
  await desk.getByRole('button', { name: 'Khách tiếp theo' }).click()

  // Chuyến hai mua kèm hàng ngoài báo giá, theo giá lúc này.
  await desk.goto(`/shops/${shop.id}/quotes`)
  await expect(rowOf(desk, 'Nhà anh Tư')).toContainText('Đang giao')
  await desk.getByRole('link', { name: 'Nhà anh Tư' }).click()
  await expect(desk.getByText('Đã giao 30/50')).toBeVisible()
  await desk.getByRole('link', { name: 'Giao hàng' }).click()
  await desk.getByRole('button', { name: /^Đinh/ }).first().click()
  await desk
    .getByRole('button', { name: /^Xi măng/ })
    .first()
    .click()
  await expect(desk.getByText('Đã đủ Xi măng của báo giá')).toBeVisible()
  await checkout(desk)
  await desk.getByRole('button', { name: /^Thu 1\.620\.000/ }).click()
  await expect(desk.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()

  await page.reload()
  await expect(page.getByText('Giao đủ')).toBeVisible()
  await expect(page.getByText('Đã giao 50/50')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Giao hàng' })).toHaveCount(0)
  await page
    .getByRole('link', { name: /^Chuyến ngày/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/orders\//)
  const order = page.getByRole('main')
  await expect(order.getByRole('heading', { level: 1 })).not.toHaveText('Nhà anh Tư')
  // Đầu trang cũng có tab "Báo giá"; đây là liên kết tới đúng tờ báo giá của đơn.
  await order.locator('a[href*="/quotes/"]').click()
  await expect(page.getByRole('heading', { name: 'Nhà anh Tư', level: 1 })).toBeVisible()
})

test('kết thúc báo giá thì không giao tiếp được', async ({ page }) => {
  const shop = await openForSale('Vật Liệu Kết Thúc')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'MATERIALS' })
  const sample = await shop.addItem('Gạch ống', 1500)
  const goods = { unit: 'viên', barcodes: [] }
  await shop.api('PUT', `/menu/items/${sample.id}`, { ...sample.body, goods, version: 0 })
  const quote = randomUUID()
  const until = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
  await shop.api('PUT', `${shop.at}/quotes/${quote}`, {
    title: 'Nhà trọ Phú Lâm',
    validUntil: until,
    lines: [{ itemId: sample.id, quantity: 20_000 }],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/quotes/${quote}`)
  await act(page, 'Gia hạn giữ giá')
  const box = page.getByRole('dialog')
  await expectAccessible(page)
  await box.getByRole('button', { name: 'Bỏ qua' }).click()
  await act(page, 'Kết thúc báo giá')
  await box.getByRole('button', { name: 'Kết thúc' }).click()
  await expect(page.getByText('Đã kết thúc')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Giao hàng' })).toHaveCount(0)
})

test('phiếu khách chia số nợ theo từng công trình', async ({ page }) => {
  const shop = await openForSale('Vật Liệu Hai Công Trình')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'MATERIALS' })
  const sample = await shop.addItem('Xi măng', 100_000)
  const goods = { unit: 'bao', barcodes: [] }
  await shop.api('PUT', `/menu/items/${sample.id}`, { ...sample.body, goods, version: 0 })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const customerId = randomUUID()
  await shop.api('PUT', `/customers/${customerId}`, {
    name: 'Anh Thầu Bảy',
    phone: '0901234569',
    marketing: false,
    creditLimit: 50_000_000,
    creditDays: 30,
  })
  const validUntil = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
  for (const [title, quantity] of [
    ['Nhà quận 7', 8],
    ['Kho Bình Tân', 3],
  ] as const) {
    const quoteId = randomUUID()
    const lines = [{ itemId: sample.id, quantity }]
    await shop.api('PUT', `${shop.at}/quotes/${quoteId}`, { title, customerId, validUntil, lines })
    const sale = randomUUID()
    await shop.api('PUT', `${shop.at}/counter-sales/${sale}`, {
      quoteId,
      customerId,
      lines: [{ itemId: sample.id, optionIds: [], quantity }],
    })
    await shop.api('PUT', `${shop.at}/orders/${sale}/credits/${randomUUID()}`, {
      customerId,
      amount: quantity * 100_000,
    })
  }

  await signIn(page, 'chu.quan', `/shops/${shop.id}/customers`)
  await page
    .getByRole('button', { name: /^Anh Thầu Bảy/ })
    .first()
    .click()
  const sites = page.getByRole('region', { name: 'Nợ theo công trình' })
  await expect(sites.getByRole('listitem')).toHaveText([
    /^Nhà quận 7800\.000/,
    /^Kho Bình Tân300\.000/,
  ])
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
})
