import { seatedBack } from '../../../infra/local/sql'
import { act, expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('thu tiền và ca', async ({ page, browser }) => {
  const shop = await sampleShop()
  await hire(shop, 'CASHIER')
  const { session } = await shop.seat(3)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Mở ca' }).click()
  await page.getByLabel('Tiền đầu ca').fill('500000')
  const open = page.getByRole('button', { name: 'Mở ca với 500.000' })
  await shot(page, '5-1-mo-ca', [page.getByLabel('Tiền đầu ca'), open])
  await open.click()
  await expect(page.getByText('Bạn đang giữ Quầy chính')).toBeVisible()

  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await act(page, 'Giảm giá')
  await page.getByRole('radio', { name: '10%' }).check()
  await page.getByRole('radio', { name: 'Khách quen' }).check()
  const discount = page.getByRole('button', { name: 'Giảm 10%' })
  await shot(page, '5-9-giam-gia', [
    page.getByRole('group', { name: 'Cách giảm' }),
    page.getByRole('group', { name: 'Mức hay dùng' }),
    page.getByRole('group', { name: 'Lý do' }),
    discount,
  ])
  await discount.click()
  const drop = page.getByRole('button', { name: 'Bỏ Giảm 10%' })
  await expect(page.getByText('Chờ duyệt', { exact: true })).toBeVisible()
  await shot(page, '5-10-cho-duyet-giam', [page.getByText('Chờ duyệt', { exact: true }), drop])

  const boss = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
    })
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/approvals`)
  const allow = boss.getByRole('button', { name: /Cho giảm 15\.000/ })
  await expect(allow).toBeVisible()
  await shot(boss, '5-11-duyet-giam-gia', [allow])
  await boss.goto(`/shops/${shop.id}/settings?part=money`)
  await boss.getByRole('button', { name: /^Mức giảm giá/ }).click()
  await shot(boss, '5-12-muc-giam-gia', [
    boss.getByLabel(/^Thu ngân tự giảm/),
    boss.getByLabel(/^Quản lý tự giảm/),
    boss.getByRole('button', { name: 'Lưu mức giảm' }),
  ])
  await boss.getByRole('button', { name: 'Bỏ qua' }).click()
  await boss.getByRole('button', { name: /^Phí dịch vụ/ }).click()
  await boss.getByLabel('Phần trăm trên tiền món').fill('5')
  await shot(boss, '5-13-phi-dich-vu', [
    boss.getByLabel('Phần trăm trên tiền món'),
    boss.getByRole('button', { name: 'Lưu phí dịch vụ' }),
  ])
  await boss.getByRole('button', { name: 'Bỏ qua' }).click()
  await boss.getByRole('button', { name: /^Làm tròn tiền mặt/ }).click()
  await boss.getByRole('radio', { name: /^1\.000/ }).check()
  await shot(boss, '5-15-lam-tron', [
    boss.getByRole('group', { name: 'Bớt phần lẻ dưới' }),
    boss.getByRole('button', { name: 'Lưu mức làm tròn' }),
  ])
  await boss.getByRole('button', { name: 'Bỏ qua' }).click()
  await boss.goto(`/shops/${shop.id}/tables?view=arrange`)
  await act(boss, 'Sửa Bàn 1')
  await boss.getByLabel('Phụ thu').fill('50000')
  await shot(boss, '5-14-phu-thu-ban', [
    boss.getByLabel('Phụ thu'),
    boss.getByRole('button', { name: 'Lưu bàn' }),
  ])
  await boss.getByLabel('Phụ thu').fill('')
  await boss.getByLabel('Giá một giờ').fill('120000')
  await shot(boss, '5-16-gia-gio', [
    boss.getByLabel('Giá một giờ'),
    boss.getByLabel('Làm tròn lên'),
    boss.getByRole('button', { name: 'Lưu bàn' }),
  ])
  const room = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/tables/${room}`, {
    area: 'Tầng 2',
    name: 'Phòng hát 1',
    position: 90,
    active: true,
    hourlyRate: 120_000,
    minuteStep: 15,
  })
  const sitting = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/sessions/${sitting}`, { tableId: room })
  seatedBack(sitting, 95)
  await boss.goto(`/shops/${shop.id}/tables/${sitting}`)
  const clocks = boss.getByRole('region', { name: 'Tính giờ' })
  const stop = clocks.getByRole('button', { name: /^Dừng/ })
  await shot(boss, '5-17-dang-tinh-gio', [clocks.getByText('tạm tính').locator('..'), stop])
  await stop.click()
  await expect(boss.getByRole('button', { name: 'Thu 210.000' })).toBeVisible()
  await clocks.getByRole('button', { name: 'Sửa giờ Phòng hát 1' }).click()
  await boss.getByRole('menuitem', { name: 'Sửa số phút' }).click()
  await boss.getByLabel('Khách ngồi thật').fill('60')
  await shot(boss, '5-18-sua-gio', [
    boss.getByLabel('Khách ngồi thật'),
    boss.getByLabel('Lý do'),
    boss.getByRole('button', { name: 'Lưu số phút' }),
  ])
  await boss.close()
  await drop.click()
  await page.getByRole('button', { name: 'Thu 150.000' }).click()
  await page.getByLabel('Khách đưa').fill('200000')
  const taken = page.getByRole('button', { name: /Đã nhận 150\.000/ })
  await shot(page, '5-2-thu-tien', [
    page.getByLabel('Khách đưa'),
    page.getByRole('dialog').getByRole('status'),
    taken,
  ])
  await taken.click()
  await page.getByRole('button', { name: 'Hoàn tiền' }).click()
  await page.getByLabel('Số tiền hoàn').fill('50000')
  await page.getByLabel('Lý do').fill('Món nguội')
  const refund = page.getByRole('button', { name: /Xin hoàn 50\.000/ })
  await shot(page, '5-3-xin-hoan-tien', [
    page.getByLabel('Số tiền hoàn'),
    page.getByLabel('Lý do'),
    refund,
  ])
  await refund.click()
  await expect(page.getByText(/chờ duyệt: Món nguội/)).toBeVisible()

  const owner = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
    })
  ).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/approvals`)
  const approve = owner.getByRole('button', { name: /Duyệt 50\.000/ })
  await expect(approve).toBeVisible()
  await shot(owner, '5-4-duyet-hoan-tien', [approve])
  await approve.click()
  await expect(owner.getByText('Không có việc nào đang chờ.')).toBeVisible()

  await page.goto(`/shops/${shop.id}/shifts`)
  await expect(page.getByText('Bạn đang giữ Quầy chính')).toBeVisible()
  const count = page.getByRole('button', { name: 'Đóng ca' })
  await shot(page, '5-5-dang-giu-ca', [page.getByRole('button', { name: 'Chi khác' }), count])
  await count.click()
  await page.getByLabel('Tiền đếm được').fill('595000')
  const close = page.getByRole('button', { name: /Đã đếm 595\.000/ })
  await shot(page, '5-6-dem-tien', [page.getByLabel('Tiền đếm được'), close])
  await close.click()
  await expect(page.getByText('Thiếu 5.000')).toBeVisible()
  await shot(page, '5-7-ket-qua-ca', [page.getByText('Thiếu 5.000')])
  await owner.goto(`/shops/${shop.id}/today`)
  await expect(owner.getByText(/1 ca lệch tiền/)).toBeVisible()
  await shot(owner, '5-8-trong-ngay', [owner.getByText(/1 ca lệch tiền/)])
})
