import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { buffetBack, seatedBack } from '../../../infra/local/sql'
import { expect, signIn, test } from '../e2e/support'
import { openNight, phone } from './shop'
import { Scene } from './stage'

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()

test('việc của phục vụ', async ({ browser }) => {
  const shop = await openNight()
  await shop.api('PUT', `${shop.at}/bookings/${randomUUID()}`, {
    guestName: 'Chị Lan',
    phone: '0901234567',
    guests: 4,
    startsAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    minutes: 120,
    tableId: shop.tables['Bàn 2'],
    note: null,
  })
  const ready = await shop.seat('Bàn 3', [3])
  await shop.round(ready.orderId, [
    ['Thịt bò cuộn', 2],
    ['Cá hồi nướng', 1],
    ['Nước cam', 2],
  ])
  await shop.move(ready.orderId, 'READY', 'Thịt bò cuộn', 'Cá hồi nướng', 'Nước cam')
  buffetBack(ready.orderId, 30)
  seatedBack(ready.session, 30)
  const near = await shop.seat('Bàn 6', [4])
  buffetBack(near.orderId, 108)
  seatedBack(near.session, 108)
  const scan = await shop.seat('Bàn 4', [2])
  buffetBack(scan.orderId, 5)

  const w = await phone(browser)
  await signIn(w, shop.people['phuc.vu'], shop.path('tables'))
  const strip = w.getByRole('region', { name: 'Vé buffet' })

  await test.step('sơ đồ', async () => {
    await expect(button(w, /^Bàn 3/)).toBeVisible()
    const s = await Scene.open('pv-so-do', { phone: w })
    await s.line()
    await s.ring('phone', button(w, /^Bàn 1/), 'Bàn trống', 2200)
    await s.ring('phone', button(w, /^Bàn 4/), 'Bàn có khách', 2200)
    await s.line()
    await s.ring('phone', button(w, /^Bàn 3/), 'Có món chờ mang ra', 3400)
    await s.line()
    await button(w, /^Bàn 6/).evaluate((el) =>
      el.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    )
    await s.pause(900)
    await s.ring('phone', button(w, /^Bàn 6/), 'Sắp hết giờ ăn', 3200)
    await s.cut()
  })

  let lan = ''
  await test.step('khách đặt', async () => {
    await w.reload()
    const tile = button(w, /^Bàn 2/)
    await expect(tile).toBeVisible()
    const s = await Scene.open('pv-khach-dat', { phone: w })
    await s.line()
    await s.tap('phone', tile, 'Bàn đang giữ cho chị Lan')
    await s.line()
    const sheet = dialog(w)
    await s.tap(
      'phone',
      sheet.locator('label').filter({ hasText: 'Khách đặt' }),
      'Đúng khách đã đặt',
    )
    await s.line()
    await s.ring(
      'phone',
      sheet.locator('label').filter({ hasText: 'Khách khác' }),
      'Người khác ngồi',
    )
    await s.tap('phone', sheet.getByRole('button', { name: 'Mở Bàn 2' }), 'Mở bàn')
    await w.waitForURL(/\/tables\/[0-9a-f-]{36}/)
    lan = w.url().match(/tables\/([0-9a-f-]+)/)?.[1] ?? ''
    await s.cut()
  })

  await test.step('bán vé', async () => {
    await expect(button(w, 'Bán vé')).toBeVisible()
    const s = await Scene.open('pv-ban-ve', { phone: w })
    await s.line()
    await s.tap('phone', button(w, 'Bán vé'), 'Bán vé trước khi gọi món')
    await s.line()
    for (const note of ['Người lớn thứ nhất', 'Người lớn thứ hai', 'Người lớn thứ ba']) {
      await s.tap('phone', button(w, 'Thêm Người lớn'), note, 300)
    }
    await s.tap('phone', button(w, 'Thêm Trẻ em'), 'Một trẻ em')
    await s.line()
    const guests = dialog(w).getByRole('textbox', { name: /Số khách của bàn/ })
    await s.type('phone', guests, '4', 'Số người ngồi thật')
    await s.tap('phone', button(w, 'Bán 4 vé'), 'Bán bốn vé')
    await expect(dialog(w)).toHaveCount(0)
    await s.line()
    await s.ring('phone', strip, '4 khách, 4 vé', 3600)
    await s.cut()
  })

  await test.step('gọi món', async () => {
    await w.goto(shop.path(`tables/${lan}`))
    const order = button(w, 'Gọi món')
    await expect(order).toBeVisible()
    const s = await Scene.open('pv-goi-mon', { phone: w })
    await s.line()
    await s.tap('phone', order, 'Mở thực đơn')
    const beef = button(w, /^Thịt bò cuộn/)
    await s.ring('phone', beef, 'Trong vé: không tính tiền')
    await s.line()
    await s.tap('phone', beef, 'Thêm một phần')
    await s.tap('phone', button(w, /^Thịt bò cuộn/), 'Thêm phần nữa')
    await s.line()
    const drink = button(w, /^Nước cam/)
    await drink.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await s.pause(900)
    await s.tap('phone', drink, 'Ngoài vé: có giá')
    await s.line()
    await s.tap(
      'phone',
      w.getByRole('region', { name: 'Món chờ gửi bếp' }).locator('button[aria-expanded]'),
      'Mở danh sách đã chọn',
    )
    await s.tap('phone', w.getByRole('button', { name: /^Ghi chú/ }).last(), 'Dặn bếp món này')
    await s.type('phone', w.getByLabel('Ghi chú cho Nước cam'), 'ít đá', 'Lời khách dặn')
    await s.line()
    await s.tap('phone', button(w, /^Gửi bếp/), 'Gửi xuống bếp')
    await expect(w.getByRole('region', { name: 'Đã gửi bếp' })).toBeVisible()
    await s.cut()
  })

  const guest = await phone(browser)
  await guest.goto(`http://localhost:5174/#${await shop.codeOf('Bàn 4')}`)
  await button(guest, 'Thêm Thịt bò cuộn').click()
  await button(guest, 'Thêm Xúc xích nướng').click()
  await button(guest, /Xem 2 món đã chọn/).click()
  await button(guest, 'Gửi cho quán').click()
  await expect(guest.getByText('Đã gửi, chờ nhân viên xác nhận')).toBeVisible()

  await test.step('xác nhận', async () => {
    await w.goto(shop.path('tables'))
    const accept = button(w, /gửi bếp Bàn 4$/)
    await expect(accept).toBeVisible()
    const s = await Scene.open('pv-xac-nhan', { phone: w })
    await s.line()
    await s.ring(
      'phone',
      w.getByRole('region', { name: 'Khách đang chờ' }),
      'Bàn nào, gọi món gì',
      3600,
    )
    await s.line()
    await s.ring('phone', button(w, 'Không nhận Bàn 4'), 'Bàn trống thì từ chối', 3600)
    await s.line()
    await s.tap('phone', accept, 'Đúng khách, gửi bếp')
    await expect(accept).toHaveCount(0)
    await s.cut()
  })

  await expect(button(guest, 'Gọi nhân viên')).toBeVisible({ timeout: 15_000 })
  await button(guest, 'Gọi nhân viên').click()
  await test.step('khách gọi', async () => {
    await w.reload()
    const done = button(w, 'Đã tới Bàn 4')
    await expect(done).toBeVisible()
    const s = await Scene.open('pv-khach-can', { phone: w })
    await s.line()
    await s.ring('phone', w.getByRole('region', { name: 'Khách đang chờ' }), 'Bàn 4 cần người')
    await s.line()
    await s.tap('phone', done, 'Bấm khi đã tới bàn')
    await expect(done).toHaveCount(0)
    await s.cut()
  })

  await test.step('mang ra', async () => {
    const s = await Scene.open('pv-mang-ra', { phone: w })
    await s.line()
    await s.tap('phone', button(w, /^Bàn 3/), 'Có món chờ mang ra')
    const beef = button(w, 'Đã ra món Thịt bò cuộn')
    await expect(beef).toBeVisible()
    await s.line()
    await s.tap('phone', beef, 'Đã đặt xuống bàn')
    await s.line()
    await s.tap('phone', button(w, 'Đã ra hết món'), 'Đã mang đủ các món')
    await expect(button(w, 'Đã ra hết món')).toHaveCount(0)
    await s.cut()
  })

  await test.step('hủy món', async () => {
    // Gọi sau khi các món trước đã ra, để món xin hủy đúng là món bếp chưa nấu.
    await shop.round(ready.orderId, [['Mực nướng', 1]])
    await w.goto(shop.path(`tables/${ready.session}`))
    const drop = button(w, 'Hủy Mực nướng')
    await expect(drop).toBeVisible()
    const s = await Scene.open('pv-huy-mon', { phone: w })
    await s.line()
    await s.tap('phone', drop, 'Chọn món cần hủy')
    await s.tap('phone', w.getByRole('radio', { name: 'Khách đổi ý' }), 'Phải có lý do')
    await s.line()
    await s.tap('phone', button(w, /^Xin hủy/), 'Gửi yêu cầu')
    const waiting = w.getByText(/^Chờ duyệt hủy/).first()
    await expect(waiting).toBeVisible()
    await s.ring('phone', waiting, 'Vẫn tính tiền tới khi duyệt')
    await s.line()
    await s.cut()
  })

  await test.step('thêm khách', async () => {
    await w.goto(shop.path(`tables/${ready.session}`))
    const more = button(w, 'Việc khác với vé')
    await expect(more).toBeVisible()
    const s = await Scene.open('pv-them-khach', { phone: w })
    await s.line()
    await s.tap('phone', more, 'Các việc với vé của bàn')
    await s.tap('phone', w.getByRole('menuitem', { name: 'Bán thêm vé' }), 'Bán cho người tới sau')
    await s.tap('phone', button(w, 'Thêm Người lớn'), 'Thêm một vé')
    await s.line()
    const guests = dialog(w).getByRole('textbox', { name: /Số khách của bàn/ })
    await s.type('phone', guests, '4', 'Giờ là bốn người')
    await s.tap('phone', button(w, 'Bán 1 vé'), 'Bán vé này')
    await expect(dialog(w)).toHaveCount(0)
    await s.cut()
  })

  const more = () => w.getByRole('button', { name: 'Việc khác', exact: true })
  await test.step('chuyển bàn', async () => {
    await w.goto(shop.path(`tables/${scan.session}`))
    await expect(more()).toBeVisible()
    const s = await Scene.open('pv-chuyen-ban', { phone: w })
    await s.line()
    await s.tap('phone', more(), 'Các việc khác của bàn')
    await s.tap('phone', w.getByRole('menuitem', { name: 'Chuyển bàn' }), 'Chọn Chuyển bàn')
    await s.line()
    await s.tap('phone', w.getByRole('radio', { name: 'Bàn 5' }), 'Chỉ hiện bàn trống')
    await s.tap('phone', button(w, 'Chuyển sang Bàn 5'), 'Chuyển sang bàn 5')
    await expect(dialog(w)).toHaveCount(0)
    await s.line()
    await s.ring('phone', strip, 'Vé và giờ ăn giữ nguyên', 3200)
    await s.cut()
  })

  await test.step('gộp bàn', async () => {
    const s = await Scene.open('pv-gop-ban', { phone: w })
    await s.line()
    await s.tap('phone', more(), 'Các việc khác của bàn')
    await s.tap('phone', w.getByRole('menuitem', { name: 'Gộp bàn' }), 'Chọn Gộp bàn')
    await s.line()
    await s.tap('phone', w.getByRole('radio', { name: /^Bàn 7/ }), 'Bàn trống bên cạnh')
    await s.tap('phone', button(w, /^Gộp Bàn 7/), 'Gộp bàn 7 vào bàn 5')
    await expect(dialog(w)).toHaveCount(0)
    await s.line()
    await s.ring('phone', w.getByText('Đang gộp Bàn 7'), 'Hai bàn, một bill', 3200)
    await s.cut()
  })

  await test.step('hết giờ', async () => {
    buffetBack(near.orderId, 14)
    seatedBack(near.session, 14)
    await w.goto(shop.path(`tables/${near.session}`))
    await expect(w.getByText('Hết giờ', { exact: true }).first()).toBeVisible()
    const s = await Scene.open('pv-het-gio', { phone: w })
    await s.line()
    await s.ring('phone', strip, 'Đã hết 120 phút', 3000)
    await s.line()
    await s.tap('phone', button(w, 'Gọi món'), 'Mở thực đơn')
    await s.ring('phone', button(w, /^Thịt bò cuộn/), 'Trong vé: đã khóa')
    const drink = button(w, /^Nước cam/)
    await drink.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await s.pause(900)
    await s.ring('phone', drink, 'Đồ uống: vẫn gọi được')
    await s.line()
    await s.cut()
  })

  await test.step('kiểm bill', async () => {
    await w.goto(shop.path(`tables/${ready.session}`))
    const print = button(w, 'In tạm tính')
    await expect(print).toBeVisible()
    const s = await Scene.open('pv-kiem-bill', { phone: w })
    await s.line()
    await s.ring('phone', strip, 'Số khách bằng số vé', 3000)
    await s.line()
    await print.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    await s.pause(900)
    await s.ring('phone', print, 'Phiếu cho khách xem trước', 3400)
    await s.line()
    await s.cut()
  })

  await test.step('báo tin', async () => {
    await w.goto(shop.path('tips'))
    const box = w.getByLabel('Bạn thấy chuyện gì')
    await expect(box).toBeVisible()
    const s = await Scene.open('pv-bao-tin', { phone: w })
    await s.line()
    await s.type(
      'phone',
      box,
      'Tối nay bàn 6 khách về lúc 20:15, chưa thấy ai thu tiền.',
      'Kể rõ bàn và giờ',
    )
    await s.line()
    await s.ring('phone', w.getByRole('switch'), 'Tắt: không hiện tên bạn')
    await s.tap('phone', button(w, 'Gửi cho chủ quán'), 'Gửi thẳng cho chủ quán')
    await expect(w.getByText('Đã gửi cho chủ quán')).toBeVisible()
    await s.cut()
  })
})
