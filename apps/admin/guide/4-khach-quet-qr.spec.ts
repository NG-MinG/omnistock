import { expect, signIn, test } from '../e2e/support'
import { phonePage, sampleShop, shot } from './shots'

test('khách quét QR', async ({ page, browser }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/qr-codes?store=${shop.store}`)
  await page.getByRole('button', { name: 'Tạo 4 mã' }).click()
  const print = page.getByRole('button', { name: 'In 4 mã' })
  await expect(print).toBeVisible()
  await shot(page, '4-1-ma-qr', [print, page.getByRole('button', { name: 'Đổi mã Bàn 1' })])
  const codes = await shop.api<{ name: string; code: string }[]>('GET', `${shop.at}/table-codes`)

  const guest = await phonePage(browser, 'http://localhost:5174')
  await guest.goto(`/#${codes.find((c) => c.name === 'Bàn 1')?.code}`)
  await guest.getByRole('button', { name: /^Bún chả/ }).click()
  await shot(guest, '4-8-khach-xem-mon', [
    guest.getByLabel('Ghi chú cho Bún chả'),
    guest.getByRole('dialog').getByRole('button', { name: 'Thêm Bún chả' }),
    guest.getByRole('button', { name: /^Thêm món/ }),
  ])
  await guest.getByRole('button', { name: 'Đóng' }).click()
  await guest.getByRole('button', { name: 'Thêm Phở bò' }).click()
  const cart = guest.getByRole('button', { name: /Xem 1 món đã chọn/ })
  await shot(guest, '4-2-khach-chon-mon', [
    guest.getByLabel('Tìm món'),
    guest.getByText('Bún chả', { exact: true }),
    guest.getByRole('button', { name: 'Thêm Bún chả' }),
    cart,
  ])
  await cart.click()
  await guest.getByLabel('Ghi chú cho Phở bò').fill('không hành')
  const send = guest.getByRole('button', { name: 'Gửi cho quán' })
  await shot(guest, '4-3-khach-gui', [guest.getByLabel('Ghi chú cho Phở bò'), send])
  await send.click()
  await expect(guest.getByText('Đã gửi, chờ nhân viên xác nhận')).toBeVisible()
  await shot(guest, '4-4-khach-cho', [guest.getByText('Đã gửi, chờ nhân viên xác nhận')])

  await page.goto(`/shops/${shop.id}/tables`)
  const accept = page.getByRole('button', { name: 'Mở bàn, gửi bếp Bàn 1' })
  await expect(accept).toBeVisible()
  await shot(page, '4-5-nhan-vien-xac-nhan', [
    accept,
    page.getByRole('button', { name: 'Không nhận Bàn 1' }),
  ])
  await accept.click()
  await expect(guest.getByText('Chờ bếp')).toBeVisible({ timeout: 10_000 })
  const bill = guest.getByRole('button', { name: 'Xin tính tiền' })
  await shot(guest, '4-6-khach-xin-tinh-tien', [
    guest.getByRole('button', { name: 'Gọi nhân viên' }),
    bill,
    guest.getByRole('button', { name: 'Gọi thêm Phở bò' }),
  ])
  await bill.click()
  await page.reload()
  const done = page.getByRole('button', { name: 'Đã tới Bàn 1' })
  await expect(done).toBeVisible()
  await shot(page, '4-7-khach-goi', [done])

  await guest.getByRole('button', { name: 'Bill này sai?' }).click()
  await guest.getByText('Bị đòi khác số ở đây').click()
  await guest.getByLabel('Bạn bị đòi bao nhiêu').fill('80000')
  await guest.getByLabel('Kể thêm').fill('Bill giấy có thêm tiền khăn')
  const report = guest.getByRole('button', { name: 'Báo chủ quán' })
  await shot(guest, '4-9-khach-bao-bill', [
    guest.getByRole('dialog').getByText(/^Số ở đây/),
    guest.getByText('Bị đòi khác số ở đây'),
    guest.getByLabel('Bạn bị đòi bao nhiêu'),
    report,
  ])
  await report.click()
  await expect(guest.getByText('Đã báo chủ quán bill này sai')).toBeVisible()
  await page.goto(`/shops/${shop.id}/alerts`)
  const alert = page.getByRole('listitem').filter({ hasText: 'Khách báo bill sai' })
  await expect(alert).toBeVisible()
  await shot(page, '4-10-chu-quan-xem', [
    alert.getByText(/^Trong máy/).last(),
    alert.getByRole('link', { name: /Bàn 1/ }),
    alert.getByRole('button', { name: 'Ghi kết luận' }),
  ])
})
