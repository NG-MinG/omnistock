import { choose, expect, expectAccessible, openShop, signIn, test } from './support'

test('từ trong quán về trang chọn quán: lọc lĩnh vực, sắp xếp được nhớ, quán vừa mở lên đầu', async ({
  page,
}) => {
  const mark = crypto.randomUUID().slice(0, 6)
  const salon = await openShop(`Salon ${mark}`)
  await salon.api('PUT', '/trade', { trade: 'RETAIL', line: 'SERVICES' })
  const cafe = await openShop(`Cà Phê ${mark}`)
  await cafe.api('PUT', '/trade', { trade: 'FOOD', line: 'CAFE' })

  await signIn(page, 'chu.quan', `/shops/${salon.id}`)
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Salon/ })
    .click()
  await page.getByRole('link', { name: 'Xem chi tiết mọi cửa hàng' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Chọn cửa hàng' })).toBeVisible()
  const recent = page.getByRole('region', { name: 'Mở gần đây' })
  await expect(recent.getByRole('link').first()).toContainText(`Salon ${mark}`)
  await expectAccessible(page)

  await page.getByLabel('Tìm cửa hàng').fill(mark)
  const found = page.getByRole('region', { name: /^Kết quả/ }).getByRole('link')
  await expect(found).toHaveCount(2)
  await expect(found.first()).toContainText('Cà Phê')
  await choose(page.getByRole('combobox', { name: 'Sắp xếp' }), 'Tên Z–A')
  await expect(found.first()).toContainText('Salon')
  const cafes = page.getByRole('button', { name: /^Cà phê, trà sữa/ })
  if (await cafes.isVisible()) await cafes.click()
  else await choose(page.getByRole('combobox', { name: 'Lĩnh vực' }), /^Cà phê, trà sữa/)
  await expect(found).toHaveCount(1)

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Sắp xếp' })).toContainText('Tên Z–A')
  await page.getByLabel('Tìm cửa hàng').fill(`ca phe ${mark}`)
  await page.getByLabel('Tìm cửa hàng').press('Enter')
  await expect(page).toHaveURL(new RegExp(cafe.id))
})
