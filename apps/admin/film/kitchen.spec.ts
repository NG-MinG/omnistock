import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { buffetBack, sql } from '../../../infra/local/sql'
import { expect, signIn, test } from '../e2e/support'
import { desk, openNight, phone } from './shop'
import { Scene } from './stage'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()

test('việc của bếp', async ({ browser }) => {
  const shop = await openNight()
  const { categories } = await shop.api<{
    categories: { id: string; name: string; position: number; version: number }[]
  }>('GET', '/menu')
  for (const { id, name, position, version } of categories) {
    await shop.api('PUT', `/menu/categories/${id}`, {
      ...{ name, position, version, active: true },
      station: name === 'Đồ uống' ? 'Quầy pha' : 'Bếp',
    })
  }
  const beefStock = randomUUID()
  await shop.api('PUT', `/stock-items/${beefStock}`, {
    ...{ name: 'Thịt bò', unit: 'g', lowAt: 0, active: true },
  })
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: beefStock, quantity: 20_000 }],
  })
  /** Món này gọi từ mấy phút trước. */
  const sentBack = (order: string, minutes: number) =>
    sql(
      `update order_line set sent_at = sent_at - interval '${minutes} minutes' where order_id = '${order}'`,
    )
  const [one, two, three] = [
    await shop.seat('Bàn 1', [3]),
    await shop.seat('Bàn 4', [2]),
    await shop.seat('Bàn 6', [4]),
  ]
  await shop.round(one.orderId, [
    ['Thịt bò cuộn', 2, 'ít cay'],
    ['Mực nướng', 1],
    ['Nước cam', 2],
  ])
  sentBack(one.orderId, 13)
  await shop.round(two.orderId, [
    ['Lẩu thái', 1],
    ['Rau xà lách', 2],
  ])
  sentBack(two.orderId, 4)
  await shop.round(three.orderId, [
    ['Cá hồi nướng', 1],
    ['Trà đào', 1],
  ])
  await shop.move(three.orderId, 'PREPARING')

  const k = await desk(browser)
  await signIn(k, shop.people['bep.chinh'], shop.path('kitchen'))
  const lane = (name: string) => k.getByRole('region', { name, exact: true })
  const ticket = (name: string, table: string) =>
    lane(name).getByRole('listitem').filter({ hasText: table }).first()

  await test.step('màn hình', async () => {
    await expect(ticket('Mới gọi', 'Bàn 1')).toBeVisible()
    const s = await Scene.open('bp-man-hinh', { desk: k })
    await s.line()
    for (const name of ['Mới gọi', 'Đang nấu', 'Chờ mang ra']) {
      await s.ring('desk', lane(name).getByRole('heading'), name, 1700)
    }
    await s.line()
    await s.look('desk', ticket('Mới gọi', 'Bàn 1'))
    await s.pause(700)
    await s.ring('desk', ticket('Mới gọi', 'Bàn 1'), 'Một lượt gọi của bàn 1', 3000)
    await s.line()
    await s.ring(
      'desk',
      ticket('Mới gọi', 'Bàn 1')
        .getByText(/′|phút/)
        .first(),
      'Đã chờ 13 phút',
      3000,
    )
    await s.line()
    await s.ring('desk', k.getByText('ít cay').first(), 'Khách dặn ít cay', 3000)
    await s.look('desk', null)
    await s.pause(900)
    await s.cut()
  })

  await test.step('bắt đầu nấu', async () => {
    const s = await Scene.open('bp-bat-dau', { desk: k })
    await s.line()
    await s.tap('desk', button(k, 'Bắt đầu nấu Thịt bò cuộn, Bàn 1'), 'Làm món này trước')
    await s.line()
    await s.tap(
      'desk',
      ticket('Mới gọi', 'Bàn 4').getByRole('button', { name: /^Nấu cả phiếu/ }),
      'Làm cả phiếu bàn 4',
    )
    await s.line()
    await expect(ticket('Đang nấu', 'Bàn 4')).toBeVisible()
    await s.ring('desk', lane('Đang nấu').getByRole('heading'), 'Các món đang làm', 3000)
    await s.cut()
  })

  const w = await phone(browser)
  await signIn(w, shop.people['phuc.vu'], shop.path(`tables/${three.session}`))
  await test.step('nấu xong', async () => {
    await expect(w.getByText('Đang nấu').first()).toBeVisible()
    const s = await Scene.open('bp-nau-xong', { desk: k, phone: w })
    await s.line()
    await s.tap('desk', button(k, 'Nấu xong Cá hồi nướng, Bàn 6'), 'Cá hồi đã xong')
    await s.line()
    const waiting = w.getByText('Chờ mang ra').first()
    await expect(waiting).toBeVisible({ timeout: 15_000 })
    await s.ring('phone', waiting, 'Phục vụ thấy ngay', 3000)
    await s.line()
    await s.tap(
      'desk',
      ticket('Đang nấu', 'Bàn 4').getByRole('button', { name: /^Xong cả phiếu/ }),
      'Xong cả phiếu bàn 4',
    )
    await s.cut()
  })

  await test.step('hoàn tác', async () => {
    const s = await Scene.open('bp-hoan-tac', { desk: k })
    await s.line()
    const undo = button(k, 'Hoàn tác Rau xà lách, Bàn 4')
    await s.tap('desk', undo, 'Đưa món này về lại')
    await s.line()
    await expect(ticket('Đang nấu', 'Bàn 4')).toBeVisible()
    await s.ring('desk', ticket('Đang nấu', 'Bàn 4'), 'Đã về cột Đang nấu', 3200)
    await s.cut()
  })

  await test.step('xin hủy', async () => {
    await shop.askCancel(one.orderId, 'Mực nướng')
    await shop.askCancel(one.orderId, 'Thịt bò cuộn', 1)
    const allow = button(k, 'Chưa nấu, cho hủy')
    await expect(allow).toBeVisible()
    const s = await Scene.open('bp-xin-huy', { desk: k })
    await s.line()
    await s.ring('desk', ticket('Mới gọi', 'Bàn 1'), 'Bàn 1 xin hủy mực nướng', 3200)
    await s.line()
    await s.tap('desk', allow, 'Chưa làm món này')
    await expect(allow).toHaveCount(0)
    await s.line()
    await s.ring(
      'desk',
      k.getByText('Xin hủy, chờ quản lý duyệt').first(),
      'Quản lý sẽ quyết',
      3400,
    )
    await s.cut()
  })

  const guest = await phone(browser)
  buffetBack(two.orderId, 10)
  await guest.goto(`http://localhost:5174/#${await shop.codeOf('Bàn 4')}`)
  await test.step('hết món', async () => {
    await k.goto(shop.path('menu'))
    const has = k.getByRole('switch', { name: 'Còn Cá hồi nướng' })
    await expect(has).toBeVisible()
    await expect(button(guest, 'Thêm Cá hồi nướng')).toBeVisible()
    const s = await Scene.open('bp-het-mon', { desk: k, phone: guest })
    await s.line()
    await s.tap('desk', has, 'Cá hồi vừa hết')
    await expect(has).not.toBeChecked()
    await s.line()
    // Thực đơn của khách tự mới mỗi phút; tải lại để người xem không phải chờ.
    await guest.reload()
    const dish = guest.getByRole('button', { name: /^Cá hồi nướng/ }).first()
    await expect(guest.getByText('Hết món', { exact: true }).first()).toBeVisible()
    await s.ring('phone', dish, 'Không gọi được nữa', 3000)
    await s.line()
    await s.tap('desk', has, 'Có hàng lại')
    await expect(has).toBeChecked()
    await s.cut()
  })

  await test.step('khu', async () => {
    await k.goto(shop.path('kitchen'))
    const areas = k.getByRole('group', { name: 'Khu' })
    await expect(areas).toBeVisible()
    const s = await Scene.open('bp-khu', { desk: k })
    await s.line()
    await s.tap('desk', areas.getByRole('button', { name: /^Quầy pha/ }), 'Chỉ xem đồ uống')
    await s.line()
    await s.ring('desk', areas, 'Số món đang chờ ở mỗi khu', 3200)
    await s.line()
    await s.tap('desk', areas.getByRole('button', { name: /^Tất cả/ }), 'Xem lại mọi món')
    await s.cut()
  })

  await test.step('xuất kho', async () => {
    await k.goto(shop.path('stock'))
    const out = k.getByRole('button', { name: 'Xuất', exact: true })
    await expect(out).toBeVisible()
    const s = await Scene.open('bp-xuat-kho', { desk: k })
    const form = k.getByRole('dialog')
    await s.line()
    await s.tap('desk', out, 'Ghi hàng bỏ đi')
    await s.tap('desk', form.getByRole('radio', { name: 'Hỏng' }), 'Vì sao bỏ')
    await s.line()
    await s.type('desk', form.getByLabel('Số lượng Thịt bò'), '2', 'Bỏ bao nhiêu')
    await s.type('desk', form.getByLabel(/Ghi chú/), 'Tủ mát mất điện', 'Chuyện gì xảy ra')
    await s.line()
    await s.tap('desk', form.getByRole('button', { name: 'Xuất kho' }), 'Gửi phiếu cho quản lý')
    await expect(form).toHaveCount(0)
    await s.cut()
  })
})
