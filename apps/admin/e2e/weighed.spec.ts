import { randomUUID } from 'node:crypto'
import {
  act,
  checkout,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openCart,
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
  await act(page, 'Thêm hàng hóa')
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

test('gọi cua theo kg ở bàn: chọn cách nấu, cân lại, bill ghi số cân', async ({ page }) => {
  const shop = await openForSale('Hải Sản Biển Xanh')
  const pho = await shop.addItem('Món mồi', 1000)
  const [group, salt] = [randomUUID(), randomUUID()]
  await shop.api('PUT', `/menu/option-groups/${group}`, {
    name: 'Cách nấu',
    minSelect: 1,
    maxSelect: 1,
    options: [{ id: salt, name: 'Rang muối', price: 20_000 }],
  })
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    ...pho.body,
    name: 'Cua thịt',
    price: 450_000,
    measure: 'KILOGRAM',
    optionGroupIds: [group],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/takeaway`)
  await page
    .getByRole('button', { name: /^Cua thịt/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Số cân').fill('0,8')
  await dialog.getByRole('radio', { name: /^Rang muối/ }).check()
  await dialog.getByRole('button', { name: /^Thêm 380\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await openCart(page)
  await page.getByRole('button', { name: /^0,8 kg/ }).click()
  await expect(dialog.getByRole('radio', { name: /^Rang muối/ })).toBeChecked()
  await dialog.getByLabel('Số cân').fill('1,2')
  await dialog.getByRole('button', { name: /^Đổi thành 560\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: /^Gửi bếp/ }).click()
  await expect(page.getByText('1,2 kg, Rang muối').first()).toBeVisible()
  await expect(page.getByText(/450\.000.₫\/kg/).first()).toBeVisible()
  await expectAccessible(page)
})
