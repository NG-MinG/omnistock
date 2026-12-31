import { randomUUID } from 'node:crypto'
import { BUYER, shopeeRows, tiktokRows, xlsxOf } from './market-files'
import {
  act,
  checkout,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hireCashier,
  openCart,
  openForSale,
  scan,
  signIn,
  test,
} from './support'

const SHIRT = '8930000000048'

/** Tiệm bán áo 100.000, trên Shopee 120.000, và một ca đang mở. */
async function openStall(name: string) {
  const shop = await openForSale(name)
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const shirt = randomUUID()
  await shop.api('PUT', `/menu/items/${shirt}`, {
    categoryId: categories[0]?.id,
    name: 'Áo thun',
    price: 100_000,
    position: 1,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'cái', barcodes: [SHIRT] },
  })
  await shop.api('PUT', `/menu/items/${shirt}/channel-prices/SHOPEE`, { price: 120_000 })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const sell = async (code: string) => {
    const id = randomUUID()
    const lines = [{ itemId: shirt, optionIds: [], quantity: 1 }]
    const body = { channel: 'SHOPEE', channelCode: code, lines }
    await shop.api('PUT', `${shop.at}/counter-sales/${id}`, body)
    await shop.api('PUT', `${shop.at}/orders/${id}/channel-payments/${randomUUID()}`, {
      amount: 120_000,
    })
    await shop.api('PUT', `${shop.at}/counter-sales/${id}/handed-over`)
    return id
  }
  return { ...shop, sell, shirt }
}

test('bán qua Shopee: giá của sàn, bắt buộc mã đơn, không thu tiền mặt', async ({ page }) => {
  const shop = await openStall('Tiệm Shopee')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Áo thun/ })).toBeVisible()
  await scan(page, SHIRT)
  await checkout(page)
  await expect(page.getByRole('button', { name: /^Thu 100\.000/ })).toBeVisible()
  await choose(page.getByLabel('Bán qua'), 'Shopee')
  const collect = page.getByRole('button', { name: /^Shopee thu hộ 120\.000/ })
  await collect.click()
  await expect(page.getByText('Nhập mã đơn trên Shopee')).toBeVisible()
  await expect(page.getByLabel('Khách đưa')).toHaveCount(0)
  // Quét phiếu giao hàng thay cho gõ mã.
  await scan(page, '241224ABC')
  await expect(page.getByLabel('Mã đơn trên sàn')).toHaveValue('241224ABC')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await collect.dblclick()
  await expect(page.getByText(/^Shopee 1 – 241224ABC, sàn thu hộ 120\.000/)).toBeVisible()
  await expect(page.getByText('Thối lại')).toHaveCount(0)

  // Cùng mã đơn thì không ghi được lần hai.
  await scan(page, SHIRT)
  await checkout(page)
  await page.getByLabel('Mã đơn trên sàn').fill('241224abc')
  await collect.click()
  await expect(page.getByRole('alert')).toContainText('241224ABC')
})

test('đối soát: chọn đơn, thấy phần sàn giữ, hủy thì đơn quay lại', async ({ page }) => {
  const shop = await openStall('Tiệm Đối Soát')
  for (const code of ['DON-1', 'DON-2', 'DON-3']) await shop.sell(code)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels`)
  await expect(
    page
      .getByText(/360\.000/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Shopee' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Tìm mã đơn, hoặc dán nhiều mã').fill('DON-1 DON-3')
  await sheet.getByRole('checkbox', { name: /^Chọn cả 2 đơn/ }).click()
  await sheet.getByLabel('Thực nhận').fill('216000')
  await expect(sheet.getByRole('status').filter({ hasText: 'Sàn giữ lại' })).toContainText('(10%)')
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Đối soát 2 đơn' }).dblclick()
  await expect(sheet).toHaveCount(0)
  await expect(
    page
      .getByText(/^120\.000/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Đã đối soát' }).click()
  await expect(
    page
      .getByText(/^216\.000/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible()
  await page.getByRole('button', { name: /^Hủy đối soát Shopee/ }).click()
  await page.getByRole('dialog').getByLabel('Lý do').fill('Chọn nhầm đơn')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Hủy 216\.000/ })
    .click()
  await expect(page.getByText('Đã hủy').filter({ visible: true })).toBeVisible()
  await expectAccessible(page)
  const accounts = await shop.api<{ orders: number; owed: number }[]>(
    'GET',
    `${shop.at}/channel-accounts`,
  )
  expect(accounts).toMatchObject([{ orders: 3, owed: 360_000 }])
})

test('đặt giá theo kênh từng món và cả loạt', async ({ page }) => {
  const shop = await openStall('Tiệm Đặt Giá')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels?view=prices`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Lazada')
  await page.getByRole('button', { name: 'Áo thun', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Giá trên Lazada').fill('115000')
  await dialog.getByRole('button', { name: /^Đặt giá 115\.000/ }).click()
  await expect(page.getByText(/^115\.000/).filter({ visible: true })).toBeVisible()
  await act(page, 'Tăng giá cả loạt')
  await dialog.getByLabel('Tăng thêm').fill('25')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /^Đặt giá/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText(/^125\.000/).filter({ visible: true })).toBeVisible()
})

test('giá theo kênh riêng một cửa hàng, cửa hàng khác giữ giá chung', async ({ page }) => {
  const shop = await openStall('Tiệm Hai Giá Sàn')
  const second = randomUUID()
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels?view=prices&store=${second}`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  await choose(page.getByRole('combobox', { name: 'Áp cho' }), 'Chi nhánh này')
  await expect(page.getByText(/^120\.000/).filter({ visible: true })).toBeVisible() // theo giá chung
  await page.getByRole('button', { name: 'Áo thun', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Giá trên Shopee').fill('135000')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /^Đặt giá 135\.000/ }).click()
  await expect(page.getByText(/^135\.000/).filter({ visible: true })).toBeVisible()
  await expectNoSidewaysScroll(page)
  const priceAt = async (store: string) => {
    const menu = await shop.api<{
      categories: {
        items: { name: string; channelPrices: { channel: string; price: number }[] }[]
      }[]
    }>('GET', `/stores/${store}/menu`)
    const shirt = menu.categories.flatMap((c) => c.items).find((i) => i.name === 'Áo thun')
    return shirt?.channelPrices.find((p) => p.channel === 'SHOPEE')?.price
  }
  expect([await priceAt(shop.store), await priceAt(second)]).toEqual([120_000, 135_000])

  await page.getByRole('button', { name: 'Áo thun', exact: true }).click()
  await dialog.getByLabel('Giá trên Shopee').fill('')
  await dialog.getByRole('button', { name: 'Bỏ giá riêng' }).click()
  await expect(page.getByText(/^120\.000/).filter({ visible: true })).toBeVisible()
  expect(await priceAt(second)).toBe(120_000)
})

test('chọn món nào bán, món nào không bán trên từng kênh', async ({ page }) => {
  const shop = await openStall('Tiệm Chọn Hàng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels?view=prices`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  const onShopee = page.getByRole('switch', { name: 'Bán Áo thun: Shopee' })
  await expect(onShopee).toBeChecked()
  await onShopee.click()
  await expect(onShopee).not.toBeChecked()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.reload()
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  await expect(onShopee).not.toBeChecked()

  // Ở quầy: tại quán vẫn bán, chọn Shopee thì không còn áo để bấm, quét cũng báo.
  await page.goto(`/shops/${shop.id}/counter`)
  const tile = page.getByRole('button', { name: /^Áo thun/ })
  await expect(tile).toBeVisible()
  await scan(page, SHIRT)
  await checkout(page)
  await choose(page.getByLabel('Bán qua'), 'Shopee')
  await page.getByLabel('Mã đơn trên sàn').fill('241225AAA')
  await page.getByRole('button', { name: /^Shopee thu hộ/ }).click()
  await expect(page.getByText(/Áo thun chưa bật bán trên Shopee/)).toBeVisible()

  // Cả nhóm bật lại bằng một lần bấm.
  page.on('dialog', (d) => void d.accept())
  await page.goto(`/shops/${shop.id}/channels?view=prices`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  await act(page, 'Bán tất cả')
  const dialog = page.getByRole('dialog')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /^Bán 1 / }).click()
  await expect(dialog).toHaveCount(0)
  await expect(onShopee).toBeChecked()
})

test('phiếu hàng: chọn kênh bán ngay lúc tạo', async ({ page }) => {
  const shop = await openStall('Tiệm Phiếu Kênh')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page
    .getByRole('button', { name: /^Áo thun/ })
    .first()
    .click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Chọn kênh' }).click()
  await sheet.getByRole('checkbox', { name: 'Web' }).click()
  await sheet.getByRole('checkbox', { name: 'Lazada' }).click()
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet).toHaveCount(0)
  const off = await shop.api<{ channel: string; listed: boolean }[]>(
    'GET',
    '/menu/channel-listings',
  )
  expect(off.map((l) => l.channel).sort()).toEqual(['LAZADA', 'WEB'])
  await page
    .getByRole('button', { name: /^Áo thun/ })
    .first()
    .click()
  await sheet.getByRole('button', { name: 'Chọn kênh' }).click()
  await expect(sheet.getByRole('checkbox', { name: 'Lazada' })).not.toBeChecked()
  await expect(sheet.getByRole('checkbox', { name: 'Shopee', exact: true })).toBeChecked()
})

test('đơn của sàn không có nút nhập voucher, đơn tại quầy thì có', async ({ page }) => {
  const shop = await openStall('Tiệm Khách Sàn')
  const lines = [{ itemId: shop.shirt, optionIds: [], quantity: 1 }]
  const [counter, shopee] = [randomUUID(), randomUUID()]
  await shop.api('PUT', `${shop.at}/counter-sales/${counter}`, { lines })
  await shop.api('PUT', `${shop.at}/counter-sales/${shopee}`, {
    channel: 'SHOPEE',
    channelCode: '241225VCH',
    lines,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${counter}`)
  const more = page.getByRole('button', { name: 'Việc khác với bill' })
  await more.click()
  await expect(page.getByRole('menuitem', { name: 'Nhập voucher' })).toBeVisible()
  await page.goto(`/shops/${shop.id}/orders/${shopee}`)
  await more.click()
  await expect(page.getByRole('menuitem', { name: 'Giảm giá' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Nhập voucher' })).toHaveCount(0)
})

test('thu ngân ghi được đơn sàn nhưng không vào được trang đối soát', async ({ page }) => {
  const shop = await openStall('Tiệm Phân Vai')
  await hireCashier(shop)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/channels`)
  await expect(page.getByText(/không có quyền/i)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Kênh bán' })).toHaveCount(0)
})

test('tùy chọn tắt ở Shopee: không hiện khi bán qua Shopee, tại cửa hàng vẫn có', async ({
  page,
}) => {
  const shop = await openForSale('Quà Tặng Nhà Gạo')
  const group = randomUUID()
  await shop.api('PUT', `/menu/option-groups/${group}`, {
    name: 'Cỡ hộp',
    minSelect: 1,
    maxSelect: 1,
    options: [
      { id: randomUUID(), name: 'Vừa', price: 0 },
      { id: randomUUID(), name: 'Lớn', price: 5000 },
    ],
  })
  // Hàng hóa tách cỡ bằng phân loại; nhóm tùy chọn chỉ gắn được vào combo.
  const [cup, tea] = [
    await shop.addItem('Ly sứ', 20_000),
    await shop.addItem('Trà túi lọc', 15_000),
  ]
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    categoryId: tea.body.categoryId,
    name: 'Hộp quà',
    price: 30_000,
    position: 0,
    active: true,
    optionGroupIds: [group],
    parts: [
      { itemId: cup.id, quantity: 1 },
      { itemId: tea.id, quantity: 1 },
    ],
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu?view=options`)
  const turnOff = async (option: number) => {
    await page.getByRole('button', { name: /^Cỡ hộp/ }).click()
    await page.getByRole('button', { name: `Kênh bán, bỏ tùy chọn ${option}` }).click()
    await page.getByRole('menuitemcheckbox', { name: 'Shopee', exact: true }).click()
    await expectAccessible(page, [], true)
    await page.keyboard.press('Escape')
    await expect(page.getByText('Không bán: Shopee').first()).toBeVisible()
    await expectNoSidewaysScroll(page)
    await page.getByRole('button', { name: 'Lưu nhóm tùy chọn' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await turnOff(2)

  await page.goto(`/shops/${shop.id}/takeaway`)
  const tile = page.getByRole('button', { name: /^Hộp quà/ }).first()
  const large = page.getByRole('radio', { name: /^Lớn/ })
  await tile.click()
  await expect(large).toBeVisible()
  await page.getByRole('radio', { name: /^Vừa/ }).check()
  await page.getByRole('button', { name: /^Thêm 30\.000/ }).click()
  await openCart(page)
  await choose(page.getByLabel('Bán qua'), 'Shopee')
  const cart = page.getByRole('button', { name: /^Hàng đã chọn/ })
  if (await cart.isVisible()) await cart.click()
  await tile.click()
  await expect(page.getByRole('radio', { name: /^Vừa/ })).toBeVisible()
  await expect(large).toHaveCount(0)

  page.on('dialog', (d) => void d.accept())
  // Cỡ nào cũng tắt thì combo không còn bán được ở Shopee, và màn Hàng bán nói vì sao.
  await page.goto(`/shops/${shop.id}/menu?view=options`)
  await turnOff(1)
  await page.goto(`/shops/${shop.id}/channels?view=prices`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Shopee')
  await expect(
    page.getByText('Chưa bán được: tùy chọn bắt buộc đã tắt ở kênh này').first(),
  ).toBeVisible()
  await expectAccessible(page)
})

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000 + 7 * 3_600_000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ')
type Accounts = { channel: string; orders: number; owed: number }[]

test('nhập file Shopee: ghép hàng, ghi đơn, nhập lại không trùng, không gửi thông tin người mua', async ({
  page,
}) => {
  const shop = await openStall('Tiệm Nhập File')
  await shop.sell('CU-HUY')
  const file = {
    name: 'Order.all.xlsx',
    mimeType: XLSX,
    buffer: Buffer.from(
      await xlsxOf(
        shopeeRows([
          { code: 'MOI-1', at: daysAgo(1), sku: SHIRT, quantity: 2, list: 100_000, off: 40_000 },
          { code: 'MOI-2', at: daysAgo(1), sku: 'COMBO3', name: 'Combo 3 áo', list: 360_000 },
          { code: 'CU-8', at: daysAgo(8), sku: SHIRT, list: 120_000 },
          { code: 'CU-6', at: daysAgo(6), sku: SHIRT, list: 120_000, voucher: 10_000 },
          { code: 'CU-HUY', at: daysAgo(2), sku: SHIRT, list: 120_000, status: 'Đã hủy' },
          { code: 'LA-1', at: daysAgo(1), sku: SHIRT, list: 120_000, status: 'Chờ sao Hỏa' },
          { code: 'HUY-1', at: daysAgo(1), sku: SHIRT, list: 120_000, status: 'Đã hủy' },
        ]),
      ),
    ),
  }
  const sent: string[] = []
  page.on('request', (r) => sent.push(`${r.url()} ${r.postData() ?? ''}`))
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels`)
  const sheet = page.getByRole('dialog')
  const choose1 = async () => {
    await page.getByRole('button', { name: 'Nhập đơn từ file' }).click()
    await expect(sheet.getByText('Trừ kho ở')).toBeVisible()
    await sheet.getByLabel('Chọn tệp').setInputFiles(file)
  }
  await choose1()
  await expect(sheet.getByRole('region', { name: 'Ghép 1 hàng của Shopee' })).toBeVisible()
  await expect(sheet.getByRole('region', { name: 'Cần trả hàng' })).toContainText('CU-HUY')
  await expect(sheet.getByRole('region', { name: 'Cần xem' })).toContainText('Chờ sao Hỏa')
  await expect(sheet.getByRole('region', { name: 'Bỏ qua' })).toContainText('HUY-1')
  await expect(sheet.getByRole('checkbox', { name: /^CU-8/ })).not.toBeChecked()
  await expect(sheet.getByRole('checkbox', { name: /^CU-6/ })).toBeChecked()
  await expect(sheet.getByRole('checkbox', { name: /^MOI-1.*33%/ })).toBeChecked()
  await expectAccessible(page)

  await choose(sheet.getByRole('combobox', { name: /^Hàng ứng với Combo 3 áo/ }), 'Áo thun')
  await sheet.getByLabel('Một phần Combo 3 áo trên sàn là mấy').fill('3')
  await sheet.getByRole('button', { name: 'Lưu ghép 1 hàng' }).click()
  await sheet.getByRole('button', { name: 'Ghi 3 đơn' }).dblclick()
  await expect(sheet.getByRole('button', { name: 'Xong' })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await sheet.getByRole('button', { name: 'Xong' }).click()
  await expect(sheet).toHaveCount(0)
  // 160.000 + 360.000 + 110.000, thêm đơn gõ tay 120.000.
  const owed = [{ channel: 'SHOPEE', orders: 4, owed: 750_000 }]
  expect(await shop.api<Accounts>('GET', `${shop.at}/channel-accounts`)).toMatchObject(owed)

  // Lần sau tự nhận hàng đã ghép, đơn cũ chỉ bỏ qua.
  await choose1()
  await expect(sheet.getByRole('region', { name: 'Bỏ qua' })).toContainText('Đã ghi trước đó')
  await expect(sheet.getByText(/^Ghép \d+ hàng/)).toHaveCount(0)
  await expect(sheet.getByRole('checkbox', { name: /^MOI/ })).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Ghi 0 đơn' }).click()
  await expect(sheet.getByText('Chọn ít nhất một đơn')).toBeVisible()
  expect(await shop.api<Accounts>('GET', `${shop.at}/channel-accounts`)).toMatchObject(owed)
  for (const secret of Object.values(BUYER)) {
    expect(
      sent.filter((r) => r.includes(secret) || r.includes(encodeURIComponent(secret))),
    ).toEqual([])
  }

  // Trang đơn nói giá bán và giá kênh; đối soát tìm được bằng mã.
  await page.goto(`/shops/${shop.id}/channels`)
  await page.getByRole('button', { name: 'Shopee' }).click()
  await sheet.getByLabel('Tìm mã đơn, hoặc dán nhiều mã').fill('MOI-1 MOI-2 CU-6')
  await expect(sheet.getByRole('checkbox', { name: /^Chọn cả 3 đơn/ })).toBeVisible()
  await page.goto(`/shops/${shop.id}/orders`)
  await page.getByRole('button', { name: 'Theo ngày' }).click()
  await page.getByText(/MOI-1/).filter({ visible: true }).first().click()
  await expect(page.getByText(/bán 80\.000.*giá kênh 120\.000/)).toBeVisible()
  await expect(page.getByTitle('Khách đặt trên sàn lúc')).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('nhập file TikTok Shop: cột lạ tên thì chỉ cột, máy nhớ; mất mạng rồi ghi tiếp', async ({
  page,
}) => {
  const shop = await openStall('Tiệm Chỉ Cột')
  const codes = Array.from({ length: 60 }, (_, i) => `5761234567890${String(10_001 + i)}`)
  const rows = tiktokRows(
    codes.map((code) => ({ code, at: daysAgo(1), sku: SHIRT, list: 100_000, platform: 15_000 })),
  ).map((r) => r.map((c) => (c === 'Order Status' ? 'Tình trạng' : c)))
  const buffer = Buffer.from(await xlsxOf(rows, true))
  const file = { name: 'orders.xlsx', mimeType: XLSX, buffer }
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels`)
  const sheet = page.getByRole('dialog')
  const start = async () => {
    await page.getByRole('button', { name: 'Nhập đơn từ file' }).click()
    await sheet.getByRole('radio', { name: 'TikTok Shop' }).check()
    await sheet.getByLabel('Chọn tệp').setInputFiles(file)
  }
  await start()
  await choose(sheet.getByLabel('Trạng thái đơn'), 'Tình trạng')
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Đọc tiếp' }).click()

  // Lô đầu 50 đơn xong thì mất mạng.
  let batches = 0
  await page.route('**/channel-imports/*/orders', (route) =>
    ++batches === 2 ? route.abort() : route.continue(),
  )
  await sheet.getByRole('button', { name: 'Ghi 60 đơn' }).click()
  await expect(sheet.getByRole('alert').filter({ hasText: 'không bị trùng' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Đã ghi 50/60' }).click()
  await sheet.getByRole('button', { name: 'Xong' }).click()
  expect(await shop.api<Accounts>('GET', `${shop.at}/channel-accounts`)).toMatchObject([
    { channel: 'TIKTOK_SHOP', orders: 60, owed: 6_000_000 },
  ])

  await start()
  await expect(sheet.getByRole('region', { name: 'Bỏ qua' })).toBeVisible() // không hỏi cột nữa
  await expect(sheet.getByText('Đang đọc theo cột bạn đã chỉ')).toContainText('Tình trạng')
})
