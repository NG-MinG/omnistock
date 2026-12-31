import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { buffetBack, seatedBack } from '../../../infra/local/sql'
import { choose, expect, signIn, test } from '../e2e/support'
import { desk, grillHouse, join, person, phone } from './shop'
import { DRAFT, Scene } from './stage'

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()

test('một ca tối ở quán buffet', async ({ browser }) => {
  const shop = await grillHouse()
  const [waiterName, cashierName, cookName] = [
    await person('phuc.vu'),
    'thu.ngan' as const,
    await person('bep.chinh'),
  ]
  await join(shop, waiterName, 'WAITER')
  await join(shop, cashierName, 'CASHIER')
  await join(shop, cookName, 'KITCHEN')
  await shop.api('PUT', `${shop.at}/bookings/${randomUUID()}`, {
    guestName: 'Chị Lan',
    phone: '0901234567',
    guests: 4,
    startsAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    minutes: 120,
    tableId: shop.tables['Bàn 2'],
    note: null,
  })
  const at = (path: string) => `/shops/${shop.id}/${path}`
  const [owner, cashier, waiter, cook] = [
    await desk(browser),
    await desk(browser),
    await phone(browser),
    await desk(browser),
  ]
  await signIn(owner, 'chu.quan', at('settings'))
  await signIn(cashier, cashierName, at('shifts'))
  await signIn(waiter, waiterName, at('tables'))
  await signIn(cook, cookName, at('kitchen'))

  await test.step('bật vé', async () => {
    const find = owner.getByLabel('Tìm thiết lập')
    await expect(find).toBeVisible()
    const s = await Scene.open('bat-ve', { desk: owner })
    await s.line()
    await s.pause(1800)
    await s.type('desk', find, 'buffet', 'Gõ tên thiết lập cần tìm')
    await s.line()
    const toggle = owner.getByRole('switch', { name: 'Vé buffet', exact: true })
    await s.look('desk', toggle)
    await s.tap('desk', toggle, 'Gạt sang bật')
    await s.look('desk', null)
    await s.tap('desk', button(owner, 'Lưu thiết lập'), 'Lưu thì mới có hiệu lực')
    await expect(button(owner, 'Lưu thiết lập')).toHaveCount(0)
    await s.cut()
  })

  await test.step('khai vé', async () => {
    await owner.goto(at('menu'))
    await expect(button(owner, 'Vé buffet')).toBeVisible()
    const s = await Scene.open('khai-ve', { desk: owner })
    const sheet = dialog(owner)
    await s.line()
    await s.pause(700)
    await s.tap('desk', button(owner, 'Vé buffet'), 'Thẻ này có sau khi bật vé')
    await s.tap('desk', button(owner, 'Thêm loại vé'), 'Mở phiếu khai vé mới')
    await s.line()
    await s.look('desk', sheet.getByLabel('Tên vé 1'))
    await s.type(
      'desk',
      sheet.getByLabel('Tên loại vé'),
      'Buffet lẩu nướng 299',
      'Tên khách sẽ thấy',
    )
    await s.line()
    await s.type('desk', sheet.getByLabel('Giá vé 1'), '299000', 'Giá vé người lớn')
    await s.type('desk', sheet.getByLabel('Giá vé 2'), '149000', 'Giá vé trẻ em')
    await s.line()
    const minutes = sheet.getByLabel('Được ngồi')
    await minutes.scrollIntoViewIfNeeded()
    await s.pause(400)
    await s.look('desk', minutes)
    await s.type('desk', minutes, '120', 'Khách được ngồi bao lâu')
    await s.ring(
      'desk',
      sheet.getByLabel('Ngừng nhận món trước').locator('..'),
      'Còn 20 phút thì ngừng nhận món',
    )
    await s.line()
    const grill = sheet.getByRole('checkbox', { name: 'Món nướng' })
    await grill.scrollIntoViewIfNeeded()
    await s.pause(300)
    await s.look('desk', grill, sheet.getByRole('checkbox', { name: 'Lẩu, rau' }))
    await s.tap('desk', grill, 'Nhóm này không tính tiền')
    await s.tap('desk', sheet.getByRole('checkbox', { name: 'Lẩu, rau' }), 'Nhóm này cũng vậy')
    await s.line()
    await s.look('desk', null)
    await s.tap('desk', button(owner, 'Lưu loại vé'), 'Lưu loại vé')
    await expect(sheet).toHaveCount(0)
    await s.cut()
  })

  type Plan = { id: string; tickets: { itemId: string; name: string; price: number }[] }
  const plans = await shop.api<Plan[] | { plans: Plan[] }>('GET', '/buffet-plans')
  const plan = (Array.isArray(plans) ? plans : plans.plans)[0] as Plan
  const adult = plan.tickets.find((t) => t.price === 299_000)?.itemId
  const childName = plan.tickets.find((t) => t.price === 149_000)?.name

  await test.step('nhân viên', async () => {
    await owner.goto(at('staff'))
    await expect(owner.getByText('phuc.vu').first()).toBeVisible()
    const s = await Scene.open('nhan-vien', { desk: owner })
    await s.line()
    await s.line()
    await s.tap('desk', button(owner, 'Phân quyền'), 'Xem bảng quyền')
    await s.line()
    const row = owner.getByRole('row', { name: /Thêm giờ ăn buffet/ })
    await row.scrollIntoViewIfNeeded()
    await s.pause(300)
    await s.ring('desk', row, 'Dấu kiểm: vai này làm được')
    await s.cut()
  })

  await test.step('mã QR', async () => {
    await owner.goto(at(`qr-codes?store=${shop.store}`))
    await expect(button(owner, 'Tạo 8 mã')).toBeVisible()
    const s = await Scene.open('ma-qr', { desk: owner })
    await s.line()
    await s.pause(1200)
    await s.tap('desk', button(owner, 'Tạo 8 mã'), 'Tạo mã cho cả 8 bàn')
    await expect(button(owner, 'In 8 mã')).toBeVisible()
    await s.ring('desk', button(owner, 'In 8 mã'), 'In ra rồi dán lên bàn')
    await s.line()
    const change = button(owner, 'Đổi mã Bàn 1')
    await s.ring('desk', change, 'Đổi mã của riêng bàn này')
    await s.cut()
  })
  const codes = await shop.api<{ name: string; code: string }[]>('GET', `${shop.at}/table-codes`)

  await test.step('mở ca', async () => {
    await expect(button(cashier, 'Mở ca')).toBeVisible()
    const s = await Scene.open('mo-ca', { desk: cashier })
    await s.line()
    await s.tap('desk', button(cashier, 'Mở ca'), 'Bắt đầu ca')
    await s.look('desk', dialog(cashier))
    await s.type('desk', cashier.getByLabel('Tiền đầu ca'), '500000', 'Tiền đang có trong ngăn')
    await s.tap('desk', button(cashier, /^Mở ca với/), 'Xem lại số tiền rồi mở')
    await s.line()
    await s.look('desk', null)
    await s.ring(
      'desk',
      cashier.getByText('Bạn đang giữ Quầy chính'),
      'Ngăn tiền đang do người này giữ',
    )
    await s.cut()
  })

  await test.step('đặt bàn', async () => {
    await cashier.goto(at('bookings'))
    await expect(button(cashier, 'Nhận khách Chị Lan')).toBeVisible()
    await button(cashier, 'Ngày sau').click()
    const s = await Scene.open('dat-ban', { desk: cashier })
    const sheet = dialog(cashier)
    await s.line()
    await s.tap(
      'desk',
      cashier.getByRole('button', { name: 'Đặt bàn', exact: true }),
      'Ghi lượt đặt mới',
    )
    await s.type('desk', sheet.getByLabel('Tên khách'), 'Anh Tuấn', 'Tên người đặt')
    await s.type('desk', sheet.getByLabel('Số điện thoại'), '0912345678', 'Số để gọi lại')
    await s.type('desk', sheet.getByLabel('Số khách'), '6', 'Bao nhiêu người')
    const hour = sheet.getByLabel('Giờ', { exact: true })
    await s.ring('desk', hour, 'Giờ khách tới', 2000)
    await choose(hour, '18:30')
    await s.pause(1000)
    await s.tap('desk', button(cashier, 'Giữ chỗ'), 'Giữ chỗ cho khách')
    await expect(sheet).toHaveCount(0)
    await s.line()
    await s.tap('desk', button(cashier, 'Ngày trước'), 'Về danh sách hôm nay')
    await s.tap('desk', button(cashier, 'Nhận khách Chị Lan'), 'Khách đã tới quán')
    await s.tap('desk', button(cashier, 'Mở Bàn 2'), 'Mở bàn đã giữ')
    await expect(dialog(cashier)).toHaveCount(0)
    await s.cut()
  })

  const sessionOf = async (page: Page) =>
    page
      .waitForURL(/\/tables\/[0-9a-f-]{36}/)
      .then(() => page.url().match(/tables\/([0-9a-f-]+)/)?.[1] ?? '')

  let first = ''
  await test.step('bán vé', async () => {
    await waiter.reload()
    const tile = button(waiter, /^Bàn 1/)
    await expect(tile).toBeVisible()
    const s = await Scene.open('ban-ve', { phone: waiter })
    await s.line()
    await s.pause(900)
    await s.tap('phone', tile, 'Chọn bàn khách ngồi')
    await s.line()
    await s.tap('phone', button(waiter, 'Bán vé'), 'Bán vé trước khi gọi món')
    const adults = button(waiter, 'Thêm Người lớn')
    await s.tap('phone', adults, 'Vé người lớn thứ nhất')
    await s.tap('phone', adults, 'Vé người lớn thứ hai')
    await s.tap('phone', button(waiter, `Thêm ${childName}`), 'Một vé trẻ em')
    await s.line()
    await s.type(
      'phone',
      dialog(waiter).getByRole('textbox', { name: /Số khách của bàn/ }),
      '4',
      'Số người ngồi thật',
    )
    await s.pause(500)
    await s.tap('phone', button(waiter, 'Bán 3 vé'), 'Bán ba vé')
    await expect(dialog(waiter)).toHaveCount(0)
    await s.line()
    await s.ring('phone', waiter.getByRole('region', { name: 'Vé buffet' }), '4 khách, mới có 3 vé')
    await s.cut()
    first = await sessionOf(waiter)
  })

  const guest = await phone(browser)
  await test.step('khách gọi', async () => {
    await guest.goto(`http://localhost:5174/#${codes.find((c) => c.name === 'Bàn 1')?.code}`)
    await expect(guest.getByText(/^Buffet lẩu nướng 299, còn/)).toBeVisible()
    const s = await Scene.open('khach-goi', { phone: guest })
    await s.line()
    await s.line()
    await s.ring('phone', guest.getByText(/^Buffet lẩu nướng 299, còn/), 'Loại vé, giờ còn lại')
    await s.line()
    await s.tap('phone', button(guest, 'Thêm Thịt bò cuộn'), 'Trong vé: không tính tiền')
    await s.tap('phone', button(guest, 'Thêm Mực nướng'), 'Chạm để thêm món nữa')
    await s.line()
    const drink = button(guest, 'Thêm Nước cam')
    await guest.evaluate(() => {
      for (const el of document.querySelectorAll('h2'))
        if (el.textContent === 'Đồ uống') el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    await s.pause(900)
    await s.tap('phone', drink, 'Ngoài vé: có giá')
    await s.line()
    await s.tap('phone', button(guest, /Xem 3 món đã chọn/), 'Xem lại trước khi gửi')
    await s.pause(900)
    await s.tap('phone', button(guest, 'Gửi cho quán'), 'Gửi món')
    await s.cut()
  })

  await test.step('xác nhận', async () => {
    await cashier.goto(at('tables'))
    const accept = button(cashier, /gửi bếp Bàn 1$/)
    await expect(accept).toBeVisible()
    await guest.getByRole('button', { name: /^Đã gọi/ }).click()
    const s = await Scene.open('xac-nhan', { desk: cashier, phone: guest })
    await s.line()
    const waiting = cashier.getByRole('region', { name: 'Khách đang chờ' })
    await s.look('desk', waiting)
    await s.ring('desk', waiting, 'Bàn nào, gọi món gì')
    await s.line()
    await s.tap('desk', accept, 'Nhận và chuyển xuống bếp')
    await s.look('desk', null)
    await expect(guest.getByText('Chờ bếp').first()).toBeVisible({ timeout: 15_000 })
    await s.pause(2500)
    await s.cut()
  })

  await test.step('bếp', async () => {
    await cook.reload()
    const all = button(cook, 'Nấu cả phiếu')
    await expect(all).toBeVisible()
    const s = await Scene.open('bep', { desk: cook, phone: guest })
    await s.line()
    await s.line()
    await s.tap('desk', all, 'Bắt đầu nấu cả phiếu')
    await s.line()
    await s.tap('desk', button(cook, 'Nấu xong Thịt bò cuộn, Bàn 1'), 'Thịt bò xong')
    await s.tap('desk', button(cook, 'Nấu xong Nước cam, Bàn 1'), 'Nước cam xong')
    await s.pause(4000)
    await s.cut()
  })

  await test.step('mang ra', async () => {
    await waiter.goto(at(`tables/${first}`))
    const s1 = button(waiter, 'Đã ra món Thịt bò cuộn')
    await expect(s1).toBeVisible()
    const s = await Scene.open('mang-ra', { phone: waiter })
    await s.line()
    await s.ring('phone', waiter.getByText('Chờ mang ra').first(), 'Món bếp đã làm xong')
    await s.line()
    await s.tap('phone', s1, 'Đã đặt xuống bàn')
    await s.tap('phone', button(waiter, 'Đã ra món Nước cam'), 'Món này cũng vậy')
    await s.cut()
  })

  await test.step('hủy món', async () => {
    await owner.goto(at('tables'))
    await expect(owner.getByRole('heading', { name: 'Bàn', exact: true })).toBeVisible()
    // Số chờ duyệt trên menu tự mới mỗi 15 giây: vào cảnh lúc này thì nó hiện ngay sau khi xin hủy.
    if (!DRAFT) await owner.waitForTimeout(6000)
    const s = await Scene.open('huy-mon', { desk: owner, phone: waiter })
    await s.line()
    await s.tap('phone', button(waiter, 'Hủy Mực nướng'), 'Chọn món cần hủy')
    await s.tap('phone', waiter.getByRole('radio', { name: 'Khách đổi ý' }), 'Phải có lý do')
    await s.tap('phone', button(waiter, /^Xin hủy/), 'Gửi yêu cầu cho người duyệt')
    const pending = owner.getByRole('link', { name: /^Cần duyệt/ }).first()
    await expect(pending).toContainText('1', { timeout: 20_000 })
    await s.line()
    await s.tap('desk', pending, 'Có một việc chờ duyệt')
    const allow = button(owner, /Cho hủy/)
    await expect(allow).toBeVisible()
    await s.ring('desk', allow.locator('xpath=ancestor::li[1]'), 'Món, bàn, người xin, lý do')
    await s.line()
    await s.tap('desk', allow, 'Đồng ý cho hủy')
    await s.cut()
  })

  const order = (session: string) =>
    shop.api<{ orders?: { id: string }[]; orderId?: string }>(
      'GET',
      `${shop.at}/sessions/${session}`,
    )
  const seat = async (table: string, adults: number, guests: number) => {
    const session = randomUUID()
    const { orderId } = await shop.api<{ orderId: string }>(
      'PUT',
      `${shop.at}/sessions/${session}`,
      {
        tableId: shop.tables[table],
      },
    )
    await sell(orderId, adults, guests)
    return { session, orderId }
  }
  const sell = (orderId: string, adults: number, guests: number) =>
    shop.api('PUT', `${shop.at}/orders/${orderId}/buffet-sales/${randomUUID()}`, {
      planId: plan.id,
      tickets: [{ itemId: adult, quantity: adults }],
      guests,
    })

  await test.step('chuyển bàn', async () => {
    const moved = await seat('Bàn 3', 2, 2)
    await shop.api('PUT', `${shop.at}/orders/${moved.orderId}/rounds/${randomUUID()}`, {
      lines: [{ itemId: shop.items['Lẩu thái'], optionIds: [], quantity: 1 }],
    })
    buffetBack(moved.orderId, 35)
    seatedBack(moved.session, 35)
    await owner.goto(at(`tables/${moved.session}`))
    await expect(owner.getByRole('region', { name: 'Vé buffet' })).toBeVisible()
    const s = await Scene.open('chuyen-ban', { desk: owner })
    await s.line()
    await s.tap(
      'desk',
      owner.getByRole('button', { name: 'Việc khác', exact: true }),
      'Các việc khác của bàn',
    )
    await s.tap('desk', owner.getByRole('menuitem', { name: 'Chuyển bàn' }), 'Chọn Chuyển bàn')
    await s.tap('desk', owner.getByRole('radio', { name: 'Bàn 5' }), 'Chỉ hiện các bàn trống')
    await s.tap('desk', button(owner, 'Chuyển sang Bàn 5'), 'Chuyển khách sang bàn 5')
    await s.line()
    await s.ring(
      'desk',
      owner.getByRole('region', { name: 'Vé buffet' }),
      'Vé và giờ ăn giữ nguyên',
    )
    await s.cut()
  })

  const firstOrder = await orderOf(first)
  async function orderOf(session: string) {
    const found = await order(session)
    return found.orderId ?? found.orders?.[0]?.id ?? ''
  }

  await test.step('thêm giờ', async () => {
    buffetBack(firstOrder, 121)
    seatedBack(first, 121)
    const near = await seat('Bàn 6', 4, 4)
    buffetBack(near.orderId, 108)
    seatedBack(near.session, 108)
    await owner.goto(at('tables'))
    const tile = button(owner, /^Bàn 1/)
    await expect(owner.getByText('Hết giờ', { exact: true })).toBeVisible()
    const s = await Scene.open('them-gio', { desk: owner })
    await s.line()
    await s.ring('desk', button(owner, /^Sắp hết giờ/), 'Lọc bàn sắp hết giờ')
    await s.ring('desk', tile, 'Bàn này đã hết giờ')
    await s.line()
    await s.tap('desk', tile, 'Mở bàn để xem')
    await s.line()
    await s.tap('desk', button(owner, 'Việc khác với vé'), 'Các việc với vé')
    await s.tap('desk', owner.getByRole('menuitem', { name: /^Thêm giờ/ }), 'Chọn Thêm giờ')
    await s.look('desk', dialog(owner))
    await s.tap('desk', owner.getByRole('radio', { name: '30 phút' }), 'Thêm bao lâu')
    await s.tap('desk', owner.getByRole('radio', { name: 'Món ra chậm' }), 'Vì sao thêm')
    await s.tap('desk', button(owner, 'Thêm 30 phút'), 'Ghi lần thêm giờ')
    await s.look('desk', null)
    await expect(dialog(owner)).toHaveCount(0)
    await s.cut()
  })

  await test.step('thu tiền', async () => {
    await cashier.goto(at(`tables/${first}`))
    await expect(button(cashier, 'Bán thêm vé')).toBeVisible()
    const s = await Scene.open('thu-tien', { desk: cashier })
    await s.line()
    await s.pause(900)
    await s.tap('desk', button(cashier, 'Bán thêm vé'), 'Bán vé còn thiếu')
    await s.tap('desk', button(cashier, 'Thêm Người lớn'), 'Thêm một vé người lớn')
    await s.tap('desk', button(cashier, 'Bán 1 vé'), 'Bán vé này')
    await expect(dialog(cashier)).toHaveCount(0)
    await s.line()
    const pay = button(cashier, /^Thu [\d.]+/)
    await s.look('desk', pay)
    await s.ring('desk', pay, 'Tổng tiền phải thu')
    await s.line()
    await s.tap('desk', pay, 'Thu tiền')
    await s.look('desk', dialog(cashier))
    await s.type('desk', cashier.getByLabel('Khách đưa'), '1200000', 'Khách đưa 1.200.000')
    await s.ring('desk', dialog(cashier).getByText('Thối lại').locator('..'), 'Tiền thối cho khách')
    await s.line()
    await s.tap('desk', button(cashier, /^Đã nhận/), 'Đã cầm đủ tiền')
    await s.look('desk', null)
    await expect(cashier).toHaveURL(/tables(\?|$)/)
    await s.pause(1500)
    await s.cut()
  })

  await test.step('thiếu vé', async () => {
    await cashier.goto(at('tables'))
    await button(cashier, /^Bàn 2/).click()
    const session = await sessionOf(cashier)
    await sell(await orderOf(session), 3, 4)
    await cashier.goto(at(`tables/${session}`))
    const pay = button(cashier, /^Thu [\d.]+/)
    await expect(pay).toBeVisible()
    const s = await Scene.open('thieu-ve', { desk: cashier })
    await s.line()
    await s.ring('desk', cashier.getByText(/^Thiếu 1 vé/).first(), 'Bốn khách, ba vé', 2400)
    await s.tap('desk', pay, 'Thu tiền')
    await s.tap('desk', button(cashier, /^Đã nhận/), 'Đã cầm đủ tiền')
    await s.line()
    await s.look('desk', dialog(cashier))
    await s.tap(
      'desk',
      cashier.getByRole('radio', { name: 'Khách về trước, không ăn' }),
      'Vì sao thiếu vé',
    )
    await s.tap('desk', button(cashier, 'Vẫn đóng'), 'Đóng bàn, báo cho chủ quán')
    await s.look('desk', null)
    await s.pause(1200)
    await s.cut()
  })

  await test.step('đóng ca', async () => {
    await cashier.goto(at('shifts'))
    await expect(button(cashier, 'Đóng ca')).toBeVisible()
    const s = await Scene.open('dong-ca', { desk: cashier })
    await s.line()
    await s.tap('desk', button(cashier, 'Đóng ca'), 'Kết thúc ca')
    await s.look('desk', dialog(cashier))
    await s.type('desk', cashier.getByLabel('Tiền đếm được'), '2480000', 'Số tiền vừa đếm')
    await s.pause(800)
    await s.line()
    await s.tap('desk', button(cashier, /^Đã đếm/), 'Gửi số đếm, không sửa lại được')
    await s.pause(700)
    await s.ring('desk', cashier.getByText(/^Thiếu [\d.]+/).first(), 'Ca này thiếu 2.000 ₫')
    await s.cut()
  })

  await test.step('cảnh báo', async () => {
    await owner.goto(at('alerts'))
    await expect(owner.getByText(/thiếu vé/i).first()).toBeVisible()
    const s = await Scene.open('canh-bao', { desk: owner })
    await s.line()
    await s.ring(
      'desk',
      owner
        .getByRole('listitem')
        .filter({ hasText: /thiếu vé/i })
        .first(),
      'Bàn nào, thiếu mấy vé, bao nhiêu tiền',
      4200,
    )
    await s.line()
    const log = owner.getByRole('link', { name: 'Nhật ký' }).first()
    if (!(await log.isVisible())) {
      await s.tap(
        'desk',
        owner.getByRole('navigation').getByRole('button', { name: 'Quản lý' }),
        'Mở nhóm Quản lý',
      )
    }
    await s.tap('desk', log, 'Xem ai đã làm gì')
    await expect(owner.getByRole('heading', { name: 'Nhật ký' })).toBeVisible()
    await s.pause(600)
    await s.ring(
      'desk',
      owner.getByText('Thêm giờ ăn buffet: Buffet lẩu nướng 299').first(),
      'Giờ, việc và người làm',
    )
    await s.cut()
  })

  await test.step('báo cáo', async () => {
    await owner.goto(at('reports'))
    const tickets = owner.getByRole('region', { name: 'Vé buffet' })
    await expect(tickets).toBeVisible()
    const s = await Scene.open('bao-cao', { desk: owner })
    await s.line()
    await s.pause(700)
    await tickets.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await s.pause(1000)
    await s.ring('desk', tickets, 'Số vé và tiền vé')
    await s.cut()
  })
})
