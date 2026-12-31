import { randomUUID } from 'node:crypto'
import { expect, openForSale, signIn, test } from '../e2e/support'
import { shot } from './shots'

test('giá theo nhóm khách', async ({ page }) => {
  const shop = await openForSale('Vật Liệu Bà Lan')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'MATERIALS' })
  const sample = await shop.addItem('Hàng mồi', 1000)
  await shop.api('PUT', `/menu/items/${sample.id}`, { ...sample.body, active: false, version: 0 })
  for (const [name, price, unit] of [
    ['Xi măng', 95_000, 'bao'],
    ['Sơn lót 5 lít', 420_000, 'thùng'],
    ['Bay trát', 45_000, 'cái'],
  ] as const) {
    await shop.api('PUT', `/menu/items/${randomUUID()}`, {
      ...sample.body,
      name,
      price,
      goods: { unit, barcodes: [] },
    })
  }
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await shop.api('PUT', `/customers/${randomUUID()}`, {
    name: 'Anh Tư thợ hồ',
    phone: '0901234567',
    marketing: false,
    creditLimit: 0,
    creditDays: 30,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=groups`)
  const add = page.getByRole('button', { name: 'Thêm nhóm giá' })
  await expect(add).toBeVisible()
  await shot(page, '26-1-chua-co-nhom', [page.getByRole('button', { name: 'Giá theo nhóm' }), add])
  await page.setViewportSize({ width: 1180, height: 860 })
  await add.click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Tên nhóm').fill('Thợ')
  await form.getByLabel('Giảm chung').fill('5')
  await form.getByLabel(/^Thêm hàng/).click()
  await page.getByRole('option', { name: /^Sơn lót/ }).click()
  await form.getByLabel('Giá của Sơn lót 5 lít').fill('380000')
  await shot(page, '26-2-them-nhom', [
    form.getByLabel('Tên nhóm'),
    form.getByLabel('Giảm chung'),
    form.getByLabel('Giá của Sơn lót 5 lít'),
    form.getByLabel(/^Thêm hàng/),
    form.getByRole('button', { name: 'Lưu nhóm' }),
  ])
  await form.getByRole('button', { name: 'Lưu nhóm' }).click()
  await expect(form).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/customers`)
  await page
    .getByRole('button', { name: /^Anh Tư/ })
    .filter({ visible: true })
    .click()
  await page.getByRole('button', { name: /^Sửa/ }).click()
  await page.getByLabel('Nhóm giá').click()
  await page.getByRole('option', { name: /^Thợ/ }).click()
  const save = page.getByRole('button', { name: 'Lưu khách' })
  await shot(page, '26-3-xep-khach', [page.getByLabel('Nhóm giá'), save])
  await save.click()
  await expect(save).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  for (const name of [/^Xi măng/, /^Sơn lót/]) {
    await page.getByRole('button', { name }).first().click()
  }
  await shot(page, '26-4-chon-khach', [page.getByRole('button', { name: 'Chọn khách' })])
  await page.getByRole('button', { name: 'Chọn khách' }).click()
  await page.getByLabel('Khách', { exact: true }).fill('anh tư')
  await form.getByRole('button', { name: /^Anh Tư/ }).click()
  await page.getByRole('button', { name: 'Chọn khách này' }).click()
  const pay = page.getByRole('button', { name: /^Thu 470\.250/ })
  await expect(pay).toBeVisible()
  await shot(page, '26-5-gia-doi', [
    page.getByText('Giá Thợ', { exact: true }),
    page.getByText('giá nhóm').first(),
    pay,
  ])
  await pay.click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()
  await page.goto(`/shops/${shop.id}/reports?view=staff`)
  const saved = page.getByRole('heading', { name: 'Bớt theo giá nhóm' })
  await expect(saved).toBeVisible()
  await shot(page, '26-6-bao-cao', [saved])
})
