import { expect, test } from '@playwright/test'
import { act, expectAccessible, hire, openForSale, signIn } from './support'

test('đặt phụ thu cho bàn, bill tự cộng, chủ quán bỏ được khi có lý do', async ({ page }) => {
  const shop = await openForSale('Quán Có Phòng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables?view=arrange`)
  await act(page, 'Sửa Bàn 1')
  await page.getByLabel('Phụ thu').fill('99000000')
  await page.getByRole('button', { name: 'Lưu bàn' }).click()
  await expect(page.getByText(/Tối đa 10\.000\.000/)).toBeVisible()
  await page.getByLabel('Phụ thu').fill('50000')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu bàn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/phụ thu 50\.000/)).toBeVisible()

  await page.goto(`/shops/${shop.id}/tables`)
  await expect(page.getByRole('button', { name: /Bàn 1.*Trống.*phụ thu.*50\.000/ })).toBeVisible()

  const { session } = await shop.seat(2)
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  const parts = page.getByRole('list', { name: 'Cách tính' })
  await expect(parts.getByRole('listitem').filter({ hasText: 'Phụ thu bàn' })).toContainText(
    '50.000',
  )
  await expect(page.getByRole('button', { name: 'Thu 150.000' })).toBeVisible()
  await expectAccessible(page)

  await act(page, 'Bỏ phụ thu bàn')
  await page.getByRole('button', { name: /^Bỏ 50\.000/ }).click()
  await expect(page.getByText('Nhập lý do')).toBeVisible()
  await page.getByLabel('Lý do').fill('Phòng hỏng máy lạnh')
  await page.getByRole('button', { name: /^Bỏ 50\.000/ }).click()
  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible()
  await expect(page.getByText('Phụ thu bàn')).toHaveCount(0)
})

test('thu ngân thấy phụ thu nhưng không có nút bỏ', async ({ page }) => {
  const shop = await openForSale('Quán Có Phòng Hai')
  await shop.api('PUT', `${shop.at}/tables/${shop.table}`, {
    area: 'Tầng trệt',
    name: 'Bàn 1',
    position: 1,
    active: true,
    surcharge: 50_000,
    version: 0,
  })
  const { session } = await shop.seat(1)
  await hire(shop, 'CASHIER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await expect(page.getByRole('button', { name: 'Thu 100.000' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Cách tính' })).toContainText('Phụ thu bàn')
  await expect(page.getByRole('button', { name: 'Bỏ phụ thu bàn' })).toHaveCount(0)
})
