import type { Page } from '@playwright/test'
import { buffetBack, seatedBack } from '../../../infra/local/sql'
import { choose, expect, signIn, test } from '../e2e/support'
import { desk, openNight, phone } from './shop'
import { Scene } from './stage'

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()
const ADULT = 299_000

test('việc của thu ngân', async ({ browser }) => {
  const shop = await openNight({ shift: false })
  const [c, boss] = [await desk(browser), await phone(browser)]
  await signIn(c, 'thu.ngan', shop.path('shifts'))
  await signIn(boss, shop.people['quan.ly'], shop.path('approvals'))
  /** Tiền thật có trong ngăn, cộng dần theo từng cảnh để lúc đóng ca đếm đúng. */
  let cash = 500_000
  const open = async ({ session }: { session: string }) => {
    await c.goto(shop.path(`tables/${session}`))
    await expect(button(c, /^Thu [\d.]+/)).toBeVisible()
  }
  const pay = () => button(c, /^Thu [\d.]+/)
  const taken = () => button(c, /^Đã nhận/)
  const strip = c.getByRole('region', { name: 'Vé buffet' })
  /** Khách đã ngồi được một lúc, món ăn đã ra hết. */
  const dine = async (
    table: string,
    tickets: number[],
    guests: number,
    drinks: [string, number][],
  ) => {
    const at = await shop.seat(table, tickets, guests)
    await shop.round(at.orderId, [['Thịt bò cuộn', 2], ['Lẩu thái', 1], ...drinks])
    await shop.move(at.orderId, 'SERVED')
    buffetBack(at.orderId, 70)
    seatedBack(at.session, 70)
    return at
  }

  await test.step('mở ca', async () => {
    await expect(button(c, 'Mở ca')).toBeVisible()
    const s = await Scene.open('tn-mo-ca', { desk: c })
    await s.line()
    await s.tap('desk', button(c, 'Mở ca'), 'Bắt đầu ca')
    await s.look('desk', dialog(c))
    await s.type('desk', c.getByLabel('Tiền đầu ca'), '500000', 'Tiền vừa đếm trong ngăn')
    await s.line()
    await s.tap('desk', button(c, /^Mở ca với/), 'Xem lại số tiền rồi bấm')
    await s.look('desk', null)
    await s.line()
    await s.ring('desk', c.getByText('Bạn đang giữ Quầy chính'), 'Ngăn bạn đang giữ', 3200)
    await s.cut()
  })

  await test.step('đặt bàn', async () => {
    await c.goto(shop.path('bookings'))
    await expect(button(c, 'Ngày sau')).toBeVisible()
    await button(c, 'Ngày sau').click()
    const s = await Scene.open('tn-dat-ban', { desk: c })
    const sheet = dialog(c)
    await s.line()
    await s.tap(
      'desk',
      c.getByRole('button', { name: 'Đặt bàn', exact: true }).first(),
      'Ghi lượt đặt mới',
    )
    await s.type('desk', sheet.getByLabel('Tên khách'), 'Anh Tuấn', 'Tên người đặt')
    await s.type('desk', sheet.getByLabel('Số điện thoại'), '0912345678', 'Số để gọi lại')
    await s.type('desk', sheet.getByLabel('Số khách'), '6', 'Bao nhiêu người')
    await s.line()
    const hour = sheet.getByLabel('Giờ', { exact: true })
    await s.ring('desk', hour, 'Giờ khách tới', 1800)
    await choose(hour, '18:30')
    await s.pause(700)
    const table = sheet.getByLabel('Bàn', { exact: true })
    await s.ring('desk', table, 'Bàn muốn giữ', 1800)
    await choose(table, 'Bàn 7')
    await s.pause(700)
    await s.line()
    await s.tap('desk', button(c, 'Giữ chỗ'), 'Giữ chỗ cho khách')
    await expect(sheet).toHaveCount(0)
    await s.cut()
  })

  const first = await dine('Bàn 1', [2, 1], 3, [['Nước cam', 2]])
  await test.step('kiểm bill', async () => {
    await open(first)
    const s = await Scene.open('tn-kiem-bill', { desk: c })
    await s.line()
    await s.ring('desk', strip, '3 khách, 3 vé', 3200)
    await s.line()
    await s.ring('desk', c.getByText('Trong vé', { exact: true }).first(), 'Không tính tiền', 2600)
    await s.line()
    await s.ring('desk', button(c, 'In tạm tính'), 'Phiếu cho khách xem trước', 3200)
    await s.cut()
  })

  await test.step('thu tiền', async () => {
    await open(first)
    const s = await Scene.open('tn-thu-tien', { desk: c })
    await s.line()
    await s.tap('desk', pay(), 'Tổng tiền phải thu')
    await s.look('desk', dialog(c))
    await s.line()
    await s.type('desk', c.getByLabel('Khách đưa'), '900000', 'Khách đưa 900.000')
    await s.ring('desk', dialog(c).getByText('Thối lại').locator('..'), 'Tiền thối cho khách')
    await s.line()
    await s.tap('desk', taken(), 'Đã cầm đủ tiền')
    await s.look('desk', null)
    await expect(c).toHaveURL(/tables(\?|$)/)
    await s.pause(1200)
    await s.cut()
    cash += 2 * ADULT + 149_000 + 2 * 39_000
  })

  const pair = await dine('Bàn 3', [2], 2, [])
  await test.step('chia tiền', async () => {
    await open(pair)
    const s = await Scene.open('tn-chia-tien', { desk: c })
    await s.line()
    await s.tap('desk', pay(), 'Thu lần thứ nhất')
    await s.look('desk', dialog(c))
    await s.type('desk', c.getByLabel('Số tiền thu'), '299000', 'Phần của người thứ nhất')
    await s.line()
    await s.tap('desk', taken(), 'Đã cầm tiền người thứ nhất')
    await s.look('desk', null)
    await expect(dialog(c)).toHaveCount(0)
    await s.ring('desk', c.getByRole('region', { name: 'Các lần thu' }), 'Đã ghi lần thu này')
    await s.ring('desk', pay(), 'Còn thiếu 299.000 ₫')
    await s.line()
    await s.tap('desk', pay(), 'Thu lần thứ hai')
    await s.tap('desk', taken(), 'Đã cầm đủ tiền')
    await expect(c).toHaveURL(/tables(\?|$)/)
    await s.cut()
    cash += 2 * ADULT
  })

  const split = await dine('Bàn 4', [2], 2, [
    ['Soda chanh', 1],
    ['Trà đào', 1],
  ])
  await test.step('tách bill', async () => {
    await open(split)
    const s = await Scene.open('tn-tach-bill', { desk: c })
    await s.line()
    await s.tap('desk', button(c, 'Việc khác với bill'), 'Các việc của bill')
    await s.tap('desk', c.getByRole('menuitem', { name: 'Tách bill' }), 'Chọn Tách bill')
    await s.line()
    await s.look('desk', dialog(c))
    await s.tap(
      'desk',
      dialog(c).getByRole('checkbox', { name: /Soda chanh/ }),
      'Món người này trả',
    )
    await s.tap('desk', button(c, /sang bill mới$/), 'Chuyển sang bill mới')
    await s.look('desk', null)
    await expect(dialog(c)).toHaveCount(0)
    await s.line()
    await s.ring('desk', c.getByRole('group', { name: 'Các bill' }), 'Chọn bill muốn thu', 3400)
    await s.cut()
  })

  const short = await dine('Bàn 2', [3], 4, [])
  await test.step('thiếu vé', async () => {
    await open(short)
    const s = await Scene.open('tn-thieu-ve', { desk: c })
    await s.line()
    await s.ring('desk', c.getByText(/^Thiếu 1 vé/).first(), 'Bốn khách, ba vé', 2800)
    await s.line()
    await s.tap('desk', pay(), 'Thu tiền')
    await s.tap('desk', taken(), 'Đã cầm đủ tiền')
    await s.look('desk', dialog(c))
    await s.tap('desk', c.getByRole('radio', { name: 'Khách về trước, không ăn' }), 'Lý do thật')
    await s.line()
    await s.tap('desk', button(c, 'Vẫn đóng'), 'Đóng bàn, có ghi lại')
    await s.look('desk', null)
    await expect(c).toHaveURL(/tables(\?|$)/)
    await s.cut()
    cash += 3 * ADULT
  })

  const regular = await dine('Bàn 5', [4], 4, [['Nước cam', 4]])
  await test.step('giảm giá', async () => {
    await open(regular)
    await expect(boss.getByText('Không có việc nào đang chờ')).toBeVisible()
    const s = await Scene.open('tn-giam-gia', { desk: c, phone: boss })
    await s.line()
    await s.tap('desk', button(c, 'Việc khác với bill'), 'Các việc của bill')
    await s.tap('desk', c.getByRole('menuitem', { name: 'Giảm giá' }), 'Chọn Giảm giá')
    await s.line()
    await s.look('desk', dialog(c))
    await s.tap('desk', c.getByRole('radio', { name: '10%' }), 'Mức giảm')
    await s.tap('desk', c.getByRole('radio', { name: 'Khách quen' }), 'Lý do giảm')
    await s.tap('desk', button(c, 'Giảm 10%'), 'Gửi yêu cầu giảm')
    await s.look('desk', null)
    await s.line()
    await s.ring(
      'desk',
      c.getByText('Chờ duyệt', { exact: true }).first(),
      'Tổng tiền chưa đổi',
      3000,
    )
    const allow = button(boss, /^Cho giảm/)
    await expect(allow).toBeVisible({ timeout: 15_000 })
    await s.line()
    await s.tap('phone', allow, 'Quản lý đồng ý')
    await expect(c.getByText('Chờ duyệt', { exact: true })).toHaveCount(0, { timeout: 15_000 })
    await s.ring('desk', pay(), 'Số tiền mới')
    await s.cut()
  })

  const wrong = await dine('Bàn 8', [2], 2, [])
  await shop.pay(wrong.orderId, 2 * ADULT)
  cash += 2 * ADULT
  await test.step('hoàn tiền', async () => {
    await c.goto(shop.path(`orders/${wrong.orderId}`))
    const back = button(c, 'Hoàn tiền')
    await expect(back).toBeVisible()
    const s = await Scene.open('tn-hoan-tien', { desk: c })
    await s.line()
    await s.tap('desk', back, 'Hoàn cho lần thu này')
    await s.look('desk', dialog(c))
    await s.line()
    await s.type('desk', c.getByLabel('Số tiền hoàn'), '50000', 'Số tiền trả lại')
    await s.type('desk', c.getByLabel('Lý do'), 'Thu nhầm 50.000', 'Vì sao hoàn')
    await s.tap('desk', button(c, /^Xin hoàn/), 'Gửi yêu cầu hoàn')
    await s.look('desk', null)
    await expect(dialog(c)).toHaveCount(0)
    await s.line()
    await s.ring('desk', c.getByText(/chờ duyệt/i).first(), 'Chưa đưa tiền cho khách', 3400)
    await s.cut()
  })
  const approve = async () => {
    await boss.goto(shop.path('approvals'))
    await button(boss, /^Duyệt/).click()
    await expect(boss.getByText('Không có việc nào đang chờ')).toBeVisible()
  }
  await approve()
  cash -= 50_000

  await test.step('mang đi', async () => {
    await c.goto(shop.path('takeaway'))
    const dish = button(c, /^Cá hồi nướng/)
    await expect(dish).toBeVisible()
    const s = await Scene.open('tn-mang-di', { desk: c })
    await s.line()
    await s.tap('desk', dish, 'Món khách mua')
    await s.type('desk', c.getByLabel(/^Tên gọi khách/), 'Chị Hoa', 'Tên để gọi khi xong')
    await s.line()
    await s.tap('desk', button(c, /^Gửi bếp/), 'Gửi xuống bếp')
    await expect(dialog(c)).toBeVisible()
    await s.look('desk', dialog(c))
    await s.line()
    await s.tap('desk', taken(), 'Đã cầm đủ tiền')
    await s.look('desk', null)
    await expect(dialog(c)).toHaveCount(0)
    await s.cut()
    cash += 139_000
  })

  await test.step('chi khác', async () => {
    await c.goto(shop.path('shifts'))
    const spend = button(c, 'Chi khác')
    await expect(spend).toBeVisible()
    const s = await Scene.open('tn-chi-khac', { desk: c })
    await s.line()
    await s.tap('desk', spend, 'Ghi ngay lúc lấy tiền')
    await s.look('desk', dialog(c))
    await s.line()
    await s.type('desk', dialog(c).getByLabel('Số tiền'), '60000', 'Lấy ra bao nhiêu')
    await s.type('desk', dialog(c).getByLabel('Lý do'), 'Mua đá', 'Để làm gì')
    await c.keyboard.press('Tab')
    await s.tap('desk', button(c, /^Ghi chi khác/), 'Ghi khoản chi')
    await s.look('desk', null)
    await expect(dialog(c)).toHaveCount(0)
    await s.line()
    await s.ring('desk', c.getByText('Mua đá').first(), 'Chờ quản lý duyệt', 3200)
    await s.cut()
  })
  await approve()
  cash -= 60_000

  await test.step('đóng ca', async () => {
    await c.reload()
    const close = button(c, 'Đóng ca')
    await expect(close).toBeVisible()
    const s = await Scene.open('tn-dong-ca', { desk: c })
    await s.line()
    await s.tap('desk', close, 'Kết thúc ca')
    await s.look('desk', dialog(c))
    await s.type('desk', c.getByLabel('Tiền đếm được'), String(cash), 'Số tiền vừa đếm')
    await s.line()
    await s.ring('desk', button(c, /^Đã đếm/), 'Gửi rồi không sửa được', 3200)
    await s.line()
    await s.tap('desk', button(c, /^Đã đếm/), 'Gửi số đếm')
    await s.look('desk', null)
    await expect(dialog(c)).toHaveCount(0)
    await s.ring('desk', c.getByText('Khớp', { exact: true }).first(), 'Ca này khớp')
    await s.line()
    await s.tap('desk', c.getByText('Xem cách tính').first(), 'Từng khoản vào, ra')
    await s.pause(1200)
    await s.cut()
  })
})
