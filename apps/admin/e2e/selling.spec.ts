import {
  act,
  changeRole,
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  inMenu,
  openCart,
  openForSale,
  openShop,
  signIn,
  test,
} from './support'

test('chủ quán thêm nhiều bàn một lần rồi sửa, tắt một bàn', async ({ page }) => {
  const shop = await openShop('Quán Xếp Bàn')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await page.getByRole('button', { name: 'Sắp xếp bàn' }).click()
  await page.getByRole('button', { name: 'Thêm bàn' }).click()
  await page.getByLabel('Số lượng').fill('4')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Thêm 4 bàn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sửa Bàn 2' }).click()
  await page.getByLabel('Tên bàn').fill('Bàn VIP')
  await page.getByRole('button', { name: 'Lưu bàn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sửa Bàn 4' }).click()
  await page.getByRole('switch', { name: 'Đang dùng' }).click()
  await page.getByRole('button', { name: 'Lưu bàn' }).click()
  await expect(page.getByText('đã tắt')).toBeVisible()
  await page.getByRole('button', { name: 'Về sơ đồ bàn' }).click()
  await expectFilter(page, 'Có khách', 0)
  await expectFilter(page, 'Trống', 3)
  await expect(page.getByRole('button', { name: /Bàn VIP/ })).toBeVisible()
})

test('trọn một bàn: gọi món có tùy chọn, bếp nấu, tạm tính, thu tiền, đóng bàn, đóng ca', async ({
  page,
}) => {
  test.slow() // đi qua tám màn, bảy lượt soát axe
  const shop = await openForSale('Quán Một Vòng')
  const [group, large, tea] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
  await shop.api('PUT', `/menu/option-groups/${group}`, {
    name: 'Cỡ ly',
    minSelect: 1,
    maxSelect: 1,
    options: [
      { id: crypto.randomUUID(), name: 'Nhỏ', price: 0 },
      { id: large, name: 'Lớn', price: 5000 },
    ],
  })
  const drink = await shop.addItem('Trà đào', 20_000)
  await shop.api('PUT', `/menu/items/${tea}`, {
    ...drink.body,
    name: 'Trà sữa',
    optionGroupIds: [group],
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByRole('button', { name: 'Mở ca' }).last().click()
  await expect(page.getByText('Nhập số tiền đang có')).toBeVisible()
  await page.getByLabel('Tiền đầu ca').fill('500000')
  await page.getByRole('button', { name: 'Mở ca với 500.000' }).click()
  await expect(page.getByText('Bạn đang giữ Quầy chính')).toBeVisible()

  await (await inMenu(page, 'Bán hàng', 'Bàn')).click()
  await page.getByRole('button', { name: /Bàn 1/ }).click()
  await page.getByRole('button', { name: /Phở bò/ }).click()
  await page
    .getByRole('button', { name: /Phở bò/ })
    .first()
    .click()
  await page.getByLabel('Tìm món').fill('tra sua')
  await page.getByRole('button', { name: /Trà sữa/ }).click()
  await page.getByRole('button', { name: /^Thêm .*₫/ }).click()
  await expect(page.getByText('Cỡ ly: chọn ít nhất 1')).toBeVisible()
  await page.getByRole('radio', { name: /Lớn/ }).check()
  await page.getByLabel('Ghi chú cho bếp').fill('ít đá')
  await expectAccessible(page)
  await page.getByRole('button', { name: /^Thêm 25\.000/ }).click()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Gửi bếp 3 món' }).dblclick()
  await expect(page.getByRole('region', { name: 'Đã gửi bếp' }).getByRole('listitem')).toHaveCount(
    2,
  )
  await expect(page.getByText('Lớn, Ghi chú: ít đá')).toBeVisible()
  const table = page.url()

  await page.goto(`/shops/${shop.id}/kitchen`)
  await expect(page.getByRole('heading', { name: 'Bếp' })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Bắt đầu nấu Phở bò, Bàn 1' }).click()
  await page.getByRole('button', { name: 'Nấu xong Phở bò, Bàn 1' }).click()
  await page.getByRole('button', { name: 'Hoàn tác Phở bò, Bàn 1' }).click()
  await expect(page.getByRole('region', { name: 'Đang nấu' }).getByText('2× Phở bò')).toBeVisible()
  await page.getByRole('button', { name: 'Nấu xong Phở bò, Bàn 1' }).click()
  await expect(
    page.getByRole('region', { name: 'Chờ mang ra' }).getByText('2× Phở bò'),
  ).toBeVisible()

  await page.goto(table)
  await expect(page.getByText('Chờ mang ra')).toBeVisible()
  await page.getByRole('button', { name: 'Đã ra hết món' }).click()
  await expect(page.getByRole('region', { name: 'Đã phục vụ' }).getByRole('listitem')).toHaveCount(
    2,
  )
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
  // Thu đủ, bếp đã xong: bàn tự đóng, không phải bấm thêm.
  await expectFilter(page, 'Có khách', 0)
  await expectFilter(page, 'Trống', 1)

  await page.goto(`/shops/${shop.id}/orders`)
  await page.getByRole('button', { name: 'Theo ngày' }).click()
  await expect(page.getByText('125.000')).toBeVisible()
  await page.getByRole('link', { name: /Bàn 1/ }).first().click()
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
  await expect(page.getByRole('region', { name: 'Cần xem' }).getByRole('listitem')).toHaveText([
    '1 ca lệch tiền',
  ])
  await expect(page.getByText('1 đơn, 1 chưa có hóa đơn')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
})

test('mất mạng lúc gửi bếp: giữ món đã chọn, bấm lại không gọi hai lần', async ({ page }) => {
  const shop = await openForSale('Quán Rớt Mạng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await page.getByRole('button', { name: /Bàn 1/ }).click()
  await page.getByRole('button', { name: /Phở bò/ }).click()
  // Máy chủ đã nhận nhưng câu trả lời không về tới.
  await page.route(
    '**/rounds/*',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: /Gửi bếp 1 món/ }).click()
  await expect(page.getByText('Không kết nối được')).toBeVisible()
  await page.getByRole('button', { name: /Gửi bếp 1 món/ }).click()
  await expect(page.getByRole('region', { name: 'Đã gửi bếp' }).getByRole('listitem')).toHaveCount(
    1,
  )
  await expect(page.getByText('1×').filter({ visible: true })).toHaveCount(1)
})

test('mở nhầm bàn thì trả lại ngay; món không có tùy chọn vẫn ghi chú được', async ({ page }) => {
  const shop = await openForSale('Quán Ghi Chú')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await page.getByRole('button', { name: /Bàn 1/ }).click()
  await act(page, 'Trả bàn trống')
  await expectFilter(page, 'Có khách', 0)

  await page.getByRole('button', { name: /Bàn 1/ }).click()
  await page.getByRole('button', { name: /Phở bò/ }).click()
  await expect(page.getByRole('button', { name: 'Trả bàn trống' })).toBeDisabled()
  await openCart(page)
  await page.getByRole('button', { name: 'Ghi chú cho Phở bò' }).click()
  await page.getByLabel('Ghi chú cho Phở bò').fill('không hành')
  await expectAccessible(page)
  // Đang gõ dở mà bấm gửi luôn: ghi chú vẫn phải đi theo món.
  await page.getByRole('button', { name: /Gửi bếp 1 món/ }).click()
  await expect(page.getByText('Ghi chú: không hành')).toBeVisible()
})

test('món vừa hết: từ chối cả lượt và nêu tên món', async ({ page }) => {
  const shop = await openForSale('Quán Hết Món')
  const tea = await shop.addItem('Trà gừng', 15_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await page.getByRole('button', { name: /Bàn 1/ }).click()
  await page.getByRole('button', { name: /Phở bò/ }).click()
  await page.getByRole('button', { name: /Trà gừng/ }).click()
  await shop.api('PUT', `${shop.at}/menu/items/${tea.id}/sold-out`, { soldOut: true })
  await page.getByRole('button', { name: /Gửi bếp 2 món/ }).click()
  await expect(page.getByText('Trà gừng đã hết')).toBeVisible()
  await openCart(page)
  // Số lượng gõ thẳng được, không phải bấm từng cái.
  await page.getByLabel('Số lượng Phở bò').fill('12')
  await expect(page.getByRole('button', { name: /Gửi bếp 13 món/ })).toBeVisible()
  await page.getByLabel('Số lượng Phở bò').fill('1')
  await page.getByRole('button', { name: 'Bớt Trà gừng' }).click()
  await page.getByRole('button', { name: /Gửi bếp 1 món/ }).click()
  await expect(page.getByRole('region', { name: 'Đã gửi bếp' }).getByRole('listitem')).toHaveCount(
    1,
  )
})

test('thu ngân xin hủy và hoàn tiền, chủ quán duyệt', async ({ page, browser }) => {
  const shop = await openForSale('Quán Duyệt Hủy')
  const cashier = await hire(shop, 'CASHIER')
  const { session } = await shop.seat(3)
  await cashier('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 200_000,
  })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await expect(page.getByRole('link', { name: 'Cần duyệt' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Hủy Phở bò' }).click()
  await page.getByLabel('Số phần hủy').fill('1')
  await page.getByRole('button', { name: 'Xin hủy 1 phần' }).click()
  await expect(page.getByText('Chọn lý do').last()).toBeVisible()
  await page.getByRole('radio', { name: 'Khách đổi ý' }).check()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Xin hủy 1 phần' }).click()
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
  await page.getByLabel('Lý do').fill('Món nguội')
  await page.getByRole('button', { name: /Xin hoàn 50\.000/ }).click()
  await expect(page.getByText(/Hoàn 50\.000.*chờ duyệt: Món nguội/)).toBeVisible()
  await owner.reload()
  await owner.getByRole('button', { name: /Duyệt 50\.000/ }).click()
  await expect(owner.getByText('Không có việc nào đang chờ.')).toBeVisible()
  await page.reload()
  await expect(page.getByText(/Hoàn 50\.000.*đã hoàn: Món nguội/)).toBeVisible()
})

test('thu ngân xin giảm giá, chủ quán duyệt; chủ quán tặng món rồi bỏ', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Cô Tư')
  await hire(shop, 'CASHIER')
  const { session } = await shop.seat(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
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

  // Chủ quán tặng một trong hai phần: 10% tính trên phần còn lại.
  await owner.goto(`/shops/${shop.id}/tables/${session}`)
  await act(owner, 'Giảm giá')
  await owner.getByRole('radio', { name: '2× Phở bò' }).check()
  await owner.getByRole('radio', { name: 'Đền khách' }).check()
  await owner.getByRole('button', { name: 'Tặng 1× Phở bò' }).click()
  await expect(owner.getByText('Tặng 1× Phở bò: đã trừ vào bill')).toBeVisible()
  await expect(owner.getByRole('button', { name: /Thu 45\.000/ })).toBeVisible()
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)
  await owner.getByRole('button', { name: 'Bỏ Tặng 1× Phở bò' }).click()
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

  await page.getByRole('button', { name: 'Bỏ Giảm 10%' }).click()
  await act(page, 'Giảm giá')
  await expect(page.getByText('Tổng giảm quá 15% đơn')).toBeVisible()
  await page.getByRole('radio', { name: 'Giảm tiền' }).check()
  await page.getByLabel('Số tiền giảm').fill('15000')
  await page.getByRole('radio', { name: 'Khuyến mãi' }).check()
  await page.getByRole('button', { name: /^Giảm 15\.000/ }).click()
  await expect(page.getByRole('button', { name: /Thu 85\.000/ })).toBeVisible()
})

test('chưa mở ca thì được chỉ chỗ mở, chuyển bàn giữ nguyên món', async ({ page }) => {
  const shop = await openForSale('Quán Đổi Chỗ')
  await shop.api('PUT', `${shop.at}/tables/${crypto.randomUUID()}`, {
    area: 'Sân vườn',
    name: 'Bàn 9',
    position: 9,
    active: true,
  })
  const { session } = await shop.seat(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  await act(page, 'Chuyển bàn')
  await page.getByRole('group', { name: 'Sân vườn' }).getByRole('radio', { name: 'Bàn 9' }).check()
  await page.getByRole('button', { name: 'Chuyển sang Bàn 9' }).click()
  await expect(page.getByRole('heading', { name: 'Bàn 9' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Phở bò' })).toBeVisible()
  await page.getByRole('button', { name: 'Thu 50.000' }).click()
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await expect(page.getByRole('heading', { name: 'Tiền và ca' })).toBeVisible()
})

test('gộp bàn, tách bill, thu từng bill rồi tách bàn', async ({ page }) => {
  const shop = await openForSale('Quán Nhóm Bạn')
  await shop.api('PUT', `${shop.at}/tables/${crypto.randomUUID()}`, {
    area: 'Sân vườn',
    name: 'Bàn 9',
    position: 9,
    active: true,
  })
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const { session } = await shop.seat(3)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  await act(page, 'Gộp bàn')
  await page.getByRole('button', { name: 'Gộp bàn vào Bàn 1' }).click()
  await expect(page.getByText('Chọn bàn cần gộp')).toBeVisible()
  await page.getByRole('radio', { name: 'Bàn 9, trống' }).check()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Gộp Bàn 9 vào Bàn 1' }).click()
  const joined = page.getByText('Đang gộp Bàn 9')
  await expect(joined).toBeVisible()

  await act(page, 'Tách bill')
  await page.getByRole('checkbox', { name: /3× Phở bò/ }).check()
  await page.getByRole('button', { name: 'Bớt một phần' }).click()
  await page.getByRole('button', { name: 'Bớt một phần' }).click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Chuyển 1 phần sang bill mới' }).click()
  const bills = page.getByRole('group', { name: 'Các bill' })
  await expect(bills.getByRole('button', { name: /^Bill 2/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Thu 50.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 50\.000/ }).click()
  await expect(bills.getByRole('button', { name: 'Bill 2 đã thu đủ' })).toBeVisible()
  await bills.getByRole('button', { name: /^Bill 1/ }).click()
  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Tách nhầm thì dồn về lại; bill trên đường dẫn mất thì màn hình tự về bill 1.
  await act(page, 'Tách bill')
  await page.getByRole('checkbox', { name: /2× Phở bò/ }).check()
  await page.getByRole('button', { name: 'Bớt một phần' }).click()
  await page.getByRole('button', { name: 'Chuyển 1 phần sang bill mới' }).click()
  await expect(bills.getByRole('button', { name: /^Bill 3/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await act(page, 'Dồn về bill 1')
  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible()
  await expect(bills.getByRole('button')).toHaveCount(2)

  await act(page, 'Tách Bàn 9')
  await page.getByRole('radio', { name: /^Bàn 1, bill 2/ }).check()
  await page.getByRole('button', { name: 'Tách Bàn 9' }).last().click()
  await expect(joined).toHaveCount(0)
  await page.getByRole('button', { name: 'Sơ đồ bàn' }).click()
  await expect(page.getByRole('button', { name: /^Bàn 9.*50\.000.*Đã thu đủ/ })).toBeVisible()
})

test('khách về trước: đóng riêng bill, bàn vẫn bán tiếp rồi mới đóng', async ({ page }) => {
  const shop = await openForSale('Quán Về Trước')
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const { session } = await shop.seat(3)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: 'Đã ra món Phở bò' }).click()
  await act(page, 'Tách bill')
  await page.getByRole('checkbox', { name: /3× Phở bò/ }).check()
  await page.getByRole('button', { name: 'Bớt một phần' }).click()
  await page.getByRole('button', { name: 'Chuyển 2 phần sang bill mới' }).click()
  const bills = page.getByRole('group', { name: 'Các bill' })
  await bills.getByRole('button', { name: /^Bill 1/ }).click()

  // Thu đủ một bill thì chỉ bill đó đóng.
  await page.getByRole('button', { name: 'Thu 50.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 50\.000/ }).click()

  // Bill chính đóng rồi thì màn hình sang bill còn lại, bill cũ vẫn mở ra xem được.
  const closed = page.getByRole('link', { name: 'Bill 1 đã đóng' })
  await expect(closed).toBeVisible()
  await expect(bills.getByRole('button')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.reload()
  await expect(closed).toBeVisible()

  await page.getByRole('button', { name: 'Gọi món' }).click()
  await page.getByRole('button', { name: /^Phở bò/ }).click()
  await page.getByRole('button', { name: 'Gửi bếp 1 món' }).click()
  await page.getByRole('button', { name: 'Đã ra món Phở bò' }).click()
  await page.getByRole('button', { name: 'Thu 150.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 150\.000/ }).click()
  await expect(page.getByRole('button', { name: /^Bàn 1/ })).toContainText('Trống')

  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Chưa có đơn')).toHaveCount(0)
})

test('tắt tự đóng: thu xong còn nút đóng bill, còn món ở bếp thì hỏi lại', async ({ page }) => {
  const shop = await openForSale('Quán Đóng Tay')
  await shop.api('PUT', '/settings', { changes: [{ name: 'CLOSE_WHEN_PAID', value: 0 }] })
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const { session, orderId } = await shop.seat(2)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: 'Thu 100.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 100\.000/ }).click()
  await expect(page.getByRole('region', { name: 'Các lần thu' })).toBeVisible()
  await act(page, 'Đóng bàn')
  const ask = page.getByRole('dialog', { name: 'Đóng Bàn 1?' })
  await expect(ask).toContainText('Bếp chưa báo xong 2 phần')
  await expectAccessible(page)
  await ask.getByRole('button', { name: 'Bỏ qua' }).click()

  // Bếp xong rồi thì nút đóng nổi lên, bấm là đóng luôn.
  const order = await shop.api<{ lines: { id: string }[] }>('GET', `${shop.at}/orders/${orderId}`)
  await shop.api('PUT', `${shop.at}/orders/${orderId}/line-statuses`, {
    lineIds: order.lines.map((l) => l.id),
    status: 'READY',
  })
  await page.reload()
  await page.getByRole('button', { name: 'Đóng bàn' }).click()
  await expectFilter(page, 'Có khách', 0)
})

test('bếp bấm một lần cho cả phiếu; thu xong mà món chưa ra thì bàn còn mở', async ({ page }) => {
  const shop = await openForSale('Quán Đông')
  await shop.api('PUT', '/settings', { changes: [{ name: 'COOK_START', value: 0 }] })
  const tea = (await shop.addItem('Trà đá', 5_000)).id
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const { session, orderId } = await shop.seat(1)
  await shop.api('PUT', `${shop.at}/orders/${orderId}/rounds/${crypto.randomUUID()}`, {
    lines: [
      { itemId: tea, optionIds: [], quantity: 2 },
      { itemId: tea, optionIds: [], quantity: 1, note: 'ít đá' },
    ],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: 'Thu 65.000' }).click()
  await page.getByRole('button', { name: /Đã nhận 65\.000/ }).click()
  await expect(page.getByRole('region', { name: 'Các lần thu' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(session))

  await page.goto(`/shops/${shop.id}/kitchen`)
  const doing = page.getByRole('region', { name: 'Cần nấu' })
  await expect(doing.getByText('1× Phở bò')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Đang nấu' })).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await doing.getByRole('button', { name: 'Xong cả phiếu' }).click()
  await expect(doing.getByText(/× Trà đá/)).toHaveCount(0)
  await expect(doing.getByText('1× Phở bò')).toBeVisible()
  const ready = page.getByRole('region', { name: 'Chờ mang ra' })
  await expect(ready.getByText('2× Trà đá')).toBeVisible()
  await ready.getByRole('button', { name: 'Hoàn tác Trà đá, Bàn 1' }).first().click()
  await expect(doing.getByText('2× Trà đá')).toBeVisible()
})

test('phục vụ gọi món nhưng không thấy tiền ca; bếp vào thẳng màn hình bếp', async ({ page }) => {
  const shop = await openForSale('Quán Phân Vai')
  await hire(shop, 'KITCHEN')
  await shop.seat(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}`)
  await expect(page.getByRole('heading', { name: 'Bếp' })).toBeVisible()
  await expect(page.getByText('2× Phở bò')).toBeVisible()
  await expect(page.getByText('50.000')).toHaveCount(0)
  await changeRole(shop, 'WAITER')
  await page.goto(`/shops/${shop.id}`)
  await expect(page.getByRole('heading', { name: 'Bàn', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tiền và ca' })).toHaveCount(0)
  await page.getByRole('button', { name: /Bàn 1/ }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Phở bò' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Thu / })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/shifts`)
  await expect(page.getByText('Bạn không có quyền xem phần này')).toBeVisible()
})

test('hủy món sau tạm tính thành cảnh báo cho chủ quán; nhân viên báo tin giấu tên', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Cảnh Báo')
  const asCashier = await hire(shop, 'CASHIER')
  const { orderId } = await shop.seat(2)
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
  await page.getByRole('button', { name: 'Gửi cho chủ quán' }).click()
  await expect(page.getByText('Ghi nội dung trước khi gửi')).toBeVisible()
  await page.getByLabel('Bạn thấy chuyện gì').fill('Bàn 1 trả tiền rồi mới hủy món')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Gửi cho chủ quán' }).click()
  await expect(page.getByText('Đã gửi cho chủ quán')).toBeVisible()

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/today`)
  await owner.getByRole('link', { name: /\d cảnh báo/ }).click()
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

test('chủ quán đặt phí dịch vụ: khách thấy trước khi gọi, bill mới có phí, thu đủ cả phí', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Phí Dịch Vụ')
  await hire(shop, 'CASHIER')
  const owner = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/settings?part=money`)
  await owner.getByRole('button', { name: /^Phí dịch vụ/ }).click()
  const percent = owner.getByLabel('Phần trăm trên tiền món')
  await expect(percent).toHaveValue('0')
  await percent.fill('31')
  await owner.getByRole('button', { name: 'Lưu phí dịch vụ' }).click()
  await expect(owner.getByText('Nhập số từ 0 tới 30')).toBeVisible()
  await percent.fill('5')
  await owner.getByRole('button', { name: 'Lưu phí dịch vụ' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await owner.getByRole('button', { name: /^Phí dịch vụ: 5%/ }).click()
  await expect(percent).toHaveValue('5')
  await expectAccessible(owner)
  await owner.context().close()

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByText('Giá chưa gồm phí dịch vụ 5%.')).toBeVisible()
  await guest.context().close()

  const { session } = await shop.seat(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByLabel('Tiền đầu ca').fill('0')
  await page.getByRole('button', { name: /^Mở ca với/ }).click()
  await expect(page.getByText('Bạn đang giữ Quầy chính')).toBeVisible()
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  const sums = page.getByLabel('Cách tính')
  await expect(sums).toContainText('Phí dịch vụ 5%')
  await expect(sums).toContainText('5.000')
  await page.getByRole('button', { name: /^Thu 105\.000/ }).click()
  await page.getByLabel('Khách đưa').fill('105000')
  await page.getByRole('button', { name: /Đã nhận 105\.000/ }).click()
  await expect(page.getByRole('button', { name: /^Thu 105\.000/ })).toHaveCount(0)
})
