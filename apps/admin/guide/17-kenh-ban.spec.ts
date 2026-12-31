import { randomUUID } from 'node:crypto'
import { shopeeRows, xlsxOf } from '../e2e/market-files'
import { choose, expect, scan, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('bán qua sàn, đối soát, chọn hàng bán theo kênh', async ({ page }) => {
  const shop = await sampleShop()
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const coffee = randomUUID()
  await shop.api('PUT', `/menu/items/${coffee}`, {
    categoryId: categories[0]?.id,
    name: 'Cà phê rang gói 500 g',
    price: 150_000,
    position: 9,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'gói', barcodes: ['8930000000055'] },
  })
  await shop.api('PUT', `/menu/items/${coffee}/channel-prices/SHOPEE`, { price: 170_000 })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  for (const code of ['241218KTPQ8', '241219MNRT2', '241221ZXCV7']) {
    const id = randomUUID()
    const lines = [{ itemId: coffee, optionIds: [], quantity: 2 }]
    await shop.api('PUT', `${shop.at}/counter-sales/${id}`, {
      channel: 'SHOPEE',
      channelCode: code,
      lines,
    })
    await shop.api('PUT', `${shop.at}/orders/${id}/channel-payments/${randomUUID()}`, {
      amount: 340_000,
    })
    await shop.api('PUT', `${shop.at}/counter-sales/${id}/handed-over`)
  }

  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Cà phê rang/ })).toBeVisible()
  await scan(page, '8930000000055')
  await choose(page.getByLabel('Bán qua'), 'Shopee')
  await page.getByLabel('Mã đơn trên sàn').fill('241224HJKL9')
  const collect = page.getByRole('button', { name: /^Shopee thu hộ 170\.000/ })
  await shot(page, '17-1-ghi-don-san', [
    page.getByLabel('Bán qua'),
    page.getByLabel('Mã đơn trên sàn'),
    collect,
  ])
  await collect.click()
  await expect(page.getByText(/^Shopee 4/)).toBeVisible()

  await page.goto(`/shops/${shop.id}/channels`)
  const shopee = page.getByRole('row', { name: /Shopee/ })
  await shot(page, '17-2-san-con-no', [page.getByRole('term').first(), shopee])
  await page.getByRole('button', { name: 'Shopee' }).click()
  const sheet = page.getByRole('dialog')
  const find = sheet.getByLabel('Tìm mã đơn, hoặc dán nhiều mã')
  await find.fill('241218KTPQ8 241219MNRT2')
  const all = sheet.getByText('Chọn cả 2 đơn')
  await all.click()
  await sheet.getByLabel('Thực nhận').fill('612000')
  const save = sheet.getByRole('button', { name: 'Đối soát 2 đơn' })
  await shot(page, '17-3-doi-soat', [
    find,
    all,
    sheet.getByLabel('Thực nhận'),
    sheet.getByText('Sàn giữ lại'),
    save,
  ])
  await save.click()
  await expect(sheet).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/channels?view=payouts`)
  const cancel = page.getByRole('button', { name: /^Hủy đối soát/ })
  await expect(cancel).toBeVisible()
  await shot(page, '17-4-da-doi-soat', [
    page.getByRole('button', { name: /^Chọn khoảng ngày/ }),
    page.getByText('Họ giữ lại'),
    cancel,
  ])

  await page.goto(`/shops/${shop.id}/channels?view=prices`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  const group = page.getByRole('button', { name: /^Ngừng bán cả nhóm/ }).first()
  await page
    .getByRole('switch', { name: /^Bán .*: Shopee$/ })
    .first()
    .click()
  await expect(page.getByRole('switch', { name: /^Bán .*: Shopee$/ }).first()).not.toBeChecked()
  await shot(page, '17-5-hang-ban-theo-kenh', [
    page.getByRole('combobox', { name: 'Kênh' }),
    page.getByRole('switch', { name: /^Bán .*: Shopee$/ }).first(),
    group,
    page.getByRole('button', { name: 'Cà phê rang', exact: false }).first(),
    page.getByRole('button', { name: 'Việc khác', exact: false }).first(),
  ])

  await page.goto(`/shops/${shop.id}/menu`)
  await page
    .getByRole('button', { name: /^Cà phê rang/ })
    .first()
    .click()
  const item = page.getByRole('dialog')
  await item.getByRole('button', { name: 'Chọn kênh' }).click()
  const web = item.getByRole('checkbox', { name: 'Web' })
  await web.click()
  await shot(page, '17-7-phieu-chon-kenh', [web, item.getByRole('button', { name: 'Lưu hàng' })])
  await item.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(item).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/channels?view=prices`)

  await shop.api('PUT', `/stores/${randomUUID()}`, { name: 'Chi nhánh 2' })
  await page.reload()
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  await choose(page.getByRole('combobox', { name: 'Áp cho' }), 'Chi nhánh này')
  await page.getByRole('button', { name: 'Cà phê rang', exact: false }).first().click()
  const price = page.getByRole('dialog').getByLabel('Giá trên Shopee')
  await price.fill('185000')
  const put = page.getByRole('button', { name: /^Đặt giá/ })
  await shot(page, '17-6-gia-rieng-cua-hang', [price, put])
})

test('nhập đơn từ file sàn', async ({ page }) => {
  const shop = await sampleShop()
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  for (const [name, price, barcode] of [
    ['Cà phê rang gói 500 g', 150_000, '8930000000055'],
    ['Trà sen hộp 100 g', 95_000, '8930000000062'],
  ] as const) {
    await shop.api('PUT', `/menu/items/${randomUUID()}`, {
      categoryId: categories[0]?.id,
      name,
      price,
      position: 9,
      active: true,
      optionGroupIds: [],
      goods: { unit: 'gói', barcodes: [barcode] },
    })
  }
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const ago = (days: number) =>
    `${new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)} 09:30`
  const coffee = { sku: '8930000000055', name: 'Cà phê rang gói 500 g', list: 150_000 }
  const rows = (cancelled: boolean) =>
    shopeeRows([
      { ...coffee, code: '261227KTPQ8', at: ago(2), quantity: 2, off: 20_000 },
      { ...coffee, code: '261228MNRT2', at: ago(1), off: 60_000 },
      {
        code: '261228ZXCV7',
        at: ago(1),
        name: 'Combo 3 hộp trà sen',
        list: 270_000,
        ...(cancelled && { status: 'Đã hủy' }),
      },
      { ...coffee, code: '261215HJKL9', at: ago(14) },
      { ...coffee, code: '261229BNMQ4', at: ago(0), status: 'Chờ xác nhận' },
      { ...coffee, code: '261228WERT5', at: ago(1), status: 'Đang xác minh' },
    ])
  const sheet = page.getByRole('dialog')
  const pick = async (cancelled: boolean) =>
    sheet.getByLabel('Chọn tệp').setInputFiles({
      name: 'Order.all.xlsx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(await xlsxOf(rows(cancelled))),
    })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels`)
  const open = page.getByRole('button', { name: 'Nhập đơn từ file' })
  await open.click()
  await expect(sheet.getByText('Trừ kho ở')).toBeVisible()
  await shot(page, '17-8-chon-file', [
    sheet.getByText('Shopee', { exact: true }),
    sheet.getByText('Trừ kho ở'),
    sheet.getByText('Chọn tệp', { exact: true }),
  ])
  await pick(false)
  const item = sheet.getByRole('combobox', { name: /^Hàng ứng với Combo 3 hộp/ })
  await choose(item, 'Trà sen hộp 100 g')
  const pieces = sheet.getByLabel(/^Một phần Combo 3 hộp/)
  await pieces.fill('3')
  const save = sheet.getByRole('button', { name: 'Lưu ghép 1 hàng' })
  await shot(page, '17-9-ghep-hang', [item, pieces, save])
  await save.click()
  const write = sheet.getByRole('button', { name: /^Ghi 3 đơn/ })
  await expect(write).toBeVisible()
  await sheet.getByRole('region', { name: /^Đặt quá 7 ngày/ }).scrollIntoViewIfNeeded()
  await shot(page, '17-10-xem-truoc', [
    sheet.getByText(/^Rẻ hơn giá kênh/).first(),
    sheet.getByText(/^Đặt quá 7 ngày/),
    write,
  ])
  await write.click()
  await expect(sheet.getByText('Đã ghi', { exact: true })).toBeVisible()
  await sheet.getByRole('button', { name: 'Xong' }).click()

  await open.click()
  await pick(true)
  const back = sheet.getByRole('link', { name: '261228ZXCV7' })
  await expect(back).toBeVisible()
  await shot(page, '17-11-nhap-lai', [back, sheet.getByText(/^Trạng thái lạ/)])
})
