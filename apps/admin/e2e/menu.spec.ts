import {
  act,
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hireCashier,
  openShop,
  rowOf,
  signIn,
  test,
} from './support'

test('chủ quán thêm nhóm, thêm món, đổi giá, xem lịch sử', async ({ page }) => {
  const shop = await openShop('Quán Thực Đơn')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Thêm hàng', exact: true }).click()
  await page.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(page.getByText('Nhập giá, hàng miễn phí')).toBeVisible()
  await expect(page.getByLabel('Tên hàng')).toBeFocused()

  const odd = '<img src=x onerror=alert(1)>'
  await page.getByLabel('Tên hàng').fill(odd)
  await page.getByLabel('Giá bán').fill('45000')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu hàng' }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(odd)).toHaveCount(1)

  await page.getByText(odd).click()
  await page.getByLabel('Giá bán').fill('50000')
  await expect(page.getByText('Giá cũ 45.000')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByText(odd).click()
  await page.getByRole('button', { name: 'Lịch sử giá' }).click()
  const history = page.getByRole('dialog', { name: 'Lịch sử giá' })
  await expect(history.getByRole('listitem')).toHaveCount(2)
  await expect(history.getByText('chu.quan@omnistock.localhost').first()).toBeVisible()
})

test('hai người cùng sửa: không ghi đè, giữ chữ đang gõ, tự chọn bản nào', async ({ page }) => {
  const shop = await openShop('Quán Hai Người')
  const item = await shop.addItem('Trà đào', 30000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByText('Trà đào').click()
  await page.getByLabel('Tên hàng').fill('Trà đào cam sả')
  const current = await shop.api<{ items: { version: number }[] }>('GET', '/menu')
  await shop.api('PUT', `/menu/items/${item.id}`, {
    ...item.body,
    price: 35000,
    version: current.items[0]?.version,
  })

  await page.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(page.getByText('Người khác vừa sửa mục này')).toBeVisible()
  await expect(page.getByText(/Bản mới: Trà đào, 35\.000/)).toBeVisible()
  await expect(page.getByLabel('Tên hàng')).toHaveValue('Trà đào cam sả')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lấy bản mới' }).click()
  await expect(page.getByLabel('Giá bán')).toHaveValue('35.000')
  await page.getByLabel('Tên hàng').fill('Trà đào cam sả')
  await page.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rowOf(page, /Trà đào cam sả.*35\.000/)).toBeVisible()
})

test('mất mạng lúc lưu: giữ dữ liệu, bấm lại không tạo món trùng', async ({ page }) => {
  const shop = await openShop('Quán Mất Mạng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Thêm hàng', exact: true }).click()
  await page.getByLabel('Tên hàng').fill('Trà vải')
  await page.getByLabel('Giá bán').fill('32000')
  // Máy chủ đã ghi nhưng câu trả lời không về tới.
  await page.route(
    '**/api/v1/menu/items/*',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(page.getByText('Không kết nối được')).toBeVisible()
  await expect(page.getByLabel('Tên hàng')).toHaveValue('Trà vải')
  await page.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Trà vải')).toHaveCount(1)
})

test('giá riêng và báo hết món ở một cửa hàng', async ({ page }) => {
  const shop = await openShop('Quán Cửa Hàng')
  await shop.addItem('Hộp quà', 30000)
  for (const n of [1, 2, 3, 4, 5, 6, 7]) await shop.addItem(`Chè ${n}`, 10_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu?store=${shop.store}`)
  await page.getByRole('button', { name: /Đổi giá Hộp quà/ }).click()
  await page.getByLabel('Giá ở chi nhánh này').fill('28000')
  await page.getByRole('button', { name: /Đặt giá riêng 28\.000/ }).click()
  await expect(page.getByText(/Giá chung 30\.000/)).toBeVisible()

  await page.getByRole('switch', { name: 'Còn Hộp quà' }).click()
  await expectFilter(page, 'Đang hết', 1)
  await expectAccessible(page)
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Còn Hộp quà' })).not.toBeChecked()

  await page.route('**/sold-out', (route) => route.abort())
  await page.getByRole('switch', { name: 'Còn Hộp quà' }).click()
  await expect(page.getByText('Chưa báo được')).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Còn Hộp quà' })).not.toBeChecked()
})

test('nhóm tùy chọn: bắt buộc mà hết thì combo tự hết', async ({ page }) => {
  const shop = await openShop('Quán Tùy Chọn')
  await shop.addItem('Ly sứ', 15_000)
  await shop.addItem('Trà gói', 10_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu?view=options`)
  await page.getByRole('button', { name: 'Thêm nhóm tùy chọn' }).click()
  await page.getByLabel('Tên nhóm').fill('Cỡ hộp')
  await page.getByLabel('Khách chọn ít nhất').fill('1')
  await page.getByLabel('Tên tùy chọn 1').fill('Lớn')
  await page.getByLabel('Giá cộng thêm của tùy chọn 1').fill('5000')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu nhóm tùy chọn' }).click()
  await expect(page.getByText('Phải chọn 1 · 0 hàng dùng')).toBeVisible()

  await page.getByRole('button', { name: 'Hàng', exact: true }).click()
  await act(page, 'Thêm combo')
  await page.getByLabel('Tên combo').fill('Hộp quà')
  for (const part of [/^Ly sứ/, /^Trà gói/]) {
    await page.getByLabel('Thêm hàng vào combo').click()
    await page.getByRole('option', { name: part }).click()
  }
  await page.getByLabel('Giá bán').fill('20000')
  await page.getByRole('checkbox', { name: 'Cỡ hộp' }).click()
  await page.getByRole('button', { name: 'Lưu combo' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await choose(page.getByLabel('Áp dụng cho'), 'Chi nhánh 1')
  await page.getByRole('button', { name: 'Tùy chọn', exact: true }).click()
  await page.getByRole('switch', { name: 'Còn Lớn' }).click()
  await expect(page.getByRole('switch', { name: 'Còn Lớn' })).not.toBeChecked()
  await page.getByRole('button', { name: 'Hàng', exact: true }).click()
  await expect(page.getByText('Hết vì tùy chọn bắt buộc đã hết')).toBeVisible()

  await page.getByRole('button', { name: 'Tùy chọn', exact: true }).click()
  await page.getByRole('switch', { name: 'Còn Lớn' }).click()
  const more = page.getByRole('button', { name: 'Việc khác với Lớn' })
  await more.click()
  await page.getByRole('menuitem', { name: 'Không bán ở đây' }).click()
  await expect(page.getByText('Không bán ở chi nhánh này')).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Còn Lớn' })).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Hàng', exact: true }).click()
  await expect(page.getByText('Không bán được: thiếu tùy chọn bắt buộc')).toBeVisible()
  await page.getByRole('button', { name: 'Tùy chọn', exact: true }).click()
  await more.click()
  await page.getByRole('menuitem', { name: 'Bán lại ở đây' }).click()
  await expect(page.getByRole('switch', { name: 'Còn Lớn' })).toBeChecked()
})

test('đóng phiếu khi đang gõ dở thì hỏi lại', async ({ page }) => {
  const shop = await openShop('Quán Gõ Dở')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Thêm hàng', exact: true }).click()
  await page.getByLabel('Tên hàng').fill('Trà')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Nhập tiếp' }).click()
  await expect(page.getByLabel('Tên hàng')).toHaveValue('Trà')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Bỏ, không lưu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('thu ngân: chỉ thấy phần của mình', async ({ page }) => {
  const shop = await openShop('Quán Thu Ngân')
  await shop.addItem('Trà gừng', 25000)
  await hireCashier(shop)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/menu`)
  await expect(page.getByRole('switch', { name: 'Còn Trà gừng' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Đổi giá/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Nhân viên' })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/staff`)
  await expect(page.getByText('Bạn không có quyền xem phần này')).toBeVisible()
})

test('tên rất dài và giá rất lớn không làm vỡ màn hình, tìm không cần dấu', async ({ page }) => {
  const shop = await openShop('Quán Có Cái Tên Dài Thật Là Dài Để Thử Khung Trang Quản Trị')
  await shop.addItem('Hộp quà trân châu đường đen kem phô mai '.repeat(4).trim(), 1_000_000_000)
  await shop.addItem('SảnphẩmKhôngCóDấuCách'.repeat(5), 5000)
  // Từ tám món trở lên mới có ô tìm.
  for (const n of [1, 2, 3, 4, 5, 6]) await shop.addItem(`Chè ${n}`, 10_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await expect(page.getByText(/^Hộp quà trân châu/)).toBeVisible()
  await expectNoSidewaysScroll(page)
  await page.getByLabel('Tìm theo tên').fill('tran chau')
  await expect(page.getByText(/SảnphẩmKhông/)).toHaveCount(0)
  await expect(page.getByLabel('Tìm theo tên')).toBeFocused()
  await expect(page.getByLabel('Tìm theo tên')).toHaveValue('tran chau')
  await page.getByLabel('Tìm theo tên').fill('không có đâu')
  await page.getByRole('button', { name: 'Bỏ tìm' }).click()
  await expect(page.getByLabel('Tìm theo tên')).toHaveValue('')
  await page.goto(`/shops/${shop.id}/menu?store=${shop.store}`)
  await expect(page.getByText(/^Hộp quà trân châu/)).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('lưu và thêm tiếp: phiếu trống mở ngay, hai món là hai món', async ({ page }) => {
  const shop = await openShop('Quán Nhập Nhiều')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Thêm hàng', exact: true }).click()
  for (const [name, price] of [
    ['Trà vải', '32000'],
    ['Trà sen', '30000'],
  ] as const) {
    await expect(page.getByLabel('Tên hàng')).toHaveValue('')
    await page.getByLabel('Tên hàng').fill(name)
    await page.getByLabel('Giá bán').fill(price)
    await page.getByRole('button', { name: 'Lưu và thêm tiếp' }).click()
    await expect(page.getByText(`Đã lưu ${name}`)).toBeVisible()
  }
  await expect(page.getByLabel('Tên hàng')).toHaveValue('')
  await page
    .getByRole('button', { name: /^(Bỏ qua|Đóng)$/ })
    .first()
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rowOf(page, 'Trà vải')).toHaveCount(1)
  await expect(rowOf(page, 'Trà sen')).toHaveCount(1)
})
