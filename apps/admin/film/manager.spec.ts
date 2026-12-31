import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { buffetBack, seatedBack } from '../../../infra/local/sql'
import { choose, expect, signIn, test } from '../e2e/support'
import { desk, openNight } from './shop'
import { Scene } from './stage'

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()

test('việc của quản lý', async ({ browser }) => {
  const shop = await openNight()
  for (let i = 1; i <= 8; i++) await shop.codeOf(`Bàn ${i}`)
  const [m, boss] = [await desk(browser), await desk(browser)]
  await signIn(m, shop.people['quan.ly'], shop.path('menu'))
  await signIn(boss, 'chu.quan', shop.path('settings?part=money'))

  await test.step('khai vé', async () => {
    await expect(button(m, 'Vé buffet')).toBeVisible()
    const s = await Scene.open('ql-ve', { desk: m })
    const sheet = dialog(m)
    await s.line()
    await s.tap('desk', button(m, 'Vé buffet'), 'Các loại vé của quán')
    await s.tap('desk', button(m, 'Thêm loại vé'), 'Mở phiếu khai vé mới')
    await s.line()
    await s.type('desk', sheet.getByLabel('Tên loại vé'), 'Buffet hải sản 399', 'Tên khách sẽ thấy')
    await s.line()
    await s.look('desk', sheet.getByLabel('Tên vé 1'))
    await s.type('desk', sheet.getByLabel('Giá vé 1'), '399000', 'Giá vé người lớn')
    await s.type('desk', sheet.getByLabel('Giá vé 2'), '199000', 'Giá vé trẻ em')
    await s.line()
    const minutes = sheet.getByLabel('Được ngồi')
    await minutes.scrollIntoViewIfNeeded()
    await s.pause(400)
    await s.look('desk', minutes)
    await s.type('desk', minutes, '120', 'Khách được ngồi bao lâu')
    await s.ring(
      'desk',
      sheet.getByLabel('Ngừng nhận món trước').locator('..'),
      'Để bếp kịp làm xong',
    )
    await s.line()
    const [grill, hotpot] = [
      sheet.getByRole('checkbox', { name: 'Món nướng' }),
      sheet.getByRole('checkbox', { name: 'Lẩu, rau' }),
    ]
    await grill.scrollIntoViewIfNeeded()
    await s.pause(300)
    await s.look('desk', grill, hotpot)
    await s.tap('desk', grill, 'Nhóm này nằm trong vé')
    await s.tap('desk', hotpot, 'Nhóm này cũng vậy')
    await s.line()
    await s.look('desk', null)
    await s.tap('desk', button(m, 'Lưu loại vé'), 'Lưu loại vé')
    await expect(sheet).toHaveCount(0)
    await s.cut()
  })

  await test.step('thêm bàn', async () => {
    await m.goto(shop.path('tables?view=arrange'))
    const add = button(m, 'Thêm bàn')
    await expect(add).toBeVisible()
    const s = await Scene.open('ql-ban', { desk: m })
    const box = dialog(m)
    await s.line()
    await s.tap('desk', add, 'Khai bàn mới')
    await s.line()
    await s.look('desk', box)
    await s.type('desk', box.getByLabel('Khu vực'), 'Sân vườn', 'Bàn nằm ở đâu')
    await s.type('desk', box.getByLabel('Tên bàn'), 'Bàn sân', 'Tên để gọi')
    await s.type('desk', box.getByLabel('Số lượng'), '4', 'Kê thêm mấy bàn')
    await m.keyboard.press('Tab')
    await s.tap('desk', box.getByRole('button', { name: /^Thêm .*bàn$/ }), 'Thêm vào quán')
    await s.look('desk', null)
    await expect(box).toHaveCount(0)
    await s.line()
    const added = m.getByRole('heading', { name: /^Sân vườn/ })
    await added.scrollIntoViewIfNeeded()
    await s.pause(300)
    await s.ring('desk', added, 'Khu vực mới', 2600)
    await s.cut()
  })

  await test.step('mã QR', async () => {
    await m.goto(shop.path(`qr-codes?store=${shop.store}`))
    const make = button(m, /^Tạo \d+ mã/)
    await expect(make).toBeVisible()
    const s = await Scene.open('ql-ma-qr', { desk: m })
    await s.line()
    await s.tap('desk', make, 'Tạo mã cho bàn mới')
    await expect(make).toHaveCount(0)
    await s.line()
    await s.ring('desk', button(m, /^In \d+ mã/), 'In rồi dán lên bàn', 3000)
    await s.line()
    await s.ring('desk', button(m, 'Đổi mã Bàn 1'), 'Đổi mã của riêng bàn này', 3400)
    await s.cut()
  })

  await test.step('mời nhân viên', async () => {
    await m.goto(shop.path('staff'))
    const invite = button(m, 'Mời nhân viên')
    await expect(m.getByText('Anh Nam').first()).toBeVisible()
    const s = await Scene.open('ql-moi', { desk: m })
    await s.line()
    await s.tap('desk', invite, 'Thêm người mới')
    await s.type('desk', m.getByLabel('Tên ở quán'), 'Chị Thu', 'Tên hiện trong quán')
    await s.type('desk', m.getByLabel('Email'), 'thu@example.com', 'Email họ dùng để đăng nhập')
    await s.line()
    const role = m.getByLabel('Vai trò')
    await s.ring('desk', role, 'Người này làm việc gì', 2200)
    await choose(role, 'Phục vụ')
    await s.pause(900)
    await s.line()
    await s.tap('desk', button(m, 'Tạo lời mời'), 'Tạo liên kết mời')
    const link = m.getByLabel('Liên kết mời')
    await expect(link).toBeVisible()
    await s.ring('desk', link, 'Chép và gửi cho họ', 3000)
    await s.cut()
    await button(m, 'Xong').click()
  })

  await test.step('quyền', async () => {
    const s = await Scene.open('ql-quyen', { desk: m })
    await s.line()
    await s.tap('desk', button(m, 'Phân quyền'), 'Xem bảng quyền')
    await s.ring('desk', m.getByRole('row').first(), 'Mỗi cột một vai')
    await s.line()
    const row = m.getByRole('row', { name: /Thêm giờ ăn buffet/ })
    await row.scrollIntoViewIfNeeded()
    await s.pause(300)
    await s.ring('desk', row, 'Dấu kiểm: vai này làm được', 3000)
    await s.cut()
  })

  await test.step('mức giảm', async () => {
    const limit = button(boss, /^Mức giảm giá/)
    await expect(limit).toBeVisible()
    const s = await Scene.open('ql-muc-giam', { desk: boss })
    await s.line()
    await s.tap('desk', limit, 'Mở mức giảm giá')
    await s.look('desk', dialog(boss))
    await s.line()
    await s.type('desk', boss.getByLabel(/^Thu ngân tự giảm/), '5', 'Mức thu ngân tự giảm')
    await s.ring('desk', boss.getByLabel(/^Quản lý tự giảm/), 'Quá mức này phải hỏi chủ quán')
    await s.line()
    await s.tap('desk', button(boss, 'Lưu mức giảm'), 'Lưu lại')
    await s.look('desk', null)
    await expect(dialog(boss)).toHaveCount(0)
    await s.cut()
  })

  /* Quán đang đông: món chờ mang ra, món chờ bếp, bàn hết giờ, bàn sắp hết giờ. */
  const back = (t: { session: string; orderId: string }, minutes: number) => {
    buffetBack(t.orderId, minutes)
    seatedBack(t.session, minutes)
  }
  const [one, two, over, near] = [
    await shop.seat('Bàn 1', [3]),
    await shop.seat('Bàn 2', [2]),
    await shop.seat('Bàn 4', [4]),
    await shop.seat('Bàn 6', [2]),
  ]
  await shop.round(one.orderId, [
    ['Thịt bò cuộn', 2],
    ['Mực nướng', 1],
    ['Nước cam', 3],
  ])
  await shop.move(one.orderId, 'PREPARING', 'Mực nướng')
  await shop.move(one.orderId, 'READY', 'Thịt bò cuộn', 'Nước cam')
  await shop.round(two.orderId, [
    ['Lẩu thái', 1],
    ['Trà đào', 2],
  ])
  back(one, 40)
  back(two, 15)
  back(over, 121)
  back(near, 108)

  await test.step('cả quán', async () => {
    await m.goto(shop.path('tables'))
    await expect(m.getByText('Hết giờ', { exact: true })).toBeVisible()
    const s = await Scene.open('ql-san', { desk: m })
    await s.line()
    const figures = m.getByText('Bàn có khách').locator('xpath=ancestor::dl[1]')
    await s.ring('desk', figures, 'Tình hình cả quán', 3400)
    await s.line()
    await s.ring(
      'desk',
      m.getByText('Món chờ mang ra').first().locator('..'),
      'Nhiều thì thiếu người bưng',
      2800,
    )
    await s.ring(
      'desk',
      m.getByText('Món chờ bếp').first().locator('..'),
      'Nhiều thì bếp quá tải',
      2800,
    )
    await s.line()
    await s.tap('desk', button(m, /^Sắp hết giờ/), 'Chỉ xem bàn cần nhắc')
    await s.pause(1200)
    await s.cut()
  })

  await test.step('thêm giờ', async () => {
    const s = await Scene.open('ql-them-gio', { desk: m })
    await s.line()
    await s.tap('desk', button(m, /^Bàn 4/), 'Bàn đã hết giờ')
    const strip = m.getByRole('region', { name: 'Vé buffet' })
    await s.tap('desk', strip.getByRole('button', { name: 'Thêm giờ' }), 'Bù giờ cho khách')
    await s.line()
    await s.look('desk', dialog(m))
    await s.tap('desk', m.getByRole('radio', { name: '30 phút' }), 'Thêm bao lâu')
    await s.tap('desk', m.getByRole('radio', { name: 'Món ra chậm' }), 'Vì sao thêm')
    await s.tap('desk', button(m, 'Thêm 30 phút'), 'Ghi lần thêm giờ')
    await s.look('desk', null)
    await expect(dialog(m)).toHaveCount(0)
    await s.line()
    await s.ring('desk', strip, 'Khách ăn tiếp được', 3000)
    await s.cut()
  })

  await shop.askCancel(one.orderId, 'Mực nướng')
  await test.step('duyệt hủy', async () => {
    await m.goto(shop.path('tables'))
    const pending = m.getByRole('link', { name: /^Cần duyệt/ }).first()
    await expect(pending).toContainText('1')
    const s = await Scene.open('ql-duyet-huy', { desk: m })
    await s.line()
    await s.tap('desk', pending, 'Có một việc chờ bạn')
    const allow = button(m, /Cho hủy/)
    await expect(allow).toBeVisible()
    await s.line()
    await s.ring('desk', allow.locator('xpath=ancestor::li[1]'), 'Món, bàn, người xin, lý do', 3800)
    await s.line()
    await s.tap('desk', allow, 'Đồng ý cho hủy')
    await expect(allow).toHaveCount(0)
    await s.cut()
  })

  await shop.move(two.orderId, 'SERVED')
  await shop.as('thu.ngan')('PUT', `${shop.at}/orders/${two.orderId}/discounts/${randomUUID()}`, {
    percent: 10,
    reason: 'REGULAR_CUSTOMER',
  })
  await test.step('duyệt giảm', async () => {
    await m.reload()
    const allow = button(m, /^Cho giảm/)
    await expect(allow).toBeVisible()
    const s = await Scene.open('ql-duyet-giam', { desk: m })
    await s.line()
    await s.ring(
      'desk',
      allow.locator('xpath=ancestor::li[1]'),
      'Giảm bao nhiêu, còn bao nhiêu',
      3600,
    )
    await s.line()
    await s.ring('desk', button(m, /^Không giảm/), 'Từ chối', 2800)
    await s.line()
    await s.tap('desk', allow, 'Đồng ý giảm')
    await expect(allow).toHaveCount(0)
    await s.cut()
  })

  /* Hết ngày: các bàn trả tiền, một bàn thiếu vé, thu ngân đóng ca thiếu 2.000. */
  const cashier = await desk(browser)
  await signIn(cashier, 'thu.ngan', shop.path('tables'))
  await shop.move(one.orderId, 'SERVED')
  const lacking = await shop.seat('Bàn 3', [3], 4)
  for (const t of [one, two, over, near, lacking]) {
    await cashier.goto(shop.path(`tables/${t.session}`))
    await button(cashier, /^Thu [\d.]+/).click()
    await button(cashier, /^Đã nhận/).click()
    if (t === lacking) {
      await cashier.getByRole('radio', { name: 'Khách về trước, không ăn' }).check()
      await button(cashier, 'Vẫn đóng').click()
    }
    await expect(cashier).toHaveURL(/tables(\?|$)/)
  }
  // 3 + 2 + 4 + 2 + 3 vé, ba nước cam; bàn 2 có hai trà đào và được giảm 10%.
  const sold = 12 * 299_000 + 3 * 39_000 + Math.round((2 * 299_000 + 2 * 35_000) * 0.9)
  await cashier.goto(shop.path('shifts'))
  await button(cashier, 'Đóng ca').click()
  await cashier.getByLabel('Tiền đếm được').fill(String(500_000 + sold - 2000))
  await button(cashier, /^Đã đếm/).click()
  await expect(cashier.getByText(/^Thiếu 2\.000/).first()).toBeVisible()

  await test.step('trong ngày', async () => {
    await m.goto(shop.path('today'))
    const todo = m.getByRole('region', { name: 'Cần xem' })
    await expect(todo).toBeVisible()
    const s = await Scene.open('ql-trong-ngay', { desk: m })
    await s.line()
    await s.ring('desk', todo, 'Bấm vào từng việc để xử lý', 3400)
    await s.line()
    await s.ring(
      'desk',
      m.getByText('Bán được').first().locator('..'),
      'Chỉ tính bàn đã đóng',
      3200,
    )
    await s.line()
    const shifts = m.getByRole('heading', { name: 'Các ca' })
    await shifts.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await s.pause(900)
    await s.ring('desk', m.getByText(/^Thiếu 2\.000/).first(), 'Ca này thiếu 2.000 ₫', 3200)
    await s.cut()
  })

  await test.step('cảnh báo', async () => {
    await m.goto(shop.path('alerts'))
    const alert = m
      .getByRole('listitem')
      .filter({ hasText: /thiếu vé/i })
      .first()
    await expect(alert).toBeVisible()
    const s = await Scene.open('ql-canh-bao', { desk: m })
    await s.line()
    await s.ring('desk', alert, 'Bàn nào, bao nhiêu tiền, ai liên quan', 3800)
    await s.line()
    await s.tap('desk', alert.getByRole('button', { name: 'Ghi kết luận' }), 'Sau khi đã hỏi rõ')
    await s.look('desk', dialog(m))
    await s.ring('desk', m.getByLabel('Kết luận'), 'Chọn kết quả', 1800)
    await choose(m.getByLabel('Kết luận'), 'Không có vấn đề')
    await s.type(
      'desk',
      m.getByLabel('Đã tìm hiểu được gì'),
      'Một khách về sớm, có camera',
      'Bạn biết được gì',
    )
    await s.line()
    await s.tap(
      'desk',
      dialog(m).getByRole('button', { name: 'Ghi kết luận' }),
      'Không sửa lại được',
    )
    await s.look('desk', null)
    await expect(dialog(m)).toHaveCount(0)
    await s.cut()
  })

  await test.step('nhật ký', async () => {
    await boss.goto(shop.path('audit'))
    const who = boss.getByLabel('Người làm')
    await expect(who).toBeVisible()
    const s = await Scene.open('ql-nhat-ky', { desk: boss })
    await s.line()
    await s.pause(2200)
    await s.line()
    await s.ring('desk', who, 'Lọc theo người', 1800)
    await choose(who, 'Chị Mai')
    await s.pause(1400)
    await s.line()
    await s.tap('desk', button(boss, /^Thêm giờ ăn buffet/), 'Xem đủ việc này')
    await s.look('desk', dialog(boss))
    await s.pause(2000)
    await s.cut()
  })

  await test.step('báo cáo', async () => {
    await m.goto(shop.path('reports'))
    const tickets = m.getByRole('region', { name: 'Vé buffet' })
    await expect(tickets).toBeVisible()
    const s = await Scene.open('ql-bao-cao', { desk: m })
    await s.line()
    await s.ring('desk', button(m, 'Chọn khoảng ngày'), 'Hôm nay, tuần này, tháng này', 2600)
    await s.line()
    await tickets.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await s.pause(1000)
    await s.ring('desk', tickets, 'Số vé và tiền vé', 3400)
    await s.cut()
  })
})
