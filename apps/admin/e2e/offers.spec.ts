import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import {
  act,
  changeRole,
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

const field = (page: Page, label: string | RegExp) => page.getByRole('dialog').getByLabel(label)

test('bật tích điểm, thêm khách ngay trên bill, dùng điểm, xem sổ điểm', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Khách Thân')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const boss = await (
    await browser.newContext(page.viewportSize() ? { viewport: page.viewportSize() } : {})
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/offers?view=points`)
  await boss.getByRole('button', { name: 'Bật tích điểm' }).click()
  const first = boss.getByRole('group', { name: 'Hạng 1' })
  await first.getByLabel('Tích').fill('10')
  await boss.getByRole('button', { name: 'Lưu luật' }).click()
  await expect(boss.getByText('Bạc: không được tích ít hơn Thành viên')).toBeVisible()
  await boss.getByRole('button', { name: 'Bỏ Vàng' }).click()
  await boss.getByRole('button', { name: 'Bỏ Bạc' }).click()
  await expectAccessible(boss)
  await expectNoSidewaysScroll(boss)
  await boss.getByRole('button', { name: 'Lưu luật' }).click()
  await expect(boss.getByText('Cao nhất 10% tiền hàng, không có trần.')).toBeVisible()
  await boss.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(boss.getByRole('dialog')).toHaveCount(0)
  await expect(rowOf(boss, 'Thành viên')).toContainText('10%')

  // Bill 200.000: khách mới, tích 20.000 điểm.
  const { orderId } = await shop.order(4)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await page.getByRole('button', { name: 'Khách tích điểm' }).click()
  await field(page, 'Khách').fill('0901 234 567')
  await page.getByRole('button', { name: 'Thêm khách mới' }).click()
  await expect(field(page, 'Số điện thoại')).toHaveValue('0901 234 567')
  await field(page, 'Tên khách').fill('Chị Lan')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Thêm và gắn vào bill' }).click()
  const member = page.getByRole('region', { name: 'Khách của bill' })
  await expect(member).toContainText('Bill này được khoảng 20.000 điểm')
  await expect(member.getByRole('button', { name: 'Dùng điểm' })).toHaveCount(0)
  await page.getByRole('button', { name: /^Thu 200\.000/ }).click()
  await page.getByRole('button', { name: /^Đã nhận 200\.000/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Thu đủ thì đơn tự đóng.
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)

  // Bill sau dùng hết 20.000 điểm; số điện thoại phải đọc đủ.
  const next = await shop.order(2)
  await page.goto(`/shops/${shop.id}/orders/${next.orderId}`)
  await page.getByRole('button', { name: 'Khách tích điểm' }).click()
  await field(page, 'Khách').fill('lan')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Chị Lan/ })
    .click()
  await page.getByRole('button', { name: 'Gắn vào bill' }).click()
  await expect(member).toContainText('20.000 điểm')
  await member.getByRole('button', { name: 'Dùng điểm' }).click()
  await expect(field(page, 'Trừ vào bill')).toHaveValue('20.000')
  await field(page, 'Số điện thoại khách đọc').fill('0901234999')
  await page.getByRole('button', { name: 'Dùng 20.000 điểm' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await field(page, 'Số điện thoại khách đọc').fill('0901234567')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Dùng 20.000 điểm' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Thu 80\.000/ })).toBeVisible()
  await expectNoSidewaysScroll(page)
  // Bỏ khoản trừ thì điểm trở lại.
  await page.getByRole('button', { name: 'Bỏ Dùng điểm' }).click()
  await expect(page.getByRole('button', { name: /^Thu 100\.000/ })).toBeVisible()
  await expect(member).toContainText('20.000 điểm')

  await boss.goto(`/shops/${shop.id}/customers`)
  await rowOf(boss, 'Chị Lan').getByRole('button', { name: 'Chị Lan' }).click()
  const book = boss.getByRole('dialog')
  await expect(book.getByText('20.000 điểm').first()).toBeVisible()
  await book.getByRole('button', { name: 'Việc khác' }).click()
  await boss.getByRole('menuitem', { name: 'Cộng, trừ điểm' }).click()
  await boss.getByLabel('Số điểm').fill('5000')
  await boss.getByLabel('Lý do').fill('Thẻ giấy cũ')
  await boss.getByRole('button', { name: 'Cộng 5.000 điểm' }).click()
  await expect(book.getByText('25.000 điểm').first()).toBeVisible()
  await expectAccessible(boss)
  await boss.close()
})

test('mức riêng, đợt nhân điểm, giới hạn: thử trước khi lưu ra đúng số của bill thật', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Công Thức')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const boss = await (
    await browser.newContext(page.viewportSize() ? { viewport: page.viewportSize() } : {})
  ).newPage()
  const dialog = boss.getByRole('dialog').first()
  const save = async () => {
    await boss.getByRole('button', { name: 'Lưu luật' }).click()
    await boss.getByRole('button', { name: 'Áp dụng' }).click()
    await expect(boss.getByRole('dialog')).toHaveCount(0)
  }
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/offers?view=points`)
  await boss.getByRole('button', { name: 'Bật tích điểm' }).click()
  await boss.getByRole('group', { name: 'Hạng 1' }).getByLabel('Tích').fill('1,5')
  await expect(boss.getByText(/^Mua 100\.000.*được 1\.500 điểm$/).first()).toBeVisible()
  await save()

  await boss.getByRole('button', { name: 'Thêm mức riêng theo hàng' }).click()
  await dialog.getByLabel('Thêm hàng hoặc nhóm').click()
  await boss.getByRole('option', { name: /^Nước rửa chén/ }).click()
  await dialog.getByLabel('Mức của Nước rửa chén').fill('2,5')
  await expectAccessible(boss)
  await save()
  await expect(boss.getByRole('list', { name: 'Các mức riêng' })).toContainText('2,5%')

  // Thử ngay trên phiếu, khi đợt nhân đôi chưa được lưu.
  await boss.getByRole('button', { name: 'Thêm đợt nhân điểm' }).click()
  await dialog.getByLabel('Tên đợt').fill('Khai trương')
  await dialog.getByLabel('Khách mua hàng').click()
  await boss.getByRole('option', { name: /^Nước rửa chén/ }).click()
  await dialog.getByLabel('Nước rửa chén', { exact: true }).fill('200000')
  await dialog.getByRole('button', { name: 'Tính thử' }).click()
  const tried = dialog.getByRole('list', { name: 'Điểm từng mặt hàng' })
  await expect(tried).toContainText('Mức riêng 2,5%, Khai trương ×2')
  await expect(dialog.getByText('10.000 điểm', { exact: true })).toBeVisible()
  await expectAccessible(boss)
  await expectNoSidewaysScroll(boss)
  await save()
  await expect(boss.getByRole('list', { name: 'Các đợt nhân điểm' })).toContainText('Đang nhân')

  // Quá 30% thì máy chủ từ chối và nói đúng dòng; phiếu giữ nguyên chữ đang gõ.
  await boss.getByRole('button', { name: 'Sửa mức riêng theo hàng' }).click()
  await dialog.getByLabel('Mức của Nước rửa chén').fill('20')
  await boss.getByRole('button', { name: 'Lưu luật' }).click()
  await boss.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(boss.getByRole('alert')).toContainText('Nước rửa chén tích 20% nhân 2')
  await boss.getByRole('button', { name: 'Bỏ qua' }).last().click()
  await expect(dialog.getByLabel('Mức của Nước rửa chén')).toHaveValue('20')
  await boss.reload()

  await boss.getByRole('button', { name: 'Sửa giới hạn' }).click()
  await dialog.getByLabel('Mỗi lần dùng ít nhất').fill('5000')
  await dialog.getByLabel('Điểm trả được nhiều nhất').fill('10')
  await save()

  const lan = randomUUID()
  await cashier('PUT', `/customers/${lan}/enrolment`, { name: 'Chị Lan', phone: '0901234567' })
  await shop.api('PUT', `/loyalty/members/${lan}/adjustments/${randomUUID()}`, {
    points: 90_000,
    note: 'Thẻ giấy',
  })
  const { orderId } = await shop.order(4)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await page.getByRole('button', { name: 'Khách tích điểm' }).click()
  await field(page, 'Khách').fill('lan')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Chị Lan/ })
    .click()
  await page.getByRole('button', { name: 'Gắn vào bill' }).click()
  const member = page.getByRole('region', { name: 'Khách của bill' })
  await expect(member).toContainText('Bill này được khoảng 10.000 điểm')
  await member.getByRole('button', { name: 'Dùng điểm' }).click()
  await expect(field(page, 'Trừ vào bill')).toHaveValue('20.000')
  await field(page, 'Trừ vào bill').fill('4000')
  await field(page, 'Số điện thoại khách đọc').fill('0901234567')
  await page.getByRole('button', { name: 'Dùng 4.000 điểm' }).click()
  await expect(page.getByText('Mỗi lần dùng ít nhất 5.000 điểm')).toBeVisible()
  await field(page, 'Trừ vào bill').fill('21000')
  await page.getByRole('button', { name: 'Dùng 21.000 điểm' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('10% tiền hàng')
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await page.getByRole('button', { name: /^Thu 200\.000/ }).click()
  await page.getByRole('button', { name: /^Đã nhận 200\.000/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Thu đủ thì đơn tự đóng.
  await expect(page.getByRole('button', { name: 'Giao khách' })).toHaveCount(0)

  await boss.goto(`/shops/${shop.id}/customers`)
  await rowOf(boss, 'Chị Lan').getByRole('button', { name: 'Chị Lan' }).click()
  await dialog.getByRole('button', { name: 'Điểm', exact: true }).click()
  await dialog.getByRole('button', { name: /^Cách tính điểm/ }).click()
  await expect(dialog.getByRole('list', { name: 'Điểm từng mặt hàng' })).toContainText(
    'Mức riêng 2,5%, Khai trương ×2',
  )
  await expect(dialog.getByText('10.000 điểm', { exact: true })).toBeVisible()
  await expectAccessible(boss)
  await boss.close()

  // Quản lý xem và thử được, không sửa được.
  await changeRole(shop, 'MANAGER')
  await page.goto(`/shops/${shop.id}/offers?view=points`)
  await expect(page.getByRole('button', { name: 'Thử công thức' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Sửa / })).toHaveCount(0)
})

test('tạo voucher, thu ngân nhập mã, sau khi in tạm tính phải chờ duyệt, rồi dừng', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Voucher')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const boss = await (
    await browser.newContext(page.viewportSize() ? { viewport: page.viewportSize() } : {})
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/offers`)
  await boss.getByRole('button', { name: 'Tạo voucher' }).click()
  await field(boss, 'Phần trăm giảm').fill('10')
  await field(boss, 'Giảm tối đa').fill('15000')
  await field(boss, 'Mã voucher').fill('tết 10')
  await field(boss, 'Tên chương trình').fill('Mừng xuân')
  await field(boss, 'Tổng số lượt').fill('3')
  await boss.getByRole('switch', { name: 'Mỗi khách một lần' }).click()
  await expect(boss.getByRole('dialog').getByText(/^45\.000/)).toBeVisible()
  await expectAccessible(boss)
  await expectNoSidewaysScroll(boss)
  await boss.getByRole('dialog').getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(boss.getByRole('dialog')).toHaveCount(0)
  await expectFilter(boss, 'Đang chạy', 1)

  const { orderId } = await shop.order(4)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/offers`)
  await expect(page.getByText(/không có quyền/)).toBeVisible()
  await page.goto(`/shops/${shop.id}/orders/${orderId}`)
  await act(page, 'Nhập voucher', 'Việc khác với bill')
  await field(page, 'Mã voucher').fill('KHONGCO')
  await page.getByRole('button', { name: 'Dùng voucher' }).click()
  await expect(page.getByText('Không có voucher nào mã KHONGCO')).toBeVisible()
  await field(page, 'Mã voucher').fill('tet10')
  await page.getByRole('button', { name: 'Dùng voucher' }).click()
  // 10% của 200.000 là 20.000, tối đa 15.000.
  await expect(page.getByRole('button', { name: /^Thu 185\.000/ })).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ Voucher TET10' }).click()
  await expect(page.getByRole('button', { name: /^Thu 200\.000/ })).toBeVisible()

  await page.evaluate(() => {
    window.print = () => undefined
  })
  await page.getByRole('button', { name: 'In tạm tính' }).click()
  await expect(page.getByRole('button', { name: 'In lại lần 2' })).toBeVisible()
  await act(page, 'Nhập voucher', 'Việc khác với bill')
  await field(page, 'Mã voucher').fill('tet10')
  await page.getByRole('button', { name: 'Dùng voucher' }).click()
  await expect(page.getByRole('list', { name: 'Cách tính' })).toContainText('Chờ duyệt')
  await expect(page.getByRole('button', { name: /^Thu 200\.000/ })).toBeVisible()

  await boss.goto(`/shops/${shop.id}/approvals`)
  await expect(boss.getByText('Voucher TET10')).toBeVisible()
  await boss.getByRole('button', { name: /^Cho giảm 15\.000/ }).click()
  await expect(boss.getByText('Không có việc nào đang chờ.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Thu 185\.000/ })).toBeVisible()

  await boss.goto(`/shops/${shop.id}/offers`)
  await rowOf(boss, 'TET10').getByRole('button', { name: 'TET10' }).click()
  await expect(boss.getByRole('list', { name: 'Các lần dùng' }).getByRole('listitem')).toHaveCount(
    2,
  )
  await expect(boss.getByRole('dialog').getByText('Trả lượt')).toBeVisible()
  await expectAccessible(boss)
  await boss.getByRole('button', { name: 'Dừng voucher' }).click()
  await boss.getByRole('button', { name: 'Dừng hẳn' }).click()
  await expect(boss.getByRole('dialog').getByText('Đã dừng')).toBeVisible()
  await boss.close()
})

test('voucher chỉ giảm món đã chọn, chỉ cho đơn Zalo', async ({ page }) => {
  const shop = await openForSale('Quán Voucher Món')
  const tea = await shop.addItem('Trà đào', 40_000)
  const rice = await shop.addItem('Cơm tấm', 45_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers`)
  const form = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Tạo voucher' }).click()
  await form.getByLabel('Phần trăm giảm').fill('50')
  await form.getByLabel('Giảm tối đa').fill('100000')
  await form.getByLabel('Mã voucher').fill('TRA50')
  await form.getByLabel('Tên chương trình').fill('Trà nửa giá')
  await form.getByLabel('Tổng số lượt').fill('9')
  await form.getByRole('switch', { name: 'Mỗi khách một lần' }).click()
  await form.getByRole('switch', { name: 'Chỉ giảm một số hàng' }).click()
  await form.getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(form.getByText('Chọn ít nhất một hàng được giảm')).toBeVisible()
  await choose(form.getByLabel('Thêm hàng được giảm'), /^Cả nhóm/)
  await expect(form.getByRole('list', { name: 'Nhóm được giảm' })).toContainText(
    'Gồm hàng thêm sau',
  )
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await form.getByRole('button', { name: /^Chọn lẻ trong nhóm/ }).click()
  await form.getByRole('button', { name: 'Bỏ Nước rửa chén' }).click()
  await form.getByRole('button', { name: 'Bỏ Cơm tấm' }).click()
  await expect(form.getByRole('list', { name: 'Hàng được giảm' })).toContainText('Trà đào')
  await form.getByRole('switch', { name: 'Chỉ ở một số kênh' }).click()
  await form.getByRole('checkbox', { name: 'Zalo' }).click()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await form.getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(form).toHaveCount(0)

  const lines = [
    { itemId: tea.id, optionIds: [], quantity: 1 },
    { itemId: rice.id, optionIds: [], quantity: 1 },
  ]
  const sell = async (channel: string) => {
    const id = randomUUID()
    await shop.api('PUT', `${shop.at}/takeaways/${id}`, { channel, lines })
    await page.goto(`/shops/${shop.id}/orders/${id}`)
    await act(page, 'Nhập voucher', 'Việc khác với bill')
    await field(page, 'Mã voucher').fill('tra50')
    await page.getByRole('button', { name: 'Dùng voucher' }).click()
  }
  await sell('DIRECT')
  await expect(page.getByText('Voucher này không dùng cho đơn Tại cửa hàng')).toBeVisible()
  await sell('ZALO')
  await expect(page.getByRole('list', { name: 'Cách tính' })).toContainText('20.000')
})

test('voucher chỉ dùng trong khung giờ và ở cửa hàng đã chọn', async ({ page, browser }) => {
  const shop = await openForSale('Quán Voucher Trưa')
  const other = randomUUID()
  await shop.api('PUT', `/stores/${other}`, { name: 'Chi nhánh 2' })
  const boss = await (
    await browser.newContext(page.viewportSize() ? { viewport: page.viewportSize() } : {})
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/offers`)
  const form = boss.getByRole('dialog')
  const inHours = (hours: number) =>
    new Date(Date.now() + hours * 3_600_000).toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
    })
  const [from, to] = [inHours(2), inHours(3)]
  await boss.getByRole('button', { name: 'Tạo voucher' }).click()
  await form.getByRole('radio', { name: 'Giảm tiền' }).check()
  await form.getByLabel('Số tiền giảm').fill('20000')
  await form.getByLabel('Mã voucher').fill('TRUA')
  await form.getByLabel('Tên chương trình').fill('Trưa văn phòng')
  await form.getByLabel('Tổng số lượt').fill('50')
  await form.getByRole('switch', { name: 'Mỗi khách một lần' }).click()
  await form.getByRole('switch', { name: 'Theo khung giờ' }).click()
  await form.getByLabel('Từ', { exact: true }).fill(from)
  await form.getByLabel('Đến', { exact: true }).fill(to)
  await form.getByRole('switch', { name: 'Chỉ ở một số chi nhánh' }).click()
  await form.getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(form.getByText('Chọn ít nhất một chi nhánh')).toBeVisible()
  await form.getByRole('checkbox', { name: 'Chi nhánh 2' }).click()
  await expectAccessible(boss)
  await expectNoSidewaysScroll(boss)
  await form.getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(form).toHaveCount(0)
  await expect(rowOf(boss, 'TRUA')).toContainText(`${from}–${to}, Chi nhánh 2`)
  await expect(rowOf(boss, 'TRUA')).toContainText('Chờ tới giờ')

  const terms = {
    name: 'Trưa',
    amount: 20_000,
    minSubtotal: 0,
    startsOn: '2026-01-01',
    endsOn: '2099-01-01',
    maxUses: 5,
    oncePerCustomer: false,
    storeIds: [],
  }
  await shop.api('PUT', `/vouchers/${randomUUID()}`, { ...terms, code: 'CHIEU', from, to })
  await shop.api('PUT', `/vouchers/${randomUUID()}`, {
    ...terms,
    code: 'BAYGIO',
    from: inHours(-1),
    to: inHours(1),
  })
  const { orderId } = await shop.order(4)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${orderId}`)
  await act(page, 'Nhập voucher', 'Việc khác với bill')
  await field(page, 'Mã voucher').fill('TRUA')
  await page.getByRole('button', { name: 'Dùng voucher' }).click()
  await expect(page.getByText('Voucher này không dùng ở chi nhánh này')).toBeVisible()
  await field(page, 'Mã voucher').fill('CHIEU')
  await page.getByRole('button', { name: 'Dùng voucher' }).click()
  await expect(page.getByText(`Voucher này chỉ dùng ${from}–${to}`)).toBeVisible()
  await field(page, 'Mã voucher').fill('BAYGIO')
  await page.getByRole('button', { name: 'Dùng voucher' }).click()
  await expect(page.getByRole('button', { name: /^Thu 180\.000/ })).toBeVisible()
  await boss.close()
})
