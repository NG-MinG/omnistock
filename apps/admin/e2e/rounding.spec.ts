import { expect, test } from '@playwright/test'
import { checkout, expectAccessible, openForSale, signIn } from './support'

type Paid = { amount: number; roundedOff: number; tendered: number }

test('bớt phần lẻ khi thu tiền mặt, hoàn thì đưa đúng số đã nhận', async ({ page }) => {
  const shop = await openForSale('Quán Bớt Lẻ')
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await shop.api('PUT', `${shop.at}/service-charge`, { percent: 5 })
  const { session, orderId: order } = await shop.seat(1)
  // 50.000 giảm 11% còn 44.500, phí 5% là 2.225.
  await shop.api('PUT', `${shop.at}/orders/${order}/discounts/${crypto.randomUUID()}`, {
    percent: 11,
    reason: 'REGULAR_CUSTOMER',
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings?part=money`)
  await page.getByRole('button', { name: /^Làm tròn tiền mặt/ }).click()
  await expect(page.getByRole('radio', { name: 'Không' })).toBeChecked()
  await page.getByRole('radio', { name: /^1\.000/ }).check()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu mức làm tròn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await page.getByRole('button', { name: 'Thu 46.725' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Bớt lẻ 725.*khách trả 46\.000/)).toBeVisible()
  await expect(dialog.getByLabel('Khách đưa')).toHaveValue('46.000')
  // Thu một phần thì không bớt.
  await dialog.getByLabel('Số tiền thu').fill('20000')
  await expect(dialog.getByText(/Bớt lẻ/)).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /Đã nhận 20\.000/ })).toBeVisible()
  await dialog.getByLabel('Số tiền thu').fill('46725')
  await dialog.getByLabel('Khách đưa').fill('50000')
  await expect(dialog.getByRole('status')).toContainText('4.000')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /Đã nhận 46\.000/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText(/Bớt lẻ 725/)).toBeVisible()
  const [paid] = await shop.api<Paid[]>('GET', `${shop.at}/orders/${order}/payments`)
  expect(paid).toMatchObject({ amount: 46_725, roundedOff: 725, tendered: 50_000 })

  await page.getByRole('button', { name: 'Đóng thông báo' }).click()
  await page.getByRole('button', { name: 'Hoàn tiền' }).click()
  await expect(dialog.getByText(/Đưa khách 46\.000/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: /Xin hoàn 46\.000/ })).toBeVisible()
})

test('bán ở quầy: tiền phải đưa và tiền thối đã trừ phần lẻ', async ({ page }) => {
  const shop = await openForSale('Quầy Bớt Lẻ')
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await shop.api('PUT', `${shop.at}/cash-rounding`, { unit: 500 })
  const group = crypto.randomUUID()
  await shop.api('PUT', `/menu/categories/${group}`, { name: 'Hàng', position: 5, active: true })
  await shop.api('PUT', `/menu/items/${crypto.randomUUID()}`, {
    categoryId: group,
    name: 'Kẹo dừa',
    price: 10_750,
    position: 0,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'gói', barcodes: [] },
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await page.getByRole('button', { name: /^Kẹo dừa/ }).click()
  await checkout(page)
  await expect(page.getByText(/Đã bớt lẻ 250/)).toBeVisible()
  await expectAccessible(page)
  await page.getByLabel('Khách đưa').fill('20000')
  await page.getByRole('button', { name: /^Thu 10\.500/ }).click()
  await expect(page.getByText(/^Quầy 1, đã thu 10\.500/)).toBeVisible()
  await expect(page.getByRole('status').getByText(/^9\.500/)).toBeVisible()
})
