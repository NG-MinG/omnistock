import { randomUUID } from 'node:crypto'
import { expect, hire, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('khách quen, ghi nợ, thu nợ', async ({ page, browser }) => {
  const shop = await sampleShop()
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  await shop.api('PUT', `/customers/${randomUUID()}`, {
    name: 'Chị Mai văn phòng tầng 3',
    phone: '0912000111',
    marketing: true,
    creditLimit: 1_000_000,
    creditDays: 15,
    version: null,
  })
  const boss = await (
    await browser.newContext({
      viewport: { width: 1180, height: 760 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
    })
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/customers`)
  await boss.getByRole('button', { name: 'Thêm khách' }).click()
  const form = boss.getByRole('dialog')
  await form.getByLabel(/^Tên/).fill('Chú Hùng sửa xe')
  await form.getByLabel('Số điện thoại').fill('0901234567')
  await form.getByLabel('Được nợ tối đa').fill('500000')
  const save = boss.getByRole('button', { name: 'Lưu khách' })
  await shot(boss, '15-1-them-khach', [
    form.getByLabel(/^Tên/),
    form.getByLabel('Được nợ tối đa'),
    form.getByLabel('Trả trong'),
    save,
  ])
  await save.click()
  await expect(boss.getByRole('dialog')).toHaveCount(0)

  const { orderId } = await shop.order(3)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${orderId}`)
  await page.getByRole('button', { name: /^Thu 150\.000/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Ghi nợ' }).check()
  await dialog.getByLabel('Khách').fill('hung')
  await dialog.getByRole('button', { name: /^Chú Hùng/ }).click()
  const charge = dialog.getByRole('button', { name: /^Ghi nợ 150\.000/ })
  await shot(page, '15-2-ghi-no', [
    dialog.getByRole('group', { name: 'Khách trả bằng' }),
    dialog.getByText(/Được nợ thêm/),
    dialog.getByLabel('Số tiền ghi nợ'),
    charge,
  ])
  await charge.click()
  await expect(dialog).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/shifts`)
  await page.getByRole('button', { name: 'Thu nợ' }).click()
  await dialog.getByLabel('Khách').fill('hung')
  await dialog.getByRole('button', { name: /^Chú Hùng/ }).click()
  await dialog.getByLabel('Số tiền khách trả').fill('100000')
  const take = dialog.getByRole('button', { name: /^Đã nhận 100\.000/ })
  await shot(page, '15-3-thu-no', [
    dialog.getByText(/Đang nợ/),
    dialog.getByLabel('Số tiền khách trả'),
    take,
  ])
  await take.click()
  await expect(dialog).toHaveCount(0)

  await boss.reload()
  const row = boss.getByRole('button', { name: 'Chú Hùng sửa xe' })
  await expect(row).toBeVisible()
  await shot(boss, '15-4-danh-sach', [
    boss.getByRole('button', { name: /^Quá hạn/ }),
    boss.getByRole('row', { name: /Chú Hùng/ }),
  ])
  await row.click()
  const book = boss.getByRole('dialog')
  await expect(book.getByRole('listitem')).toHaveCount(2)
  await shot(boss, '15-5-so-no', [
    book.getByRole('listitem').first(),
    book.getByRole('button', { name: 'Sửa' }),
    book.getByRole('button', { name: 'Việc khác' }),
  ])
  await book.getByRole('button', { name: 'Sửa' }).click()
  await form.getByLabel('Đơn vị').fill('Công ty TNHH Hùng Phát')
  await form.getByLabel('Mã số thuế').fill('0312345678')
  await form.getByLabel('Địa chỉ trên hóa đơn').fill('9 Hai Bà Trưng, Quận 1')
  await shot(boss, '15-7-xuat-hoa-don', [
    form.getByLabel('Đơn vị'),
    form.getByLabel('Mã số thuế'),
    form.getByLabel('Địa chỉ trên hóa đơn'),
  ])
  await form.getByLabel('Địa chỉ', { exact: true }).fill('Hẻm 217 Nguyễn Thị Minh Khai, Quận 1')
  await form.getByLabel('Ghi chú').fill('Gọi trước khi giao')
  await save.click()
  const profile = book.getByRole('button', { name: 'Hồ sơ' })
  await profile.click()
  const copy = book.getByRole('button', { name: 'Chép thông tin hóa đơn' })
  await shot(boss, '15-8-ho-so', [profile, copy])
  await boss.close()
})

test('nhập khách từ Excel', async ({ page }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/customers`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  const sheet = page.getByRole('dialog')
  const table = sheet.getByLabel('Dán bảng')
  await table.fill(
    [
      'Tên\tSố điện thoại\tĐang nợ\tĐược nợ tối đa',
      'Chú Hùng sửa xe\t0901 234 567\t350.000\t500.000',
      'Chị Mai văn phòng\t0912 000 111\t\t1.000.000',
      'Cô Sáu\t123\t\t',
    ].join('\n'),
  )
  await sheet.getByRole('button', { name: 'Xem trước' }).click()
  await shot(page, '15-6-nhap-khach', [
    sheet.getByText('Sẽ thêm'),
    sheet.getByRole('region', { name: 'Dòng lỗi, chưa thêm' }),
    sheet.getByRole('button', { name: 'Thêm 2 khách' }),
  ])
})
