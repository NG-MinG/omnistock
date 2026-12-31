import { randomUUID } from 'node:crypto'
import { act, expect, openShop, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('thiết lập', async ({ page }) => {
  const shop = await sampleShop()
  await shop.api('PUT', `/stores/${randomUUID()}`, { name: 'Chi nhánh 2' })
  const part = (name: string) =>
    page
      .getByRole('navigation', { name: 'Phần thiết lập' })
      .getByRole('button', { name: new RegExp(`^${name}`) })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  await expect(page.getByRole('switch', { name: 'Kênh bán' })).toBeVisible()
  await page.getByRole('button', { name: 'Trợ lý' }).click()
  await page.getByRole('radio', { name: '1–3 người' }).check()
  await page.getByRole('radio', { name: 'Trang web riêng' }).check()
  await page.getByRole('radio', { name: '02:00' }).check()
  await shot(page, '23-8-tro-ly', [
    page.getByRole('group', { name: 'Mấy người làm một ca?' }),
    page.getByRole('button', { name: 'Xem thay đổi' }),
  ])
  await page.getByRole('button', { name: 'Xem thay đổi' }).click()
  await page.getByRole('checkbox', { name: /^Khoản chi khỏi chờ duyệt/ }).click()
  await shot(page, '23-9-xem-thay-doi', [
    page.getByRole('checkbox', { name: /^Khoản chi khỏi chờ duyệt/ }),
    page.getByRole('button', { name: 'Sửa câu trả lời' }),
    page.getByRole('button', { name: /^Áp dụng/ }),
  ])
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /^Bỏ/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('switch', { name: 'Đặt bàn' }).click()
  await shot(page, '23-1-phan-dang-dung', [
    page.getByRole('combobox', { name: 'Áp dụng cho' }),
    page.getByLabel('Tìm thiết lập'),
    page.getByRole('switch', { name: 'Đặt bàn' }),
    page.getByRole('button', { name: 'Lưu thiết lập' }),
  ])
  await page.getByRole('switch', { name: 'Đặt bàn' }).click()

  await part('Đơn web').click()
  await page.getByLabel('Đơn chờ nhận hết hạn sau').fill('20')
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByRole('button', { name: 'Lưu thiết lập' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Áp dụng cho' }).click()
  await page.getByRole('option', { name: 'Chi nhánh 2' }).click()
  await page.getByLabel('Đơn chờ nhận hết hạn sau').fill('45')
  await page.getByRole('button', { name: 'Đóng thông báo' }).click()
  await shot(page, '23-2-rieng-cua-hang', [
    page.getByRole('combobox', { name: 'Áp dụng cho' }),
    page.getByLabel('Đơn chờ nhận hết hạn sau'),
    page.getByRole('button', { name: /^Theo mức chung/ }),
  ])
  await page.getByRole('button', { name: 'Bỏ', exact: true }).click()

  await page.getByRole('combobox', { name: 'Áp dụng cho' }).click()
  await page.getByRole('option', { name: 'Mọi cửa hàng' }).click()
  await part('Tiền và ngày bán').click()
  await page.getByRole('button', { name: /^Giờ chốt ngày/ }).click()
  await shot(page, '23-3-gio-chot-ngay', [
    page.getByRole('combobox', { name: 'Ngày mới bắt đầu lúc' }),
    page.getByRole('button', { name: 'Lưu giờ chốt ngày' }),
  ])
  await page.getByRole('button', { name: 'Bỏ qua' }).click()

  await part('Hủy món').click()
  await page.getByRole('switch', { name: 'Cho hủy trước, duyệt sau' }).click()
  await shot(page, '23-4-huy-truoc', [
    page.getByRole('switch', { name: 'Cho hủy trước, duyệt sau' }),
    page.getByLabel('Chờ quản lý ít nhất'),
    page.getByLabel('Mỗi món không quá'),
    page.getByLabel('Mỗi người, mỗi ngày tối đa'),
  ])
  await page.getByRole('button', { name: 'Bỏ', exact: true }).click()

  await part('Quyền nhân viên').click()
  await page.getByLabel('Khoản chi khỏi chờ duyệt tới').fill('50000')
  await shot(page, '23-6-quyen-nhan-vien', [
    page.getByLabel('Khoản chi khỏi chờ duyệt tới'),
    page.getByLabel('Tổng khỏi chờ duyệt mỗi ca'),
    page.getByRole('switch', { name: 'Bếp được duyệt hủy món chưa nấu' }),
    page.getByRole('switch', { name: 'Quản lý được đổi giá bán' }),
  ])
  await page.getByRole('button', { name: 'Bỏ', exact: true }).click()

  await part('Lý do').click()
  await page.getByRole('button', { name: /^Hủy món:/ }).click()
  const reason = page.getByLabel('Thêm giá trị Lý do')
  for (const text of ['Khách về sớm', 'Đổ khi bưng']) {
    await reason.fill(text)
    await reason.press('Enter')
  }
  await shot(page, '23-7-ly-do', [
    reason,
    page.getByRole('button', { name: 'Bỏ Khách về sớm' }),
    page.getByRole('button', { name: 'Lưu lý do' }),
  ])
  await page.getByRole('button', { name: 'Bỏ qua' }).click()

  await part('Cảnh báo').click()
  await shot(page, '23-5-canh-bao', [
    page.getByRole('switch', { name: 'Hủy món sau khi in tạm tính' }),
    page.getByLabel('Từ', { exact: true }).first(),
  ])
})

test('tìm, đã chỉnh, lịch sử, chép', async ({ page }) => {
  const shop = await sampleShop()
  const second = randomUUID()
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  const set = (storeId: string | null, name: string, value: number) =>
    shop.api('PUT', '/settings', { storeId, changes: [{ name, value }] })
  await set(null, 'QR_ROUND_TOTAL', 2_000_000)
  await set(null, 'WEB_ORDER_WAITS', 20)
  await set(shop.store, 'WEB_ORDER_WAITS', 45)
  await shop.api('PUT', `${shop.at}/service-charge`, { percent: 5 })
  await shop.api('PUT', `${shop.at}/cash-rounding`, { unit: 1000 })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  const edited = page.getByRole('button', { name: /^Đã chỉnh/ })
  await edited.click()
  await shot(page, '23-10-da-chinh', [
    edited,
    page.getByRole('button', { name: /^Về mặc định/ }).first(),
  ])
  await edited.click()
  await page.getByLabel('Tìm thiết lập').fill('ship')
  await shot(page, '23-11-tim', [
    page.getByLabel('Tìm thiết lập'),
    page.getByRole('region', { name: 'Ở màn khác' }),
  ])
  await page.getByLabel('Tìm thiết lập').fill('')

  await act(page, 'Lịch sử')
  const row = page.getByRole('button', { name: 'Phí dịch vụ', exact: true })
  await expect(row).toBeVisible()
  await shot(page, '23-12-lich-su', [page.getByRole('combobox', { name: 'Phần' }), row])
  await row.click()
  await page.getByRole('button', { name: 'Trả về bản trước' }).click()
  await expect(page.getByRole('list', { name: 'Sẽ đổi' })).toBeVisible()
  await shot(page, '23-13-tra-ve', [
    page.getByRole('list', { name: 'Sẽ đổi' }),
    page.getByRole('button', { name: 'Trả về', exact: true }),
  ])
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await page.getByRole('button', { name: 'Về Thiết lập' }).click()

  await act(page, 'Chép sang cửa hàng khác')
  await shot(page, '23-14-chep-chon', [
    page.getByRole('combobox', { name: 'Lấy từ' }),
    page.getByRole('group', { name: 'Chép sang' }),
    page.getByRole('group', { name: 'Phần cần chép' }),
    page.getByRole('button', { name: 'Xem trước' }),
  ])
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await shot(page, '23-15-chep-xem', [
    page.getByRole('region', { name: 'Chi nhánh 2' }),
    page.getByRole('button', { name: 'Chọn lại' }),
    page.getByRole('button', { name: 'Chép sang 1 cửa hàng' }),
  ])
})

test('việc cần làm để mở bán', async ({ page }) => {
  const shop = await openShop('Quán Bà Lan')
  await shop.addItem('Bún chả', 45_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/today`)
  const list = page.getByRole('region', { name: 'Việc cần làm' })
  await expect(list).toBeVisible()
  await shot(page, '23-16-viec-can-lam', [
    list.getByRole('link', { name: /^Nhập thực đơn/ }),
    list.getByRole('link', { name: /^Thêm bàn/ }),
    list.getByRole('button', { name: 'Trợ lý' }),
    list.getByRole('button', { name: 'Việc khác với danh sách này' }),
  ])
})
