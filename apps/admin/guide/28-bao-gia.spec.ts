import { randomUUID } from 'node:crypto'
import { act, expect, holdPrint, openForSale, signIn, test } from '../e2e/support'
import { shot, slipShot } from './shots'

test('báo giá, giao nhiều chuyến', async ({ page }) => {
  const shop = await openForSale('Vật Liệu Tám Hưng')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'MATERIALS' })
  const sample = await shop.addItem('Hàng mồi', 1000)
  await shop.api('PUT', `/menu/items/${sample.id}`, { ...sample.body, active: false, version: 0 })
  for (const [name, price, unit] of [
    ['Xi măng', 90_000, 'bao'],
    ['Gạch ống', 1_500, 'viên'],
    ['Thép phi 10', 125_000, 'cây'],
  ] as const) {
    await shop.api('PUT', `/menu/items/${randomUUID()}`, {
      ...sample.body,
      name,
      price,
      goods: { unit, barcodes: [] },
    })
  }
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await page.setViewportSize({ width: 1180, height: 860 })
  for (const name of [/^Xi măng/, /^Gạch ống/]) {
    await page.getByRole('button', { name }).first().click()
  }
  const more = page.getByRole('button', { name: 'Việc khác với đơn này' })
  await more.click()
  const item = page.getByRole('menuitem', { name: 'Lập báo giá' })
  await expect(item).toBeVisible()
  await shot(page, '28-1-lap-bao-gia', [item])
  await item.click()
  const box = page.getByRole('dialog')
  await box.getByLabel('Tên công trình').fill('Nhà anh Tư, Bình Chánh')
  await box.getByLabel('Số lượng Xi măng').fill('50')
  await box.getByLabel('Số lượng Gạch ống').fill('8000')
  await box.getByLabel('Giá báo Xi măng').fill('85000')
  const save = box.getByRole('button', { name: 'Lập báo giá' })
  await shot(page, '28-2-dien-bao-gia', [
    box.getByLabel('Tên công trình'),
    box.getByRole('button', { name: /^Giữ giá đến/ }),
    box.getByLabel('Giá báo Xi măng'),
    box.getByLabel('Số lượng Xi măng'),
    save,
  ])
  await save.click()
  const deliver = page.getByRole('link', { name: 'Giao hàng' })
  await expect(deliver).toBeVisible()
  await holdPrint(page)
  await act(page, 'In báo giá')
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: 720, height: 620 })
  await slipShot(page, '28-3-ban-in')
  await page.emulateMedia({ media: 'screen' })
  await page.setViewportSize({ width: 1180, height: 860 })

  await deliver.click()
  await page.getByLabel('Số lượng Xi măng').fill('30')
  await page.getByLabel('Số lượng Gạch ống').fill('3000')
  const pay = page.getByRole('button', { name: /^Thu / })
  await shot(page, '28-4-giao-mot-chuyen', [
    page.getByText('Giao theo báo giá số 1'),
    page.getByLabel('Số lượng Xi măng'),
    pay,
  ])
  await pay.click()
  await page.getByRole('button', { name: 'Khách tiếp theo' }).click()
  await page.goto(`/shops/${shop.id}/quotes`)
  await page.getByRole('link', { name: /^Nhà anh Tư/ }).click()
  await expect(page.getByText('Đã giao 30/50')).toBeVisible()
  await shot(page, '28-5-con-lai', [
    page.getByText('Đã giao 30/50'),
    page.getByRole('link', { name: /^Chuyến ngày/ }),
    page.getByRole('link', { name: 'Giao hàng' }),
  ])
  await act(page, 'Kết thúc báo giá')
  await shot(page, '28-6-ket-thuc', [box.getByRole('button', { name: 'Kết thúc' })])

  // Một khách, hai công trình, mua chịu.
  const customerId = randomUUID()
  await shop.api('PUT', `/customers/${customerId}`, {
    name: 'Anh Thầu Năm',
    phone: '0901234568',
    marketing: false,
    creditLimit: 50_000_000,
    creditDays: 30,
  })
  const menu = await shop.api<{ items: { id: string; name: string }[] }>('GET', '/menu')
  const itemId = menu.items.find((i) => i.name === 'Xi măng')?.id
  const validUntil = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
  for (const [title, quantity] of [
    ['Nhà quận 7', 60],
    ['Kho Bình Tân', 25],
  ] as const) {
    const quoteId = randomUUID()
    const sale = randomUUID()
    await shop.api('PUT', `${shop.at}/quotes/${quoteId}`, {
      title,
      customerId,
      validUntil,
      lines: [{ itemId, quantity }],
    })
    await shop.api('PUT', `${shop.at}/counter-sales/${sale}`, {
      quoteId,
      customerId,
      lines: [{ itemId, optionIds: [], quantity }],
    })
    await shop.api('PUT', `${shop.at}/orders/${sale}/credits/${randomUUID()}`, {
      customerId,
      amount: quantity * 90_000,
    })
  }
  await page.goto(`/shops/${shop.id}/customers`)
  await page
    .getByRole('button', { name: /^Anh Thầu Năm/ })
    .first()
    .click()
  await shot(page, '28-7-no-theo-cong-trinh', [
    page.getByRole('region', { name: 'Nợ theo công trình' }),
  ])
})
