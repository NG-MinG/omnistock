import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  printSlip,
  signIn,
  test,
} from './support'

test('hồ sơ khách: ghi đủ, tìm bằng tên đơn vị, chép thông tin hóa đơn', async ({
  page,
  context,
}) => {
  const shop = await openForSale('Quán Hồ Sơ')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await signIn(page, 'chu.quan', `/shops/${shop.id}/customers`)
  await page.getByRole('button', { name: 'Thêm khách' }).first().click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel(/^Tên/).fill('Chị Lan')
  await sheet.getByLabel('Đơn vị').fill('Công ty Hoa Sen')
  await sheet.getByLabel('Mã số thuế').fill('123')
  await sheet.getByLabel('Ngày sinh').fill('31/02/1990')
  await sheet.getByRole('button', { name: 'Lưu khách' }).click()
  await expect(sheet.getByText('Mã số thuế gồm 10 số')).toBeVisible()
  await expect(sheet.getByText('Viết ngày/tháng/năm')).toBeVisible()
  await sheet.getByLabel('Mã số thuế').fill('0312345678')
  await sheet.getByLabel('Ngày sinh').fill('28/02/1990')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await sheet.getByRole('button', { name: 'Lưu khách' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('searchbox').first().fill('hoa sen')
  await page.getByRole('button', { name: 'Chị Lan' }).click()
  await page.getByRole('button', { name: 'Hồ sơ' }).click()
  await expect(page.getByText('28/02/1990')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Chép thông tin hóa đơn' }).click()
  await expect(page.getByText('Đã chép thông tin hóa đơn')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'Công ty Hoa Sen\nMST: 0312345678',
  )

  // Sửa thứ khác thì hồ sơ còn nguyên.
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await expect(page.getByLabel('Ngày sinh')).toHaveValue('28/02/1990')
  await page.getByLabel('Địa chỉ', { exact: true }).fill('5 Lê Lợi')
  await page.getByRole('button', { name: 'Lưu khách' }).click()
  await page.getByRole('button', { name: 'Hồ sơ' }).click()
  await expect(page.getByText('5 Lê Lợi')).toBeVisible()
  await expect(page.getByText('Công ty Hoa Sen')).toBeVisible()
})

test('nhân viên có số để gọi; cửa hàng có người liên hệ và dòng cuối phiếu', async ({ page }) => {
  const shop = await openForSale('Quán Liên Hệ')
  await hire(shop, 'SELLER')
  const { orderId } = await shop.order(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  const more = 'Việc với thu.ngan@omnistock.localhost'
  await act(page, 'Sửa tên, quyền', more)
  await page.getByLabel('Số điện thoại').fill('0903 333 444')
  await page.getByLabel('Ngày vào làm').fill('05/01/2026')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: more }).click()
  await expect(page.getByRole('menuitem', { name: 'Gọi 0903 333 444' })).toBeVisible()

  await page.goto(`/shops/${shop.id}/stores`)
  await act(page, 'Người liên hệ')
  await page.getByRole('textbox', { name: 'Người liên hệ' }).fill('Bà Lan')
  await page.getByLabel('Số điện thoại').fill('09')
  await page.getByRole('button', { name: 'Lưu liên hệ' }).click()
  await expect(page.getByText('Số điện thoại có 8 tới 15 chữ số')).toBeVisible()
  await page.getByLabel('Số điện thoại').fill('0905 555 666')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu liên hệ' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await act(page, 'Người liên hệ')
  await expect(page.getByRole('textbox', { name: 'Người liên hệ' })).toHaveValue('Bà Lan')
  await page.getByRole('button', { name: 'Bỏ qua' }).click()

  await act(page, 'Sửa thông tin', 'Việc với Chi nhánh 1')
  await page.getByLabel('Dòng cuối phiếu').fill('Wi-Fi: phobalan\nMở cửa 6:00')
  await page.getByRole('button', { name: 'Lưu chi nhánh' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/orders/${orderId}?store=${shop.store}`)
  await expect(page.getByRole('button', { name: /^Thu / }).first()).toBeVisible()
  await printSlip(page, 'In tạm tính')
  await expect(page.getByText('Wi-Fi: phobalan')).toBeVisible()
})
