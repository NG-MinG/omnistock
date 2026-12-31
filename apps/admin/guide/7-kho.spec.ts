import { randomUUID } from 'node:crypto'
import { newPerson, call as sendAs } from '../../../infra/local/acceptance/lib.ts'
import { act, expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('kho', async ({ page, browser }) => {
  const shop = await sampleShop()
  const keeper = await hire(shop, 'WAREHOUSE')
  const { items } = await shop.api<{ items: { id: string; name: string }[] }>('GET', '/menu')
  const pho = items.find((i) => i.name === 'Phở bò')?.id
  const stock = { beef: randomUUID(), noodle: randomUUID(), beer: randomUUID() }
  const add = (id: string, name: string, unit: string, lowAt: number) =>
    shop.api('PUT', `/stock-items/${id}`, { name, unit, lowAt, active: true })
  await add(stock.beef, 'Thịt bò', 'g', 2_000)
  await add(stock.noodle, 'Bánh phở', 'g', 1_000)
  await add(stock.beer, 'Bia Hà Nội', 'lon', 24)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  await act(page, 'Thêm nguyên liệu')
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Tên').fill('Trân châu')
  await sheet.getByLabel('Thêm ảnh').setInputFiles('preview/anh-mon.jpg')
  await shot(page, '7-1-them-nguyen-lieu', [
    sheet.getByText('Đổi ảnh'),
    sheet.getByLabel('Tên'),
    sheet.getByRole('group', { name: /Tính theo/ }),
    sheet.getByLabel(/Nhắc khi còn/),
  ])
  await sheet.getByRole('button', { name: 'Lưu nguyên liệu' }).click()
  await expect(sheet).toHaveCount(0)

  await act(page, 'Nhập tồn từ Excel')
  await page
    .getByLabel('Dán bảng')
    .fill(
      [
        'Tên\tĐơn vị\tTồn\tNhắc khi còn dưới\tGiá vốn\tHạn dùng',
        'Tôm sú\tkg\t12,5\t2\t320.000\t31/12/2030',
        'Nước mắm\tlít\t20\t\t45.000',
        'Khăn giấy\tgói\t1.200\t100',
        'Đường\tkg\t1.250\t',
      ].join('\n'),
    )
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await shot(page, '7-1b-nhap-ton', [
    sheet.getByRole('button', { name: 'Sửa bảng' }),
    sheet.getByRole('region', { name: 'Tồn đầu kỳ' }),
    sheet.getByRole('button', { name: 'Ghi 3 nguyên liệu' }),
  ])
  // Chỉ chụp bản xem trước: các ảnh sau cần kho ít mặt hàng cho dễ nhìn.
  await page.goto(`/shops/${shop.id}/stock`)

  await page.getByRole('button', { name: 'Định lượng' }).click()
  await page.getByRole('button', { name: /^Phở bò/ }).click()
  await sheet.getByLabel('Số lượng Thịt bò').fill('100')
  await sheet.getByLabel('Số lượng Bánh phở').fill('200')
  await shot(page, '7-2-dinh-luong', [
    sheet.getByRole('listitem').filter({ hasText: 'Thịt bò' }),
    sheet.getByRole('button', { name: 'Lưu định lượng' }),
  ])
  await sheet.getByRole('button', { name: 'Lưu định lượng' }).click()
  await expect(sheet).toHaveCount(0)

  const paper = (kind: string, lines: [string, number][], reason: string | null = null) =>
    keeper('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
      kind,
      reason,
      lines: lines.map(([stockItemId, quantity]) => ({ stockItemId, quantity })),
    })
  await paper('RECEIPT', [
    [stock.beef, 5_000],
    [stock.noodle, 6_000],
    [stock.beer, 20],
  ])
  expect(pho).toBeTruthy()
  // Ghi giá để hao hụt ra được tiền.
  const [receipt] = await shop.api<{ id: string }[]>('GET', `${shop.at}/stock-documents`)
  await shop.api('PUT', `${shop.at}/stock-documents/${receipt?.id}/bills/${randomUUID()}`, {
    lines: [
      { stockItemId: stock.beef, amount: 1_250_000 },
      { stockItemId: stock.noodle, amount: 120_000 },
      { stockItemId: stock.beer, amount: 220_000 },
    ],
  })
  await shop.seat(4)

  const keeperPage = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    })
  ).newPage()
  await signIn(keeperPage, 'thu.ngan', `/shops/${shop.id}/stock`)
  await expect(keeperPage.getByText('Sắp hết', { exact: true })).toBeVisible()
  await shot(keeperPage, '7-3-man-thu-kho', [
    keeperPage.getByRole('button', { name: 'Nhập', exact: true }),
    keeperPage.getByRole('button', { name: 'Xuất', exact: true }),
    keeperPage.getByRole('button', { name: /^Việc khác/ }),
    keeperPage.getByRole('row').filter({ hasText: 'Bia Hà Nội' }),
  ])
  await keeperPage.getByRole('button', { name: 'Xuất', exact: true }).click()
  const form = keeperPage.getByRole('dialog')
  await form.getByRole('radio', { name: 'Hỏng' }).check()
  await form.getByLabel('Số lượng Thịt bò').fill('0,4')
  await form.getByLabel('Chụp ảnh hàng').setInputFiles('preview/anh-mon.jpg')
  await expect(form.getByText('Chụp lại')).toBeVisible()
  await form.getByLabel(/Ghi chú/).fill('Tủ mát mất điện')
  await shot(keeperPage, '7-4-xuat-kho', [
    form.getByRole('group', { name: 'Lý do' }),
    form.getByRole('listitem').filter({ hasText: 'Thịt bò' }),
    form.getByText('Chụp lại'),
    form.getByRole('button', { name: 'Xuất kho' }),
  ])
  await form.getByRole('button', { name: 'Xuất kho' }).click()
  await expect(form).toHaveCount(0)
  await paper('COUNT', [
    [stock.noodle, 5_000],
    [stock.beer, 20],
  ])

  await page.goto(`/shops/${shop.id}/approvals`)
  await expect(page.getByText('thiếu 200 g')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xem ảnh hàng' }).locator('img')).toBeVisible()
  await shot(page, '7-5-duyet-kho', [
    page.getByRole('button', { name: 'Xem ảnh hàng' }),
    page.getByRole('button', { name: 'Cho xuất' }),
    page.getByText('thiếu 200 g'),
    page.getByRole('button', { name: 'Sửa sổ theo số đếm' }),
  ])
  await page.getByRole('button', { name: 'Cho xuất' }).click()
  await page.getByRole('button', { name: 'Sửa sổ theo số đếm' }).click()
  await expect(page.getByText('Không có việc nào đang chờ')).toBeVisible()

  await page.goto(`/shops/${shop.id}/stock?view=movements`)
  await expect(page.getByRole('cell', { name: 'Thịt bò' })).toBeVisible()
  await shot(page, '7-6-xuat-nhap', [
    page.getByLabel('Khoảng thời gian'),
    page.getByRole('columnheader', { name: 'Hao hụt' }),
    page.getByRole('columnheader', { name: 'Lệch đếm' }),
  ])
  await page.getByRole('button', { name: 'Tồn' }).click()
  await page.getByRole('button', { name: /^Thịt bò/ }).click()
  await expect(sheet.getByText('Tủ mát mất điện')).toBeVisible()
  await shot(page, '7-7-the-kho', [sheet.getByRole('listitem').first()])
  await page.keyboard.press('Escape')

  // Hai người bếp khai thêm, để có người mà so.
  const lose = async (send: (path: string, body: unknown) => Promise<unknown>, grams: number) => {
    const id = randomUUID()
    const lines = [{ stockItemId: stock.beef, quantity: grams }]
    await send(`${shop.at}/stock-documents/${id}`, { kind: 'ISSUE', reason: 'SPOILED', lines })
    await shop.api('PUT', `${shop.at}/stock-documents/${id}/decision`, { approve: true })
  }
  for (const grams of [120, 160]) {
    const cook = await newPerson('bep')
    const { code } = await shop.api<{ code: string }>('POST', '/invitations', {
      email: cook.email,
      role: 'KITCHEN',
      storeIds: [shop.store],
    })
    await sendAs(cook, shop.id, 'POST', '/invitations/accept', { code })
    await lose((path, body) => sendAs(cook, shop.id, 'PUT', path, body), grams)
  }
  for (const grams of [100, 150]) await lose((path, body) => keeper('PUT', path, body), grams)
  await page.reload()
  await page.getByRole('button', { name: 'Ra vào' }).click()
  await page.getByRole('button', { name: 'Theo người' }).click()
  const flag = page.getByText(/^Gấp \d+ lần người khác/)
  await expect(flag).toBeVisible()
  await shot(page, '7-8-theo-nguoi', [
    page.getByRole('button', { name: 'Theo người' }),
    flag,
    page.getByText('Đếm thiếu', { exact: true }),
    page.getByText('Thiếu ảnh', { exact: true }).locator('visible=true').first(),
  ])
  await page.getByRole('button', { name: /^thu\.ngan/ }).click()
  await expect(sheet.getByRole('list', { name: 'Phiếu' }).getByRole('listitem')).toHaveCount(3)
  await expect(sheet.getByRole('button', { name: 'Xem ảnh hàng' }).locator('img')).toBeVisible()
  await shot(page, '7-9-phieu-cua-mot-nguoi', [
    sheet.getByText(/Mức chung/),
    sheet.getByRole('listitem').first(),
    sheet.getByRole('button', { name: 'Xem ảnh hàng' }),
  ])
})

test('chuyển kho', async ({ page, browser }) => {
  const shop = await sampleShop()
  const second = randomUUID()
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  await hire({ ...shop, store: second }, 'WAREHOUSE')
  const stock = { beef: randomUUID(), beer: randomUUID() }
  await shop.api('PUT', `/stock-items/${stock.beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 2_000,
    active: true,
  })
  await shop.api('PUT', `/stock-items/${stock.beer}`, {
    name: 'Bia Hà Nội',
    unit: 'lon',
    lowAt: 24,
    active: true,
  })
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [
      { stockItemId: stock.beef, quantity: 12_000 },
      { stockItemId: stock.beer, quantity: 96 },
    ],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock?store=${shop.store}`)
  await act(page, 'Chuyển kho')
  await page.getByLabel('Số lượng Thịt bò').fill('5')
  await page.getByLabel('Số lượng Bia Hà Nội').fill('48')
  const send = page.getByRole('button', { name: 'Chuyển đi', exact: true })
  await shot(page, '7-10-chuyen-di', [
    page.getByLabel('Chuyển đến'),
    page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Thịt bò' }),
    send,
  ])
  await send.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const keeper = await (
    await browser.newContext({
      baseURL: 'http://localhost:5173',
      viewport: { width: 1180, height: 760 },
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    })
  ).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}/stock?view=transfers`)
  await keeper.getByRole('button', { name: 'Từ Chi nhánh 1' }).click()
  await keeper.getByLabel('Số lượng Thịt bò').fill('4,8')
  await keeper.getByLabel('Số lượng Bia Hà Nội').fill('48')
  const take = keeper.getByRole('button', { name: 'Nhận vào kho' })
  await shot(keeper, '7-11-nhan-hang-chuyen', [
    keeper.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Thịt bò' }),
    take,
  ])
  await take.click()
  await expect(keeper.getByRole('dialog')).toHaveCount(0)
  await keeper.context().close()

  await shop.api('PUT', `${shop.at}/stock-transfers/${randomUUID()}`, {
    toStoreId: second,
    lines: [{ stockItemId: stock.beer, quantity: 12 }],
  })
  await page.goto(`/shops/${shop.id}/stock?store=${shop.store}&view=transfers`)
  const wrong = page.getByText('Lệch 1 thứ')
  await expect(wrong).toBeVisible()
  await shot(page, '7-12-phieu-chuyen', [
    page.getByRole('button', { name: /^Chuyển đến/ }),
    page.getByText('Bia Hà Nội 12 lon'),
    wrong,
  ])
})

test('hạn dùng', async ({ page }) => {
  const shop = await sampleShop()
  const inDays = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
    })
  const stock = { milk: randomUUID(), beer: randomUUID() }
  await shop.api('PUT', `/stock-items/${stock.milk}`, {
    name: 'Sữa tươi',
    unit: 'hộp',
    lowAt: 10,
    active: true,
    tracksExpiry: true,
  })
  await shop.api('PUT', `/stock-items/${stock.beer}`, {
    name: 'Bia Hà Nội',
    unit: 'lon',
    lowAt: 24,
    active: true,
    tracksExpiry: true,
  })
  const receive = (stockItemId: string, quantity: number, expiresOn: string, lot?: string) =>
    shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
      kind: 'RECEIPT',
      lines: [{ stockItemId, quantity, expiresOn, lot }],
    })
  await receive(stock.milk, 6, inDays(-1), 'ST1125A')
  await receive(stock.beer, 48, inDays(5), 'HN0725-02')
  await receive(stock.beer, 240, inDays(160), 'HN1226-05')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock?store=${shop.store}`)
  await page.getByRole('button', { name: 'Nhập', exact: true }).click()
  await page.getByLabel('Số lượng Sữa tươi').fill('24')
  const day = page.getByLabel('Hạn dùng Sữa tươi', { exact: true })
  await day.pressSequentially(inDays(12).split('-').reverse().join(''))
  const lot = page.getByLabel('Số lô Sữa tươi', { exact: true })
  await lot.fill('ST1226C')
  const more = page.getByRole('button', { name: 'Thêm lô Sữa tươi' })
  await more.click()
  const second = page.getByLabel('Số lượng lô 2 Sữa tươi')
  await second.fill('12')
  await page
    .getByLabel('Hạn dùng Sữa tươi lô 2')
    .pressSequentially(inDays(40).split('-').reverse().join(''))
  await page.getByLabel('Số lô Sữa tươi lô 2').fill('ST0127A')
  await shot(page, '7-13-nhap-co-han', [page.getByLabel('Số lượng Sữa tươi'), day, lot, more])
  await page.goto(`/shops/${shop.id}/stock?store=${shop.store}&view=expiry`)
  const late = page.getByText('Quá 1 ngày')
  await expect(late).toBeVisible()
  await shot(page, '7-14-han-dung', [
    page.getByRole('button', { name: 'Hạn 2 việc chờ' }),
    page.getByRole('button', { name: 'Sữa tươi', exact: true }),
    page.getByText('6 hộp'),
    page.getByRole('button', { name: /^Bỏ đợt Sữa tươi/ }),
  ])
  await act(page, 'Tra số lô')
  const search = page.getByLabel('Số lô in trên vỏ')
  await search.fill('hn0725')
  await expect(page.getByText('HN0725-02')).toBeVisible()
  await shot(page, '7-16-tra-lo', [
    search,
    page.getByRole('dialog').getByRole('listitem').first(),
    page
      .getByRole('dialog')
      .getByText(/48 lon/)
      .first(),
  ])
})

test('hết theo kho', async ({ page }) => {
  const shop = await sampleShop()
  const { items } = await shop.api<{ items: { id: string; name: string }[] }>('GET', '/menu')
  const pho = items.find((i) => i.name === 'Phở bò')?.id
  const beef = randomUUID()
  await shop.api('PUT', `/stock-items/${beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 0,
    active: true,
  })
  await shop.api('PUT', `/recipes/${pho}`, {
    target: 'ITEM',
    otherCost: 0,
    lines: [{ stockItemId: beef, quantity: 100 }],
  })
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: beef, quantity: 60 }],
  })
  await shop.api('PUT', '/settings', {
    storeId: null,
    changes: [{ name: 'SOLD_OUT_BY_STOCK', value: 1 }],
  })
  const { session } = await shop.seat(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}?view=add-items`)
  const tile = page.getByRole('button', { name: /Phở bò.*Kho báo hết/ })
  await expect(tile).toBeVisible()
  await shot(page, '7-15-kho-bao-het', [tile])
})
