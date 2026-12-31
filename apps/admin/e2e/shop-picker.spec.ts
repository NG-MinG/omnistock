import { choose, expect, expectAccessible, openShop, signIn, test } from './support'

test('từ trong cửa hàng về trang chọn cửa hàng: lọc lĩnh vực, sắp xếp được nhớ, cửa hàng vừa mở lên đầu', async ({
  page,
}) => {
  const mark = crypto.randomUUID().slice(0, 6)
  const fashion = await openShop(`Thời Trang ${mark}`)
  await fashion.api('PUT', '/trade', { line: 'FASHION' })
  const grocery = await openShop(`Bách Hóa ${mark}`)
  await grocery.api('PUT', '/trade', { line: 'GROCERY' })

  await signIn(page, 'chu.quan', `/shops/${fashion.id}`)
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Thời Trang/ })
    .click()
  await page.getByRole('link', { name: 'Xem chi tiết mọi cửa hàng' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Chọn cửa hàng' })).toBeVisible()
  const recent = page.getByRole('region', { name: 'Mở gần đây' })
  await expect(recent.getByRole('link').first()).toContainText(`Thời Trang ${mark}`)
  await expectAccessible(page)

  await page.getByLabel('Tìm cửa hàng').fill(mark)
  const found = page.getByRole('region', { name: /^Kết quả/ }).getByRole('link')
  await expect(found).toHaveCount(2)
  await expect(found.first()).toContainText('Bách Hóa')
  await choose(page.getByRole('combobox', { name: 'Sắp xếp' }), 'Tên Z–A')
  await expect(found.first()).toContainText('Thời Trang')
  const groceries = page.getByRole('button', { name: /^Tạp hóa, siêu thị/ })
  if (await groceries.isVisible()) await groceries.click()
  else await choose(page.getByRole('combobox', { name: 'Lĩnh vực' }), /^Tạp hóa, siêu thị/)
  await expect(found).toHaveCount(1)

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Sắp xếp' })).toContainText('Tên Z–A')
  await page.getByLabel('Tìm cửa hàng').fill(`bach hoa ${mark}`)
  await page.getByLabel('Tìm cửa hàng').press('Enter')
  await expect(page).toHaveURL(new RegExp(grocery.id))
})
