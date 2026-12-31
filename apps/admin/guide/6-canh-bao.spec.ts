import { randomUUID } from 'node:crypto'
import { choose, expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('cảnh báo và báo tin', async ({ page, browser }) => {
  const shop = await sampleShop()
  const cashier = await hire(shop, 'CASHIER')
  const { orderId } = await shop.order(2)
  await cashier('PUT', `${shop.at}/prints/${randomUUID()}`, { kind: 'BILL', documentId: orderId })
  const order = await cashier<{ lines: { id: string }[] }>('GET', `${shop.at}/orders/${orderId}`)
  const request = randomUUID()
  await cashier('PUT', `${shop.at}/order-lines/${order.lines[0]?.id}/cancel-requests/${request}`, {
    quantity: 2,
    reason: 'CUSTOMER_CHANGED',
  })
  await shop.api('PUT', `${shop.at}/cancel-requests/${request}/decision`, { approve: true })

  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tips`)
  await page.getByLabel('Bạn thấy chuyện gì').fill('Đơn Mang đi 1 trả tiền rồi mới hủy hàng')
  const send = page.getByRole('button', { name: 'Gửi cho chủ cửa hàng' })
  await shot(page, '6-1-bao-tin', [page.getByLabel('Bạn thấy chuyện gì'), send])
  await send.click()
  await expect(page.getByText('Đã gửi cho chủ cửa hàng')).toBeVisible()

  const owner = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    })
  ).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/alerts`)
  await expect(owner.getByText('Người gửi giấu tên')).toBeVisible()
  const conclude = owner.getByRole('button', { name: 'Ghi kết luận' })
  await shot(owner, '6-2-canh-bao', [
    owner.getByText('Người gửi giấu tên'),
    owner.getByRole('heading', { name: 'Hủy hàng sau khi in tạm tính' }),
    conclude.last(),
  ])
  await conclude.last().click()
  await choose(owner.getByLabel('Kết luận'), 'Đúng là có vấn đề')
  await owner.getByLabel('Đã tìm hiểu được gì').fill('Đã xem lại camera')
  await shot(owner, '6-3-ket-luan', [
    owner.getByLabel('Kết luận'),
    owner.getByLabel('Đã tìm hiểu được gì'),
    owner.getByRole('dialog').getByRole('button', { name: 'Ghi kết luận' }),
  ])
})

test('nhật ký', async ({ page }) => {
  const shop = await sampleShop()
  const cashier = await hire(shop, 'CASHIER')
  type Item = { id: string; categoryId: string; name: string; version: number }
  const { items } = await shop.api<{ items: Item[] }>('GET', '/menu')
  const item = items.find((i) => i.name === 'Khăn giấy hộp')
  await shop.api('PUT', `/menu/items/${item?.id}`, {
    categoryId: item?.categoryId,
    name: 'Khăn giấy hộp',
    price: 50_000,
    position: 1,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'hộp', barcodes: [] },
    version: item?.version,
  })
  const { orderId } = await shop.order(2)
  const order = await cashier<{ lines: { id: string }[] }>('GET', `${shop.at}/orders/${orderId}`)
  const request = randomUUID()
  await cashier('PUT', `${shop.at}/order-lines/${order.lines[0]?.id}/cancel-requests/${request}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  })
  await shop.api('PUT', `${shop.at}/cancel-requests/${request}/decision`, { approve: true })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/audit`)
  const cancelled = page.getByRole('button', { name: /^Hủy hàng/ }).first()
  await expect(cancelled).toBeVisible()
  await shot(page, '6-4-nhat-ky', [
    page.getByLabel('Người làm'),
    page.getByLabel('Nhóm việc'),
    page.getByRole('button', { name: /^Chọn khoảng ngày/ }),
    page.getByRole('button', { name: 'Sửa hàng: Khăn giấy hộp' }),
  ])
  await cancelled.click()
  await shot(page, '6-5-mot-viec', [
    page.getByRole('dialog').getByText('Lý do'),
    page.getByRole('dialog').getByRole('button', { name: 'Mở đơn' }),
  ])
})
