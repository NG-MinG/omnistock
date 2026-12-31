import type { Page } from '@playwright/test'
import { buffetBack, seatedBack } from '../../../infra/local/sql'
import { expect, signIn, test } from '../e2e/support'
import { desk, openNight, phone } from './shop'
import { Scene } from './stage'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()

test('khách tự gọi món', async ({ browser }) => {
  const shop = await openNight()
  const code = await shop.codeOf('Bàn 1')
  const [g, w] = [await phone(browser), await desk(browser)]
  await signIn(w, shop.people['phuc.vu'], shop.path('tables'))
  const glide = (name: string) =>
    g.evaluate((title) => {
      for (const el of document.querySelectorAll('h2'))
        if (el.textContent === title) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, name)

  await test.step('quét mã', async () => {
    await g.goto(`http://localhost:5174/#${code}`)
    const plans = g.getByRole('region', { name: 'Vé buffet' })
    await expect(plans).toBeVisible()
    const s = await Scene.open('kh-quet-ma', { phone: g })
    await s.line()
    await s.ring('phone', g.getByRole('heading', { name: 'Bàn 1' }), 'Đúng bàn của mình', 3000)
    await s.line()
    await s.ring('phone', plans, 'Giá từng loại vé', 3400)
    await s.line()
    await glide('Đồ uống')
    await s.pause(1800)
    await s.cut()
  })

  const table = await shop.seat('Bàn 1', [2])
  await test.step('vé', async () => {
    await g.reload()
    const left = g.getByText(/^Buffet lẩu nướng 299, còn/)
    await expect(left).toBeVisible()
    const s = await Scene.open('kh-ve', { phone: g })
    await s.line()
    await s.ring('phone', left, 'Loại vé, số phút còn lại', 3200)
    await s.line()
    await s.ring('phone', button(g, 'Thêm Thịt bò cuộn'), 'Trong vé: không tính tiền', 3000)
    await s.line()
    await glide('Đồ uống')
    await s.pause(900)
    await s.ring('phone', button(g, 'Thêm Nước cam'), 'Ngoài vé: 39.000 ₫', 3000)
    await s.cut()
  })

  await test.step('tìm món', async () => {
    await g.reload()
    await expect(g.getByText(/^Buffet lẩu nướng 299, còn/)).toBeVisible()
    const s = await Scene.open('kh-tim-mon', { phone: g })
    await s.line()
    await s.type('phone', g.getByLabel('Tìm món'), 'thit bo', 'Gõ không dấu cũng được')
    await s.line()
    await s.tap('phone', button(g, /^Thịt bò cuộn/), 'Mở ra xem kỹ')
    const dish = g.getByRole('dialog', { name: 'Thịt bò cuộn' })
    await expect(dish).toBeVisible()
    await s.pause(900)
    await s.line()
    await s.type('phone', dish.getByLabel('Ghi chú cho Thịt bò cuộn'), 'ít cay', 'Lời dặn cho bếp')
    await s.tap('phone', dish.getByRole('button', { name: 'Thêm Thịt bò cuộn' }), 'Hai phần')
    await s.tap('phone', dish.getByRole('button', { name: /^Thêm món/ }), 'Đưa vào món đã chọn')
    await expect(dish).toHaveCount(0)
    await s.cut()
  })

  await test.step('thêm bớt', async () => {
    await g.reload()
    await expect(button(g, 'Thêm Mực nướng')).toBeVisible()
    const s = await Scene.open('kh-them-bot', { phone: g })
    await s.line()
    await s.tap('phone', button(g, 'Thêm Mực nướng'), 'Thêm một phần')
    await s.tap('phone', button(g, 'Thêm Mực nướng'), 'Thêm phần nữa')
    await s.line()
    await s.tap('phone', button(g, 'Bớt Mực nướng'), 'Bớt một phần')
    await s.line()
    await s.cut()
  })

  await test.step('gửi', async () => {
    const s = await Scene.open('kh-gui', { phone: g })
    await s.line()
    await s.tap('phone', button(g, /^Xem \d+ món đã chọn/), 'Xem lại trước khi gửi')
    await s.pause(700)
    await s.line()
    await s.tap('phone', button(g, 'Gửi cho quán'), 'Gửi món')
    const waiting = g.getByText('Đã gửi, chờ nhân viên xác nhận')
    await expect(waiting).toBeVisible()
    await s.line()
    await s.ring('phone', waiting, 'Bếp chưa làm lúc này', 3400)
    await s.cut()
  })

  await test.step('theo dõi', async () => {
    await w.reload()
    await button(w, /gửi bếp Bàn 1$/).click()
    await expect(g.getByText('Chờ bếp').first()).toBeVisible({ timeout: 15_000 })
    const s = await Scene.open('kh-theo-doi', { phone: g })
    await s.line()
    await s.ring(
      'phone',
      g.getByText('Chờ bếp').first().locator('xpath=ancestor::li[1]'),
      'Món đang ở chặng nào',
      3600,
    )
    await s.line()
    await shop.move(table.orderId, 'PREPARING', 'Thịt bò cuộn')
    const cooking = g.getByText('Đang nấu').first()
    await expect(cooking).toBeVisible({ timeout: 15_000 })
    await s.ring('phone', cooking, 'Bếp đang làm')
    await s.line()
    await shop.move(table.orderId, 'SERVED', 'Thịt bò cuộn')
    const served = g.getByText('Đã mang ra').first()
    await expect(served).toBeVisible({ timeout: 15_000 })
    await s.ring('phone', served, 'Món đã ra bàn')
    await s.cut()
  })

  await test.step('gọi thêm', async () => {
    const s = await Scene.open('kh-goi-them', { phone: g })
    await s.line()
    await s.tap('phone', button(g, 'Gọi thêm Thịt bò cuộn'), 'Thêm đúng món này')
    await s.line()
    await s.tap('phone', button(g, /^Xem 1 món/), 'Mở món đã chọn')
    await s.tap('phone', button(g, 'Gửi bếp'), 'Xuống thẳng bếp')
    await expect(g.getByRole('dialog')).toHaveCount(0)
    await s.cut()
  })

  await test.step('gọi nhân viên', async () => {
    const call = button(g, 'Gọi nhân viên')
    await expect(call).toBeEnabled()
    const s = await Scene.open('kh-goi-nguoi', { phone: g })
    await s.line()

    await s.tap('phone', call, 'Có người tới bàn')
    await s.line()
    await s.ring(
      'phone',
      g.getByRole('banner').getByRole('button').last(),
      'Quán đã nhận được',
      2800,
    )
    await s.cut()
  })

  await test.step('hết giờ', async () => {
    buffetBack(table.orderId, 121)
    seatedBack(table.session, 121)
    await button(g, 'Thực đơn').click()
    await g.reload()
    const over = g.getByText(/^Hết giờ gọi món theo vé/)
    await expect(over).toBeVisible({ timeout: 15_000 })
    const s = await Scene.open('kh-het-gio', { phone: g })
    await s.line()
    await s.ring('phone', over, 'Đã hết giờ ăn', 3400)
    await s.line()
    await glide('Đồ uống')
    await s.pause(900)
    await s.ring('phone', button(g, 'Thêm Nước cam'), 'Vẫn gọi được', 3000)
    await s.cut()
  })

  await test.step('tính tiền', async () => {
    const s = await Scene.open('kh-tinh-tien', { phone: g })
    await s.line()
    await s.tap('phone', button(g, /^Đã gọi/), 'Các món đã gọi')
    const bill = g.getByRole('region', { name: 'Tạm tính' })
    await bill.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await s.pause(900)
    await s.ring('phone', bill, 'Số trong máy của quán', 3000)
    await s.line()
    await s.tap('phone', button(g, 'Xin tính tiền'), 'Mời nhân viên tới thu')
    await s.line()
    await s.cut()
  })

  await test.step('báo sai', async () => {
    const wrong = button(g, 'Bill này sai?')
    await expect(wrong).toBeVisible()
    const s = await Scene.open('kh-bao-sai', { phone: g })
    await s.line()
    await s.tap('phone', wrong, 'Báo số tiền không đúng')
    await s.tap('phone', g.getByText('Bị đòi khác số ở đây'), 'Sai ở chỗ nào')
    await s.line()
    await s.type('phone', g.getByLabel('Bạn bị đòi bao nhiêu'), '650000', 'Số tiền bị đòi')
    await s.tap('phone', button(g, 'Báo chủ quán'), 'Gửi thẳng cho chủ quán')
    await s.line()
    await expect(g.getByText('Đã báo chủ quán bill này sai')).toBeVisible()
    await s.ring('phone', g.getByText('Đã báo chủ quán bill này sai'), 'Chủ quán đã nhận', 3000)
    await s.cut()
  })
})
