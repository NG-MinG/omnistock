import { randomUUID } from 'node:crypto'
import {
  checkout,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

test('lập nhóm giá, xếp khách, thu ngân chọn khách thì giỏ đổi giá rồi thu', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Vật Liệu Giá Nhóm')
  const sample = await shop.addItem('Hàng mồi', 1000)
  const goods = (name: string, price: number) => ({
    ...sample.body,
    name,
    price,
    goods: { unit: 'cái', barcodes: [] },
  })
  const cement = randomUUID()
  await shop.api('PUT', `/menu/items/${cement}`, goods('Xi măng', 45_500))
  await shop.api('PUT', `/menu/items/${randomUUID()}`, goods('Gạch ống', 40_000))
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const customer = randomUUID()
  await shop.api('PUT', `/customers/${customer}`, {
    name: 'Anh Thợ Tư',
    phone: '0901234567',
    marketing: false,
    creditLimit: 0,
    creditDays: 30,
  })

  const boss = await (
    await browser.newContext({ locale: 'vi-VN', viewport: page.viewportSize() })
  ).newPage()
  await signIn(boss, 'chu.quan', `/shops/${shop.id}/offers?view=groups`)
  await boss.getByRole('button', { name: 'Thêm nhóm giá' }).click()
  const form = boss.getByRole('dialog')
  await form.getByLabel('Tên nhóm').fill('Thợ')
  await form.getByLabel('Giảm chung').fill('60')
  await form.getByRole('button', { name: 'Lưu nhóm' }).click()
  await expect(form.getByText('Từ 0 tới 50')).toBeVisible()
  await form.getByLabel('Giảm chung').fill('10')
  await form.getByLabel(/^Thêm (món|hàng)/).click()
  await boss.getByRole('option', { name: /^Gạch ống/ }).click()
  await form.getByLabel('Giá của Gạch ống').fill('38000')
  await expectAccessible(boss)
  await expectNoSidewaysScroll(boss)
  await form.getByRole('button', { name: 'Lưu nhóm' }).click()
  await expect(form).toHaveCount(0)
  await expect(rowOf(boss, 'Thợ')).toContainText('Giảm 10%')
  await expectAccessible(boss)

  await boss.goto(`/shops/${shop.id}/customers`)
  await boss
    .getByRole('button', { name: /^Anh Thợ Tư/ })
    .filter({ visible: true })
    .click()
  await boss.getByRole('button', { name: /^Sửa/ }).click()
  await boss.getByLabel('Nhóm giá').click()
  await boss.getByRole('option', { name: /^Thợ/ }).click()
  await boss.getByRole('button', { name: 'Lưu khách' }).click()
  await expect(boss.getByLabel('Nhóm giá')).toHaveCount(0)
  await boss.context().close()

  await signIn(page, 'thu.ngan', `/shops/${shop.id}/counter`)
  for (const name of [/^Xi măng/, /^Gạch ống/]) {
    await page.getByRole('button', { name }).first().click()
  }
  await checkout(page)
  await expect(page.getByRole('button', { name: /^Thu 85\.500/ })).toBeVisible()
  await page.getByRole('button', { name: 'Chọn khách' }).click()
  await page.getByLabel('Khách', { exact: true }).fill('thợ tư')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Anh Thợ Tư/ })
    .click()
  await page.getByRole('button', { name: 'Chọn khách này' }).click()
  await expect(page.getByText('Giá Thợ', { exact: true })).toBeVisible()
  const pay = page.getByRole('button', { name: /^Thu 78\.950/ })
  await expect(pay).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Chủ sửa giá lúc Quầy đang mở: máy chủ ra số khác thì không tự thu.
  await shop.api('PUT', `/menu/items/${cement}`, { ...goods('Xi măng', 50_000), version: 0 })
  await pay.click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toHaveCount(0)
  await page.getByRole('button', { name: /^Thu 83\.000/ }).click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()

  const report = await shop.api<{ customers: { priceGroupId: string }[] }>(
    'POST',
    '/customers/search',
    { query: 'thợ tư' },
  )
  expect(report.customers[0]?.priceGroupId).toBeTruthy()
})

test('thu ngân không có chỗ lập nhóm giá, gọi thẳng cũng bị từ chối', async ({ page }) => {
  const shop = await openForSale('Quán Không Cho Thu Ngân Đặt Giá')
  const cashier = await hire(shop, 'CASHIER')
  await expect(
    cashier('PUT', `/menu/price-groups/${randomUUID()}`, {
      name: 'Bạn tôi',
      percent: 50,
      prices: [],
      active: true,
    }),
  ).rejects.toThrow(/403/)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/offers?view=groups`)
  await expect(page.getByRole('button', { name: 'Thêm nhóm giá' })).toHaveCount(0)
})
