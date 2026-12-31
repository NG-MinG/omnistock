import { randomUUID } from 'node:crypto'
import { act, choose, expect, rowOf, scan, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('bán lẻ: hàng hóa, nhiều cỡ màu, in tem, bán ở quầy, quét kho', async ({ page }) => {
  test.setTimeout(120_000)
  const shop = await sampleShop()
  const retail = randomUUID()
  await shop.api('PUT', `/menu/categories/${retail}`, {
    name: 'Hàng bán lẻ',
    position: 3,
    active: true,
  })
  const [water, cookies] = [randomUUID(), randomUUID()]
  const goods = (id: string, name: string, price: number, more: object) =>
    shop.api('PUT', `/menu/items/${id}`, {
      categoryId: retail,
      name,
      price,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods: more,
    })
  await goods(water, 'Nước suối 500 ml', 10_000, { unit: 'chai', barcodes: ['8930000000017'] })
  await goods(cookies, 'Bánh quy bơ', 45_000, { unit: 'hộp', barcodes: ['8930000000024'] })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  const sheet = page.getByRole('dialog')
  await act(page, 'Thêm hàng hóa')
  await sheet.getByLabel(/^Tên (món|hàng)/).fill('Nước suối, thùng 24 chai')
  await sheet.getByLabel(/^Giá bán/).fill('210000')
  await choose(sheet.getByLabel('Nhóm', { exact: true }), 'Hàng bán lẻ')
  await sheet.getByLabel('Mã vạch').fill('8930000000031')
  await sheet.getByLabel('Đơn vị').fill('thùng')
  await choose(sheet.getByLabel('Là thùng, lốc của'), 'Nước suối 500 ml')
  await sheet.getByLabel(/^Có bao nhiêu/).fill('24')
  await sheet.getByLabel('Mã vạch').scrollIntoViewIfNeeded()
  await shot(page, '12-1-hang-hoa', [
    sheet.getByRole('switch', { name: 'Bán nguyên món' }),
    sheet.getByLabel('Mã vạch'),
    sheet.getByLabel('Đơn vị'),
    sheet.getByLabel('Là thùng, lốc của'),
    sheet.getByRole('button', { name: 'Lưu hàng' }),
  ])
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet).toHaveCount(0)

  await rowOf(page, 'Nước suối 500 ml').getByRole('button', { name: 'Nước suối 500 ml' }).click()
  const more = sheet.getByRole('button', { name: 'Thêm mức' })
  await more.click()
  await sheet.getByLabel('Mức 1: mua từ').fill('12')
  await sheet.getByLabel('Mức 1: giá mỗi chai').fill('9000')
  await more.click()
  await sheet.getByLabel('Mức 2: mua từ').fill('48')
  await sheet.getByLabel('Mức 2: giá mỗi chai').fill('8500')
  await sheet.getByLabel('Mức 2: mua từ').scrollIntoViewIfNeeded()
  await shot(page, '12-9-gia-si', [
    more,
    sheet.getByLabel('Mức 1: mua từ'),
    sheet.getByLabel('Mức 1: giá mỗi chai'),
  ])
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet).toHaveCount(0)

  await act(page, 'Thêm hàng nhiều cỡ, màu')
  await sheet.getByLabel('Tên hàng').fill('Áo thun Quán Bà Lan')
  await sheet.getByLabel('Giá bán chung').fill('150000')
  await choose(sheet.getByLabel('Nhóm', { exact: true }), 'Hàng bán lẻ')
  await sheet.getByLabel('Thêm giá trị Màu').fill('Đen, Trắng,')
  await sheet.getByLabel('Thêm giá trị Cỡ').fill('M, L,')
  await sheet.getByLabel('Giá Đen, L').fill('160000')
  await sheet.getByLabel('Giá Trắng, L').fill('160000')
  await shot(page, '12-2-nhieu-loai', [
    sheet.getByLabel('Giá bán chung'),
    sheet.getByRole('group', { name: 'Thuộc tính Màu' }),
    sheet.getByRole('group', { name: 'Thuộc tính Cỡ' }),
  ])
  for (const kind of ['Đen, M', 'Đen, L', 'Trắng, M', 'Trắng, L']) {
    await sheet.getByRole('button', { name: `Tạo mã cho ${kind}` }).click()
  }
  await sheet.getByRole('switch', { name: 'Bán Trắng, L' }).click()
  await sheet.getByLabel('Giá Đen, M').scrollIntoViewIfNeeded()
  await sheet.getByRole('switch', { name: 'Bán Trắng, L' }).scrollIntoViewIfNeeded()
  await shot(page, '12-3-gia-ma-tung-loai', [
    sheet.getByLabel('Giá Đen, L'),
    sheet.getByLabel('Mã vạch Đen, L'),
    sheet.getByRole('switch', { name: 'Bán Trắng, L' }),
    sheet.getByRole('button', { name: 'Lưu hàng' }),
  ])
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet).toHaveCount(0)

  await act(page, 'In tem mã vạch')
  await sheet.getByLabel('Số tem Áo thun Quán Bà Lan (Đen, M)').fill('10')
  await sheet.getByLabel('Số tem Áo thun Quán Bà Lan (Đen, L)').fill('5')
  await shot(page, '12-4-in-tem', [
    sheet.getByRole('group', { name: 'Giấy' }),
    sheet.getByLabel('Số tem Áo thun Quán Bà Lan (Đen, M)'),
    sheet.getByRole('button', { name: 'In 15 tem' }),
  ])
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Bánh quy bơ/ })).toBeVisible()
  await scan(page, '8930000000031')
  await scan(page, '8930000000024')
  await page.getByRole('button', { name: /^Áo thun/ }).click()
  await page.getByRole('radio', { name: 'Đen' }).check()
  await page.getByRole('radio', { name: 'M', exact: true }).check()
  await page.getByRole('button', { name: /^Thêm 150\.000/ }).click()
  await expect(sheet).toHaveCount(0)
  await page.getByLabel('Khách đưa').fill('500000')
  await shot(page, '12-5-quay', [
    page.getByLabel('Tìm hàng, mã vạch'),
    page.getByRole('region', { name: 'Hàng khách mua' }).getByRole('list'),
    page.getByLabel('Khách đưa'),
    page.getByRole('button', { name: /^Thu / }),
    page.getByRole('button', { name: 'Việc khác với đơn này' }),
  ])
  await page.getByRole('button', { name: /^Thu / }).click()
  await expect(page.getByText(/^Quầy 1, đã thu/)).toBeVisible()
  await shot(page, '12-6-thoi-tien', [
    page.getByText('Thối lại').locator('..'),
    page.getByRole('button', { name: 'Khách tiếp theo' }),
  ])

  await page.goto(`/shops/${shop.id}/stock`)
  await page.getByRole('button', { name: 'Nhập', exact: true }).click()
  await expect(sheet.getByLabel('Số lượng Nước suối 500 ml')).toBeVisible()
  await scan(page, '8930000000031')
  await expect(sheet.getByText('Nước suối 500 ml: 24 chai')).toBeVisible()
  await shot(page, '12-7-quet-kho', [
    sheet.getByText(/^Nước suối 500 ml: /),
    sheet.getByLabel('Số lượng Nước suối 500 ml'),
  ])
})

test('bán máy: đặt bảo hành, ghi serial, tra lại', async ({ page }) => {
  test.setTimeout(120_000)
  const shop = await sampleShop()
  const [group, drill] = [randomUUID(), randomUUID()]
  await shop.api('PUT', `/menu/categories/${group}`, { name: 'Máy', position: 3, active: true })
  await shop.api('PUT', `/menu/items/${drill}`, {
    categoryId: group,
    name: 'Máy khoan cầm tay',
    price: 900_000,
    position: 1,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'cái', barcodes: ['8930000000918'], warrantyMonths: 12 },
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await rowOf(page, 'Máy khoan cầm tay').getByRole('button', { name: 'Máy khoan cầm tay' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Thời hạn bảo hành').scrollIntoViewIfNeeded()
  await shot(page, '12-10-bao-hanh', [
    sheet.getByRole('switch', { name: 'Ghi số serial' }),
    sheet.getByLabel('Thời hạn bảo hành'),
  ])

  const sale = randomUUID()
  await shop.api('PUT', `${shop.at}/counter-sales/${sale}`, {
    lines: [{ itemId: drill, optionIds: [], quantity: 2 }],
  })
  await shop.api('PUT', `${shop.at}/orders/${sale}/warranties/${randomUUID()}`, {
    itemId: drill,
    serial: 'MK-2026-00471',
  })
  await page.goto(`/shops/${shop.id}/orders/${sale}`)
  await shot(page, '12-11-ghi-serial', [
    page.getByLabel('Serial của Máy khoan cầm tay'),
    page.getByText(/^Bảo hành tới /),
    page.getByRole('button', { name: 'Bỏ serial MK-2026-00471' }),
  ])
})

test('bán theo cân: đặt giá một kg, cân ở quầy', async ({ page }) => {
  test.setTimeout(120_000)
  const shop = await sampleShop()
  const group = randomUUID()
  await shop.api('PUT', `/menu/categories/${group}`, { name: 'Thịt', position: 3, active: true })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  const sheet = page.getByRole('dialog')
  await act(page, 'Thêm hàng hóa')
  await sheet.getByLabel(/^Tên (món|hàng)/).fill('Thịt ba chỉ')
  await choose(sheet.getByLabel('Nhóm', { exact: true }), 'Thịt')
  await sheet.getByRole('radio', { name: 'Kg' }).check()
  await sheet.getByLabel(/^Giá một kg/).fill('185000')
  await sheet.getByLabel('Mã vạch').fill('2000017')
  await shot(page, '12-12-ban-theo-can', [
    sheet.getByLabel(/^Giá một kg/),
    sheet.getByRole('group', { name: 'Bán theo' }),
    sheet.getByLabel('Mã vạch'),
  ])
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  await page
    .getByRole('button', { name: /^Thịt ba chỉ/ })
    .first()
    .click()
  await sheet.getByLabel('Số cân').fill('1,25')
  await shot(page, '12-13-nhap-so-can', [
    sheet.getByLabel('Số cân'),
    sheet.getByRole('button', { name: /^Thêm 231/ }),
  ])
  await sheet.getByRole('button', { name: /^Thêm 231/ }).click()
  await expect(sheet).toHaveCount(0)
  await scan(page, '2000017008004')
  await shot(page, '12-14-gio-co-hang-can', [
    page.getByRole('button', { name: /^0,8 kg/ }),
    page.getByRole('button', { name: /^Bỏ Thịt ba chỉ 0,8/ }),
  ])
})
