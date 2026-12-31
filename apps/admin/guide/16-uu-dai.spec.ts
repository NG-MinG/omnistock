import { randomUUID } from 'node:crypto'
import { act, expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('tích điểm, voucher', async ({ page, browser }) => {
  const shop = await sampleShop()
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const boss = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
    })
  ).newPage()
  const form = boss.getByRole('dialog')
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/offers?view=points`)
  await boss.getByRole('button', { name: 'Bật tích điểm' }).click()
  const second = form.getByRole('group', { name: 'Hạng 2' })
  await expect(second).toBeVisible()
  // Cao hơn một chút để thấy đủ hạng thứ hai.
  await boss.setViewportSize({ width: 1180, height: 900 })
  await shot(boss, '16-1-luat-tich-diem', [
    form.getByRole('switch', { name: 'Tích điểm cho khách' }),
    form.getByLabel('Điểm dùng được trong'),
    form.getByRole('group', { name: 'Hạng 1' }).getByLabel('Tích'),
    second.getByLabel(/^Đã mua/),
    form.getByRole('button', { name: 'Lưu luật' }),
  ])
  await boss.setViewportSize({ width: 1180, height: 760 })
  const save = async () => {
    await form.first().getByRole('button', { name: 'Lưu luật' }).click()
    await boss.getByRole('button', { name: 'Áp dụng' }).click()
    await expect(form).toHaveCount(0)
  }
  await form.getByRole('button', { name: 'Lưu luật' }).click()
  const apply = boss.getByRole('button', { name: 'Áp dụng' })
  await expect(apply).toBeVisible()
  await shot(boss, '16-12-luu-luat', [boss.getByText(/^Cao nhất/), apply])
  await apply.click()
  await expect(form).toHaveCount(0)

  await boss.getByRole('button', { name: 'Thêm mức riêng theo hàng' }).click()
  const target = form.getByLabel('Thêm hàng hoặc nhóm')
  await target.click()
  await boss
    .getByRole('option', { name: /^Cả nhóm/ })
    .last()
    .click()
  const rate = form.getByLabel(/^Mức của Cả nhóm/)
  await rate.fill('0,5')
  await shot(boss, '16-13-muc-rieng', [
    target,
    rate,
    form.getByRole('button', { name: /^Bỏ mức riêng/ }),
  ])
  await save()

  await boss.getByRole('button', { name: 'Thêm đợt nhân điểm' }).click()
  await form.getByLabel('Tên đợt').fill('Thứ Ba nhân đôi')
  for (const day of ['T2', 'T4', 'T5', 'T6', 'T7', 'CN']) {
    await form.getByRole('button', { name: day }).click()
  }
  await shot(boss, '16-14-dot-nhan-diem', [
    form.getByRole('group', { name: 'Nhân điểm lên' }),
    form.getByRole('button', { name: /^Tới hết ngày/ }),
    form.getByRole('group', { name: 'Ngày trong tuần' }),
    form.getByRole('switch', { name: 'Theo khung giờ' }),
  ])
  await save()

  await boss.getByRole('button', { name: 'Sửa giới hạn' }).click()
  await form.getByLabel('Bill có tiền hàng từ').fill('50000')
  await form.getByLabel('Mỗi bill nhiều nhất').fill('50000')
  await form.getByLabel('Điểm trả được nhiều nhất').fill('50')
  await shot(boss, '16-15-gioi-han', [
    form.getByLabel('Bill có tiền hàng từ'),
    form.getByLabel('Mỗi bill nhiều nhất'),
    form.getByLabel('Mỗi lần dùng ít nhất'),
    form.getByLabel('Điểm trả được nhiều nhất'),
  ])
  await save()

  const trial = boss.getByRole('button', { name: 'Thử công thức' })
  await shot(boss, '16-16-trang-tich-diem', [
    trial,
    boss.getByRole('button', { name: 'Sửa hạng khách' }),
    boss.getByRole('button', { name: 'Sửa mức riêng theo hàng' }),
  ])
  await trial.click()
  await form.getByLabel('Khách mua').click()
  await boss.getByRole('option').first().click()
  await form.getByRole('button', { name: 'Tính thử' }).click()
  const points = form.getByRole('list', { name: 'Điểm từng mặt hàng' })
  await expect(points).toBeVisible()
  await shot(boss, '16-17-thu-cong-thuc', [
    form.getByLabel('Hạng của khách'),
    form.getByLabel('Khách mua'),
    form.getByRole('button', { name: 'Tính thử' }),
    points,
  ])
  await boss.keyboard.press('Escape')
  await expect(form).toHaveCount(0)

  const lan = randomUUID()
  await cashier('PUT', `/customers/${lan}/enrolment`, { name: 'Chị Lan', phone: '0901234567' })
  await shop.api('PUT', `/loyalty/members/${lan}/adjustments/${randomUUID()}`, {
    points: 32_000,
    note: 'Chuyển từ thẻ giấy',
  })
  const { orderId } = await shop.order(4)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  const pick = page.getByRole('button', { name: 'Khách tích điểm' })
  await expect(pick).toBeVisible()
  await shot(page, '16-2-nut-gan-khach', [pick])
  await pick.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('lan')
  const found = dialog.getByRole('button', { name: /^Chị Lan/ })
  await expect(found).toBeVisible()
  await shot(page, '16-3-chon-khach', [
    dialog.getByRole('searchbox'),
    found,
    dialog.getByRole('button', { name: 'Gắn vào bill' }),
  ])
  await found.click()
  await dialog.getByRole('button', { name: 'Gắn vào bill' }).click()
  await page.getByRole('button', { name: 'Dùng điểm' }).click()
  await dialog.getByLabel('Số điện thoại khách đọc').fill('0901234567')
  await shot(page, '16-4-dung-diem', [
    dialog.getByLabel('Trừ vào bill'),
    dialog.getByLabel('Số điện thoại khách đọc'),
    dialog.getByRole('button', { name: /^Dùng 32/ }),
  ])
  await dialog.getByRole('button', { name: /^Dùng 32/ }).click()
  await expect(dialog).toHaveCount(0)

  await boss.goto(`/shops/${shop.id}/offers`)
  await boss.getByRole('button', { name: 'Tạo voucher' }).click()
  await form.getByLabel('Phần trăm giảm').fill('10')
  await form.getByLabel('Giảm tối đa').fill('30000')
  await form.getByLabel('Đơn từ').fill('150000')
  await form.getByLabel('Mã voucher').fill('TET10')
  await form.getByLabel('Tên chương trình').fill('Mừng xuân')
  await form.getByLabel('Tổng số lượt').fill('200')
  await expect(form.getByText(/^6\.000\.000/)).toBeVisible()
  await shot(boss, '16-5-tao-voucher', [
    form.getByLabel('Giảm tối đa'),
    form.getByLabel('Mã voucher'),
    form.getByLabel('Tổng số lượt'),
    form.getByText(/^6\.000\.000/),
    form.getByRole('button', { name: 'Tạo voucher' }),
  ])
  await form.getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(form).toHaveCount(0)

  await boss.getByRole('button', { name: 'Tạo voucher' }).click()
  await form.getByLabel('Phần trăm giảm').fill('15')
  await form.getByLabel('Giảm tối đa').fill('20000')
  await form.getByLabel('Mã voucher').fill('TRUA')
  await form.getByLabel('Tên chương trình').fill('Giờ vàng buổi trưa')
  await form.getByLabel('Tổng số lượt').fill('100')
  await form.getByRole('switch', { name: 'Theo khung giờ' }).click()
  for (const day of ['T7', 'CN']) await form.getByRole('button', { name: day }).click()
  await form.getByText('Khi nào, ở đâu').scrollIntoViewIfNeeded()
  await form.getByRole('button', { name: 'T2' }).scrollIntoViewIfNeeded()
  await shot(boss, '16-10-voucher-theo-gio', [
    form.getByRole('switch', { name: 'Theo khung giờ' }),
    form.getByLabel('Từ', { exact: true }),
    form.getByRole('group', { name: 'Ngày trong tuần' }),
  ])
  await form.getByRole('button', { name: 'Tạo voucher' }).click()
  await expect(form).toHaveCount(0)

  await boss.getByRole('button', { name: 'Tạo voucher' }).click()
  await form.getByLabel('Phần trăm giảm').fill('30')
  await form.getByLabel('Giảm tối đa').fill('50000')
  await form.getByLabel('Mã voucher').fill('NUOC30')
  await form.getByRole('switch', { name: 'Chỉ giảm một số hàng' }).click()
  const add = form.getByLabel('Thêm hàng được giảm')
  await add.click()
  await boss
    .getByRole('option', { name: /^Cả nhóm/ })
    .last()
    .click()
  await shot(boss, '16-11-voucher-theo-mon', [
    form.getByRole('switch', { name: 'Chỉ giảm một số hàng' }),
    add,
    form.getByRole('button', { name: /^Chọn lẻ/ }),
    form.getByRole('button', { name: /^Bỏ / }).first(),
  ])
  await boss.reload()

  await act(page, 'Nhập voucher', 'Việc khác với bill')
  await dialog.getByLabel('Mã voucher').fill('TET10')
  await dialog.getByRole('button', { name: 'Dùng voucher' }).click()
  const sums = page.getByRole('list', { name: 'Cách tính' })
  await expect(sums).toContainText('Voucher TET10')
  await shot(page, '16-6-bill-uu-dai', [
    page.getByRole('region', { name: 'Khách của bill' }),
    sums,
    page.getByRole('button', { name: 'Việc khác với bill' }),
  ])

  await boss.reload()
  const row = boss.getByRole('button', { name: 'TET10' })
  await expect(row).toBeVisible()
  await shot(boss, '16-7-danh-sach', [
    boss.getByText('Còn giảm tối đa'),
    boss.getByRole('row', { name: /TET10/ }),
  ])
  await row.click()
  await expect(form.getByRole('listitem')).toHaveCount(1)
  await shot(boss, '16-8-mot-voucher', [
    form.getByRole('listitem').first(),
    form.getByRole('button', { name: 'Dừng voucher' }),
  ])
  await boss.goto(`/shops/${shop.id}/customers`)
  await boss.getByRole('button', { name: 'Chị Lan' }).click()
  await form.getByRole('button', { name: 'Điểm', exact: true }).click()
  await expect(form.getByRole('listitem')).toHaveCount(2)
  await shot(boss, '16-9-so-diem', [
    form.getByRole('button', { name: 'Điểm', exact: true }),
    form.getByRole('listitem').first(),
    form.getByRole('button', { name: 'Việc khác' }),
  ])
  await boss.close()
})
