import {
  act,
  changeRole,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  inMenu,
  openCart,
  openForSale,
  type Shop,
  signIn,
  skipPaying,
  startTakeaway,
  test,
} from './support'

const openShift = (shop: Shop & { at: string; drawer: string }, openingCash = 0) =>
  shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash,
  })

test('trọn một đơn: chọn hàng, in tạm tính, thu tiền, giao khách, đóng ca', async ({ page }) => {
  test.slow() // đi qua nhiều màn, nhiều lượt soát axe
  const shop = await openForSale('Tiệm Một Vòng')
  await shop.addItem('Khăn tắm', 25_000)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByRole('button', { name: 'Mở ca' }).last().click()
  await expect(page.getByText('Nhập số tiền đang có')).toBeVisible()
  await page.getByLabel('Tiền đầu ca').fill('500000')
  await page.getByRole('button', { name: 'Mở ca với 500.000' }).click()
  await expect(page.getByText('Bạn đang giữ Quầy chính')).toBeVisible()

  await (await inMenu(page, 'Bán hàng', 'Đơn hàng')).click()
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
  await startTakeaway(page, shop)
  const soap = page.getByRole('button', { name: /^Nước rửa chén/ })
  await soap.click()
  await soap.click()
  await page.getByLabel('Tìm hàng').fill('khan tam')
  await page.getByRole('button', { name: /^Khăn tắm/ }).click()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu đơn 3 hàng' }).dblclick()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mang đi 1')

  await page.evaluate(() => {
    window.print = () => document.body.setAttribute('data-printed', 'yes')
  })
  await page.getByRole('button', { name: 'In tạm tính' }).click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('PHIẾU TẠM TÍNH, KHÔNG PHẢI HÓA ĐƠN')).toBeVisible()
  await expect(page.getByRole('button')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })

  await page.getByRole('button', { name: 'Thu 125.000' }).click()
  await page.getByLabel('Khách đưa').fill('200000')
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('75.000')
  await expectAccessible(page)
  await page.getByRole('button', { name: /Đã nhận 125\.000/ }).dblclick()
  await expect(page.getByText(/Thối lại 75\.000/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Các lần thu' }).getByRole('listitem')).toHaveCount(
    1,
  )
  await expectAccessible(page)

  await page.goto(`/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Đóng ca' }).click()
  await page.getByLabel('Tiền đếm được').fill('620000')
  await expect(page.getByRole('dialog')).not.toContainText('625.000')
  await page.getByRole('button', { name: /Đã đếm 620\.000/ }).click()
  await expect(page.getByText('Thiếu 5.000')).toBeVisible()
  await expect(page.getByText('625.000')).toBeVisible()
  await expectAccessible(page)

  await page.goto(`/shops/${shop.id}/today`)
  await expect(
    page.getByRole('region', { name: 'Cần xem' }).getByRole('link', { name: '1 ca lệch tiền' }),
  ).toBeVisible()
  await expect(page.getByText('1 đơn, 1 chưa có hóa đơn')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
})

test('mất mạng lúc lưu đơn: giữ hàng đã chọn, bấm lại không thành hai đơn', async ({ page }) => {
  const shop = await openForSale('Tiệm Rớt Mạng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/takeaway`)
  await page.getByRole('button', { name: /^Nước rửa chén/ }).click()
  // Máy chủ đã nhận nhưng câu trả lời không về tới.
  await page.route(
    '**/takeaways/*',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Lưu đơn 1 hàng' }).click()
  await expect(page.getByText('Không kết nối được')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu đơn 1 hàng' }).click()
  await skipPaying(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mang đi 1')
  const orders = await shop.api<unknown[]>('GET', `${shop.at}/orders/open`)
  expect(orders).toHaveLength(1)
})

test('thêm hàng vào đơn đang mở, ghi chú đi theo hàng dù đang gõ dở', async ({ page }) => {
  const shop = await openForSale('Tiệm Ghi Chú')
  const { orderId } = await shop.order(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${orderId}`)
  await page.getByRole('button', { name: 'Thêm hàng' }).click()
  await page.getByRole('button', { name: /^Nước rửa chén/ }).click()
  await openCart(page)
  await page.getByRole('button', { name: 'Ghi chú cho Nước rửa chén' }).click()
  await page.getByLabel('Ghi chú cho Nước rửa chén').fill('gói quà')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Thêm 1 hàng' }).click()
  await expect(page.getByText('Ghi chú: gói quà')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible()
})

test('hàng vừa hết: từ chối cả đơn và nêu tên hàng', async ({ page }) => {
  const shop = await openForSale('Tiệm Hết Hàng')
  const towel = await shop.addItem('Khăn tắm', 15_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/takeaway`)
  await page.getByRole('button', { name: /^Nước rửa chén/ }).click()
  await page.getByRole('button', { name: /^Khăn tắm/ }).click()
  await shop.api('PUT', `${shop.at}/menu/items/${towel.id}/sold-out`, { soldOut: true })
  await page.getByRole('button', { name: 'Lưu đơn 2 hàng' }).click()
  await expect(page.getByText('Khăn tắm đã hết')).toBeVisible()
  await openCart(page)
  // Số lượng gõ thẳng được, không phải bấm từng cái.
  await page.getByLabel('Số lượng Nước rửa chén').fill('12')
  await expect(page.getByRole('button', { name: 'Lưu đơn 13 hàng' })).toBeVisible()
  await page.getByLabel('Số lượng Nước rửa chén').fill('1')
  await page.getByRole('button', { name: 'Bớt Khăn tắm' }).click()
  await page.getByRole('button', { name: 'Lưu đơn 1 hàng' }).click()
  await skipPaying(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mang đi 1')
})

test('thu ngân xin hủy và hoàn tiền, chủ duyệt', async ({ page, browser }) => {
  const shop = await openForSale('Tiệm Duyệt Hủy')
  // Tự đóng thì đơn hết sửa được, bài này cần đơn còn mở sau khi thu.
  await shop.api('PUT', '/settings', { changes: [{ name: 'CLOSE_WHEN_PAID', value: 0 }] })
  const cashier = await hire(shop, 'CASHIER')
  const { orderId } = await shop.order(3)
  await cashier('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 200_000,
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await expect(page.getByRole('link', { name: 'Cần duyệt' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Hủy Nước rửa chén' }).click()
  await page.getByLabel(/^Số .*hủy/).fill('1')
  const ask = page.getByRole('dialog').getByRole('button', { name: /^Xin hủy 1/ })
  await ask.click()
  await expect(page.getByText('Chọn lý do').last()).toBeVisible()
  await page.getByRole('radio', { name: 'Khách đổi ý' }).check()
  await expectAccessible(page)
  await ask.click()
  await expect(page.getByText('Chờ duyệt hủy: Khách đổi ý')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thu 150.000' })).toBeVisible()

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/approvals`)
  await expect(owner.getByText('thu.ngan', { exact: true })).toBeVisible()
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)
  await owner.getByRole('button', { name: /Cho hủy 50\.000/ }).click()
  await expect(owner.getByText('Không có việc nào đang chờ.')).toBeVisible()

  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Thu 100.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 100\.000/ }).click()
  await page.getByRole('button', { name: 'Hoàn tiền' }).click()
  await page.getByLabel('Số tiền hoàn').fill('50000')
  await page.getByLabel('Lý do').fill('Hộp bị móp')
  await page.getByRole('button', { name: /Xin hoàn 50\.000/ }).click()
  await expect(page.getByText(/Hoàn 50\.000.*chờ duyệt: Hộp bị móp/)).toBeVisible()
  await owner.reload()
  await owner.getByRole('button', { name: /Duyệt 50\.000/ }).click()
  await expect(owner.getByText('Không có việc nào đang chờ.')).toBeVisible()
  await page.reload()
  await expect(page.getByText(/Hoàn 50\.000.*đã hoàn: Hộp bị móp/)).toBeVisible()
  await owner.context().close()
})

test('thu ngân xin giảm giá, chủ duyệt; chủ tặng hàng rồi bỏ', async ({ page, browser }) => {
  const shop = await openForSale('Tiệm Cô Tư')
  await hire(shop, 'CASHIER')
  const { orderId } = await shop.order(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await act(page, 'Giảm giá')
  await expect(page.getByText('Mọi khoản giảm đều cần quản lý duyệt.')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: /^Giảm %/ }).click()
  await expect(page.getByText('Phần trăm từ 1 tới 100')).toBeVisible()
  await page.getByRole('radio', { name: '10%' }).check()
  await page.getByRole('button', { name: 'Giảm 10%' }).click()
  await expect(page.getByText('Chọn lý do')).toBeVisible()
  await page.getByRole('radio', { name: 'Khách quen' }).check()
  await page.getByRole('button', { name: 'Giảm 10%' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Chờ duyệt', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Thu 100\.000/ })).toHaveCount(1)

  const owner = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/approvals`)
  await expect(owner.getByRole('heading', { name: /Giảm 10% toàn đơn 10\.000/ })).toBeVisible()
  await expectAccessible(owner)
  await owner.getByRole('button', { name: /Cho giảm 10\.000/ }).click()
  await expect(owner.getByText('Không có việc nào đang chờ.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Thu 90\.000/ })).toBeVisible()
  await expect(page.getByText('Chờ duyệt', { exact: true })).toHaveCount(0)

  // Chủ tặng một trong hai món hàng: 10% tính trên phần còn lại.
  await owner.goto(`/shops/${shop.id}/orders/${orderId}`)
  await act(owner, 'Giảm giá')
  await owner.getByRole('radio', { name: '2× Nước rửa chén' }).check()
  await owner.getByRole('radio', { name: 'Đền khách' }).check()
  await owner.getByRole('button', { name: 'Tặng 1× Nước rửa chén' }).click()
  await expect(owner.getByText('Tặng 1× Nước rửa chén: đã trừ vào bill')).toBeVisible()
  await expect(owner.getByRole('button', { name: /Thu 45\.000/ })).toBeVisible()
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)
  await owner.getByRole('button', { name: 'Bỏ Tặng 1× Nước rửa chén' }).click()
  await expect(owner.getByRole('button', { name: /Thu 90\.000/ })).toBeVisible()

  await owner.goto(`/shops/${shop.id}/settings?part=money`)
  await owner.getByRole('button', { name: /^Mức giảm giá/ }).click()
  await owner.getByLabel(/^Thu ngân tự giảm/).fill('30')
  await owner.getByRole('button', { name: 'Lưu mức giảm' }).click()
  await expect(owner.getByText('Mức của thu ngân không được cao hơn quản lý')).toBeVisible()
  await owner.getByLabel(/^Thu ngân tự giảm/).fill('15')
  await expectAccessible(owner)
  await owner.getByRole('button', { name: 'Lưu mức giảm' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await owner.context().close()

  await page.getByRole('button', { name: 'Bỏ Giảm 10%' }).click()
  await act(page, 'Giảm giá')
  await expect(page.getByText('Tổng giảm quá 15% đơn')).toBeVisible()
  await page.getByRole('radio', { name: 'Giảm tiền' }).check()
  await page.getByLabel('Số tiền giảm').fill('15000')
  await page.getByRole('radio', { name: 'Khuyến mãi' }).check()
  await page.getByRole('button', { name: /^Giảm 15\.000/ }).click()
  await expect(page.getByRole('button', { name: /Thu 85\.000/ })).toBeVisible()
})

test('chưa mở ca thì được chỉ chỗ mở', async ({ page }) => {
  const shop = await openForSale('Tiệm Chưa Mở Ca')
  const { orderId } = await shop.order(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${orderId}`)
  await page.getByRole('button', { name: 'Thu 50.000' }).click()
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await expect(page.getByRole('heading', { name: 'Tiền và ca' })).toBeVisible()
})

test('tắt tự đóng: thu xong đơn còn mở, giao khách thì mới xong', async ({ page }) => {
  const shop = await openForSale('Tiệm Đóng Tay')
  await shop.api('PUT', '/settings', { changes: [{ name: 'CLOSE_WHEN_PAID', value: 0 }] })
  await openShift(shop)
  const { orderId } = await shop.order(2)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${orderId}`)
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Thu 100.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 100\.000/ }).click()
  await expect(page.getByRole('region', { name: 'Các lần thu' })).toBeVisible()
  await page.getByRole('button', { name: 'Giao khách' }).click()
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
})

test('nhân viên bán hàng lập đơn được nhưng không thấy tiền ca', async ({ page }) => {
  const shop = await openForSale('Tiệm Phân Vai')
  await hire(shop, 'WAREHOUSE')
  const { orderId } = await shop.order(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kho')
  await changeRole(shop, 'SELLER')
  await page.goto(`/shops/${shop.id}/orders/${orderId}`)
  await expect(page.getByRole('listitem').filter({ hasText: 'Nước rửa chén' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Thu / })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Tiền và ca' })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/shifts`)
  await expect(page.getByText('Bạn không có quyền xem phần này')).toBeVisible()
})

test('hủy hàng sau tạm tính thành cảnh báo cho chủ; nhân viên báo tin giấu tên', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Tiệm Cảnh Báo')
  const asCashier = await hire(shop, 'CASHIER')
  const { orderId } = await shop.order(2)
  await asCashier('PUT', `${shop.at}/prints/${crypto.randomUUID()}`, {
    kind: 'BILL',
    documentId: orderId,
  })
  const order = await asCashier<{ lines: { id: string }[] }>('GET', `${shop.at}/orders/${orderId}`)
  const request = crypto.randomUUID()
  const line = order.lines[0]?.id
  await asCashier('PUT', `${shop.at}/order-lines/${line}/cancel-requests/${request}`, {
    quantity: 2,
    reason: 'CUSTOMER_CHANGED',
  })
  await shop.api('PUT', `${shop.at}/cancel-requests/${request}/decision`, { approve: true })

  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tips`)
  await page.getByRole('button', { name: 'Gửi cho chủ cửa hàng' }).click()
  await expect(page.getByText('Ghi nội dung trước khi gửi')).toBeVisible()
  await page.getByLabel('Bạn thấy chuyện gì').fill('Đơn 1 trả tiền rồi mới hủy hàng')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Gửi cho chủ cửa hàng' }).click()
  await expect(page.getByText('Đã gửi cho chủ cửa hàng')).toBeVisible()

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/today`)
  // Máy tính: con số đứng cạnh tab; điện thoại: nằm trong "Cần xem".
  await owner
    .getByRole('link', { name: /^Cảnh báo\s*\d|\d cảnh báo/ })
    .filter({ visible: true })
    .first()
    .click()
  await expect(owner.getByText('Người gửi giấu tên')).toBeVisible()
  await expect(owner.getByText(/đã hủy 100\.000.*sau khi đưa bill/)).toBeVisible()
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)
  await owner.getByRole('button', { name: 'Ghi kết luận' }).last().click()
  await owner.getByRole('button', { name: 'Ghi kết luận' }).last().click()
  await expect(owner.getByRole('alert')).toContainText('Chọn kết luận')
  await choose(owner.getByLabel('Kết luận'), 'Đúng là có vấn đề')
  await owner.getByLabel('Đã tìm hiểu được gì').fill('Đã xem lại camera')
  await owner.getByRole('button', { name: 'Ghi kết luận' }).last().click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await expect(owner.getByText('Đúng là có vấn đề')).toBeVisible()
  await owner.context().close()
})
