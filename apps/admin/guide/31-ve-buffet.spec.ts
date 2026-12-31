import { randomUUID } from 'node:crypto'
import { buffetBack } from '../../../infra/local/sql'
import { expect, openForSale, signIn, test } from '../e2e/support'
import { phonePage, shot } from './shots'

test('vé buffet', async ({ page, browser }) => {
  const shop = await openForSale('Lẩu Nướng Cô Ba')
  const { categories } = await shop.api<{ categories: { id: string; version: number }[] }>(
    'GET',
    '/menu',
  )
  const grill = categories[0]?.id ?? ''
  await shop.api('PUT', `/menu/categories/${grill}`, {
    name: 'Món nướng',
    position: 0,
    active: true,
    version: categories[0]?.version,
  })
  const beef = await shop.addItem('Bò nướng lá lốt', 95_000)
  const pork = await shop.addItem('Sườn nướng', 89_000)
  const category = async (name: string, position: number) => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/categories/${id}`, { name, position, active: true })
    return id
  }
  const [hotpot, drinks] = [await category('Lẩu, rau', 1), await category('Đồ uống', 2)]
  const item = async (categoryId: string, name: string, price: number) => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/items/${id}`, { ...beef.body, categoryId, name, price })
    return id
  }
  await item(hotpot, 'Lẩu thái', 180_000)
  const beer = await item(drinks, 'Bia Hà Nội', 25_000)
  await shop.api('PUT', '/settings', { changes: [{ name: 'SHOW_BUFFET', value: 1 }] })
  const [adult, child] = [randomUUID(), randomUUID()]
  const plan = randomUUID()
  const savePlan = (id: string, name: string, tickets: object[]) =>
    shop.api('PUT', `/buffet-plans/${id}`, {
      id,
      name,
      minutes: 120,
      lastOrderMinutes: 15,
      categoryIds: [grill, hotpot],
      tickets,
      active: true,
    })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu?view=buffets`)
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Thêm loại vé' }).click()
  await sheet.getByLabel('Tên loại vé').fill('Buffet lẩu nướng 299')
  await sheet.getByLabel('Tên vé 1').fill('Người lớn')
  await sheet.getByLabel('Giá vé 1').fill('299000')
  await sheet.getByLabel('Tên vé 2').fill('Trẻ em dưới 1m3')
  await sheet.getByLabel('Giá vé 2').fill('149000')
  await shot(page, '31-1-khai-ve', [
    sheet.getByLabel('Tên loại vé'),
    sheet.getByLabel('Giá vé 1'),
    sheet.getByLabel('Được ngồi'),
  ])
  await sheet.getByRole('button', { name: 'Bỏ qua' }).click()
  await savePlan(plan, 'Buffet lẩu nướng 299', [
    { itemId: adult, name: 'Người lớn', price: 299_000 },
    { itemId: child, name: 'Trẻ em dưới 1m3', price: 149_000 },
  ])
  await savePlan(randomUUID(), 'Buffet hải sản 399', [
    { itemId: randomUUID(), name: 'Mỗi khách', price: 399_000 },
  ])

  const table = async (name: string, position: number) => {
    const id = randomUUID()
    await shop.api('PUT', `${shop.at}/tables/${id}`, {
      area: 'Tầng trệt',
      name,
      position,
      active: true,
    })
    return id
  }
  const open = async (tableId: string) => {
    const session = randomUUID()
    const { orderId } = await shop.api<{ orderId: string }>(
      'PUT',
      `${shop.at}/sessions/${session}`,
      { tableId },
    )
    return { session, orderId }
  }
  const sell = (orderId: string, adults: number, guests: number) =>
    shop.api('PUT', `${shop.at}/orders/${orderId}/buffet-sales/${randomUUID()}`, {
      planId: plan,
      tickets: [{ itemId: adult, quantity: adults }],
      guests,
    })
  const order = (orderId: string, lines: [string, number][]) =>
    shop.api('PUT', `${shop.at}/orders/${orderId}/rounds/${randomUUID()}`, {
      lines: lines.map(([itemId, quantity]) => ({ itemId, optionIds: [], quantity })),
    })

  const first = await open(shop.table)
  await page.goto(`/shops/${shop.id}/tables/${first.session}`)
  await page.getByRole('button', { name: 'Bán vé', exact: true }).click()
  await page.getByRole('radio', { name: 'Buffet lẩu nướng 299' }).check()
  const more = page.getByRole('button', { name: 'Thêm Người lớn' })
  await more.click()
  await more.click()
  await more.click()
  await page.getByRole('button', { name: 'Thêm Trẻ em dưới 1m3' }).click()
  const guests = sheet.getByRole('textbox', { name: /Số khách của bàn/ })
  await guests.fill('5')
  const sold = sheet.getByRole('button', { name: 'Bán 4 vé' })
  await shot(page, '31-2-ban-ve', [more, guests, sold])
  await sold.click()
  await expect(sheet).toHaveCount(0)
  await order(first.orderId, [
    [beef.id, 2],
    [pork.id, 1],
    [beer, 2],
  ])
  await page.reload()
  const strip = page.getByRole('region', { name: 'Vé buffet' })
  await expect(page.getByText('Trong vé').first()).toBeVisible()
  await shot(page, '31-3-ban-co-ve', [
    strip.getByText('5 khách, 4 vé'),
    strip.getByRole('button', { name: 'Bán thêm vé' }),
    strip.getByRole('button', { name: 'Việc khác với vé' }),
    page.getByText('Trong vé', { exact: true }).first(),
  ])

  const [second, third] = [await open(await table('Bàn 2', 2)), await open(await table('Bàn 3', 3))]
  await sell(second.orderId, 4, 4)
  await sell(third.orderId, 2, 2)
  buffetBack(second.orderId, 110)
  buffetBack(third.orderId, 121)
  await page.goto(`/shops/${shop.id}/tables`)
  await shot(page, '31-4-sap-het-gio', [
    page.getByRole('button', { name: /^Sắp hết giờ/ }),
    page.getByText('Hết giờ', { exact: true }),
  ])

  await page.goto(`/shops/${shop.id}/tables/${third.session}`)
  await strip.getByRole('button', { name: 'Thêm giờ' }).click()
  await page.getByRole('radio', { name: 'Món ra chậm' }).check()
  await shot(page, '31-5-them-gio', [
    sheet.getByText('15 phút', { exact: true }),
    sheet.getByText('Món ra chậm'),
  ])
  await sheet.getByRole('button', { name: 'Bỏ qua' }).click()

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await phonePage(browser, 'http://localhost:5174')
  await guest.goto(`/#${code}`)
  await shot(guest, '31-6-khach-goi', [
    guest.getByText(/^Buffet lẩu nướng 299, còn/),
    guest.getByRole('button', { name: 'Thêm Bò nướng lá lốt' }),
  ])

  await page.goto(`/shops/${shop.id}/tables/${first.session}`)
  const { lines } = await shop.api<{ lines: { id: string; status: string }[] }>(
    'GET',
    `${shop.at}/orders/${first.orderId}`,
  )
  for (const l of lines.filter((x) => x.status !== 'SERVED')) {
    await shop.api('PUT', `${shop.at}/order-lines/${l.id}/status`, { status: 'SERVED' })
  }
  await page.reload()
  await page.getByRole('button', { name: /^Thu 1\.096\.000/ }).click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  await page.getByRole('radio', { name: 'Khách về trước, không ăn' }).check()
  await shot(page, '31-7-thieu-ve', [
    sheet.getByText('Khách về trước, không ăn'),
    sheet.getByRole('button', { name: 'Vẫn đóng' }),
  ])
})
