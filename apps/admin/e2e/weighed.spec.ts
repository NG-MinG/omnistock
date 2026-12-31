import { randomUUID } from 'node:crypto'
import {
  checkout,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  scan,
  signIn,
  test,
} from './support'

test('tạo hàng bán theo kg, cân ở quầy, quét tem cân, thu đúng tiền', async ({ page }) => {
  const shop = await openForSale('Nông Sản Cô Tư')
  await shop.addItem('Hàng mồi', 1000)
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Thêm hàng', exact: true }).click()
  await sheet.getByLabel(/^Tên (món|hàng)/).fill('Thịt ba chỉ')
  await sheet.getByRole('radio', { name: 'Kg' }).check()
  await expect(sheet.getByLabel('Đơn vị')).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Thêm mức' })).toHaveCount(0)
  await sheet.getByLabel(/^Giá một kg/).fill('185000')
  await sheet.getByLabel('Mã vạch').fill('2000017')
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText(/185\.000.₫\/kg/).filter({ visible: true })).toBeVisible()

  await page.goto(`/shops/${shop.id}/counter`)
  const pork = page.getByRole('button', { name: /^Thịt ba chỉ/ }).first()
  await pork.click()
  // Con trỏ nằm sẵn ở ô số cân: gõ ngay được.
  await expect(sheet.getByLabel('Số cân')).toBeFocused()
  await sheet.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(sheet.getByText(/^Nhập số cân từ/)).toBeVisible()
  await page.keyboard.press('Escape')
  await pork.click()
  await sheet.getByLabel('Số cân').fill('1.250')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await sheet.getByRole('button', { name: /^Thêm 231\.250/ }).click()
  await expect(sheet).toHaveCount(0)
  // Tem in từ cân: 0,8 kg. Sai số kiểm tra thì không đoán.
  await scan(page, '2000017008004')
  await scan(page, '2000017008005')
  await expect(page.getByText('Không có hàng nào mang mã 2000017008005')).toBeVisible()
  await checkout(page)
  await page.getByRole('button', { name: /^0,8 kg/ }).click()
  await sheet.getByLabel('Số cân').fill('0,5')
  await sheet.getByRole('button', { name: /^Đổi thành 92\.500/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Bỏ Thịt ba chỉ/ })).toHaveCount(2)
  await expectAccessible(page)
  await page.getByRole('button', { name: /^Thu 323\.750/ }).click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()

  await page.goto(`/shops/${shop.id}/reports?view=items`)
  await expect(page.getByText('1,75 kg').filter({ visible: true }).first()).toBeVisible()
  await page.goto(`/shops/${shop.id}/stock`)
  await expect(
    page
      .getByText(/1,75 kg/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible()
})
