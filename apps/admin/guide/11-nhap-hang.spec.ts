import { randomUUID } from 'node:crypto'
import { receivedBack } from '../../../infra/local/sql'
import { act, choose, expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('nhập hàng, công nợ, lãi gộp', async ({ page, browser }) => {
  test.setTimeout(120_000)
  const shop = await sampleShop()
  await hire(shop, 'WAREHOUSE')
  const { items } = await shop.api<{ items: { id: string; name: string }[] }>('GET', '/menu')
  const dish = (name: string) => items.find((i) => i.name === name)?.id ?? ''
  const [beef, noodle, beer] = [randomUUID(), randomUUID(), randomUUID()]
  const stock = (id: string, name: string, unit: string) =>
    shop.api('PUT', `/stock-items/${id}`, { name, unit, lowAt: 0, active: true })
  await stock(beef, 'Thịt bò', 'g')
  await stock(noodle, 'Bánh phở', 'g')
  await stock(beer, 'Bia Hà Nội', 'lon')
  const [butcher, depot] = [randomUUID(), randomUUID()]
  const supplier = (id: string, name: string, phone: string) =>
    shop.api('PUT', `/suppliers/${id}`, { name, phone, active: true })
  await supplier(butcher, 'Lò bò cô Hoa', '0903 111 222')
  await supplier(depot, 'Đại lý bia Tư Béo', '0912 345 678')

  type Line = { stockItemId: string; quantity: number; amount: number }
  /** Nhận và ghi giá xong một phiếu. */
  const bought = async (from: string, lines: Line[], daysAgo = 0) => {
    const id = randomUUID()
    await shop.api('PUT', `${shop.at}/stock-documents/${id}`, {
      kind: 'RECEIPT',
      supplierId: from,
      lines: lines.map(({ stockItemId, quantity }) => ({ stockItemId, quantity })),
    })
    if (daysAgo) receivedBack(id, daysAgo)
    await shop.api('PUT', `${shop.at}/stock-documents/${id}/bills/${randomUUID()}`, {
      supplierId: from,
      lines: lines.map(({ stockItemId, amount }) => ({ stockItemId, amount })),
    })
  }
  await bought(butcher, [
    { stockItemId: beef, quantity: 10_000, amount: 2_500_000 },
    { stockItemId: noodle, quantity: 20_000, amount: 300_000 },
  ])
  await bought(depot, [{ stockItemId: beer, quantity: 96, amount: 1_152_000 }], 12)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/purchasing`)
  const sheet = page.getByRole('dialog')
  await act(page, 'Nhập từ Excel')
  await page
    .getByLabel('Dán bảng')
    .fill(
      'Tên\tSố điện thoại\tCòn nợ\nRau sạch chị Lý\t0933 444 555\t1.200.000\nGas Tám Lửa\t0909 777 888\t\nLò bò cô Hoa\t0903 111 222\t2.500.000',
    )
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await shot(page, '11-0-nhap-nha-cung-cap', [
    sheet.getByRole('region', { name: /Bỏ qua/ }),
    sheet.getByRole('region', { name: 'Nhà cung cấp' }),
    sheet.getByRole('button', { name: 'Thêm 2 nhà cung cấp' }),
  ])
  // Chỉ chụp bản xem trước: các ảnh sau cần sổ nợ ít người cho dễ nhìn.
  await page.goto(`/shops/${shop.id}/purchasing?view=purchase-orders`)
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).first().click()
  await choose(sheet.getByLabel('Nhà cung cấp'), 'Lò bò cô Hoa')
  await sheet.getByLabel('Số lượng Thịt bò').fill('10')
  await sheet.getByLabel('Giá hẹn Thịt bò').fill('2500000')
  await shot(page, '11-1-dat-hang', [
    sheet.getByLabel('Nhà cung cấp'),
    sheet.getByRole('listitem').filter({ hasText: 'Thịt bò' }),
    sheet.getByRole('button', { name: 'Ghi đơn đặt' }),
  ])
  await sheet.getByRole('button', { name: 'Ghi đơn đặt' }).click()
  await expect(sheet).toHaveCount(0)

  const keeperPage = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    })
  ).newPage()
  await signIn(keeperPage, 'thu.ngan', `/shops/${shop.id}/stock`)
  await keeperPage.getByRole('button', { name: 'Nhập', exact: true }).click()
  const form = keeperPage.getByRole('dialog')
  const source = form.getByLabel('Lấy từ')
  await choose(source, /Đặt \d/)
  await form.getByLabel('Số lượng Thịt bò').fill('8')
  await shot(keeperPage, '11-2-nhan-hang', [
    source,
    form.getByRole('listitem').filter({ hasText: 'Thịt bò' }),
    form.getByRole('button', { name: 'Nhập kho' }),
  ])
  await form.getByRole('button', { name: 'Nhập kho' }).click()
  await expect(form).toHaveCount(0)
  await keeperPage.context().close()

  await page.goto(`/shops/${shop.id}/purchasing?view=receipts`)
  const waiting = page.getByRole('row').filter({ hasText: 'Chờ ghi giá' })
  await waiting.getByRole('button', { name: 'Lò bò cô Hoa' }).click()
  await sheet.getByLabel('Thành tiền Thịt bò').fill('2320000')
  await expect(sheet.getByText('đắt hơn mọi khi 16%')).toBeVisible()
  await shot(page, '11-3-ghi-gia', [
    sheet.getByText('8 kg / đặt 10 kg'),
    sheet.getByLabel('Thành tiền Thịt bò'),
    sheet.getByText('đắt hơn mọi khi 16%'),
    sheet.getByRole('button', { name: /^Ghi nợ/ }),
  ])
  await sheet.getByRole('button', { name: /^Ghi nợ/ }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Công nợ' }).click()
  await shot(page, '11-4-cong-no', [
    page.getByText('Đang nợ').locator('..'),
    page.getByText('Chờ ghi giá').locator('..'),
    page.getByRole('row').filter({ hasText: 'Lò bò cô Hoa' }),
  ])
  await page.getByRole('button', { name: 'Đại lý bia Tư Béo' }).click()
  await sheet.getByRole('button', { name: /^Việc khác/ }).click()
  await page.getByRole('menuitem', { name: 'Sửa nhà cung cấp' }).click()
  await sheet.getByLabel('Được nợ').fill('10')
  await shot(page, '11-8-han-tra', [
    sheet.getByLabel('Được nợ'),
    sheet.getByRole('button', { name: 'Lưu nhà cung cấp' }),
  ])
  await sheet.getByRole('button', { name: 'Lưu nhà cung cấp' }).click()
  await expect(sheet.getByText(/^Quá hạn/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await shot(page, '11-9-toi-han', [
    page.getByText('Quá hạn trả', { exact: true }).locator('..'),
    page.getByRole('button', { name: /^Tới hạn trả/ }),
    page
      .getByText(/^Quá hạn 1/)
      .filter({ visible: true })
      .last(),
  ])
  await page.getByRole('button', { name: 'Lò bò cô Hoa' }).click()
  await sheet.getByRole('button', { name: 'Ghi đã trả' }).click()
  await page.getByRole('radio', { name: 'Chuyển khoản' }).check()
  await page.getByLabel('Số tiền').fill('3000000')
  await page.getByRole('button', { name: /^Ghi đã trả 3\.000\.000/ }).click()
  await expect(sheet.getByText('Đã trả chuyển khoản')).toBeVisible()
  await shot(page, '11-5-so-no', [
    sheet.getByText('Nợ 2.120.000 ₫').first(),
    sheet.getByRole('listitem').first(),
    sheet.getByRole('button', { name: 'Ghi đã trả' }),
    sheet.getByRole('button', { name: /^Việc khác/ }),
  ])

  await sheet.getByRole('button', { name: /^Việc khác/ }).click()
  await page.getByRole('menuitem', { name: 'Sửa nhà cung cấp' }).click()
  await sheet.getByLabel('Người liên hệ').fill('Anh Tài giao hàng')
  await sheet.getByLabel('Địa chỉ').fill('Sạp 12, chợ Bến Thành')
  await sheet.getByLabel('Mã số thuế').fill('0312345678')
  await sheet.getByLabel('Ghi chú').fill('Giao trước 6 giờ sáng')
  await sheet.getByRole('button', { name: 'Lưu nhà cung cấp' }).click()
  const profile = sheet.getByRole('button', { name: 'Hồ sơ' })
  await profile.click()
  await expect(sheet.getByText('Anh Tài giao hàng')).toBeVisible()
  await shot(page, '11-10-ho-so', [profile, sheet.getByRole('link', { name: '0903 111 222' })])

  const recipe = (id: string, lines: [string, number][]) =>
    shop.api('PUT', `/recipes/${id}`, {
      target: 'ITEM',
      lines: lines.map(([stockItemId, quantity]) => ({ stockItemId, quantity })),
    })
  await recipe(dish('Phở bò'), [
    [beef, 100],
    [noodle, 200],
  ])
  await recipe(dish('Bia Hà Nội'), [[beer, 1]])
  await page.goto(`/shops/${shop.id}/stock?view=recipes`)
  await page.getByRole('button', { name: /^Phở bò/ }).click()
  await sheet.getByLabel(/^Chi phí nhỏ/).fill('3000')
  await shot(page, '11-6-chi-phi-nho', [
    sheet.getByLabel(/^Chi phí nhỏ/),
    sheet.getByRole('button', { name: 'Lưu định lượng' }),
  ])
  await sheet.getByRole('button', { name: 'Lưu định lượng' }).click()
  await expect(sheet).toHaveCount(0)

  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const sold: [string, number][] = [
    ['Phở bò', 24],
    ['Bia Hà Nội', 30],
    ['Bún chả', 6],
  ]
  for (const [name, quantity] of sold) {
    const id = randomUUID()
    const { due } = await shop.api<{ due: number }>('PUT', `${shop.at}/takeaways/${id}`, {
      lines: [{ itemId: dish(name), quantity, optionIds: [] }],
    })
    await shop.api('PUT', `${shop.at}/orders/${id}/payments/${randomUUID()}`, {
      amount: due,
      tendered: due,
    })
    await shop.api('PUT', `${shop.at}/takeaways/${id}/handed-over`)
  }
  await page.goto(`/shops/${shop.id}/reports?view=margin`)
  const unknown = page.getByRole('button', { name: /^Thiếu giá vốn/ })
  await expect(unknown).toBeVisible()
  await shot(page, '11-7-lai-gop', [
    page.getByText('Lãi gộp ước tính').locator('..'),
    page.getByText('Chưa tính được').locator('..'),
    page.getByRole('row').filter({ hasText: 'Phở bò' }),
    unknown,
  ])
})
