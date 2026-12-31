import { randomUUID } from 'node:crypto'
import { checkout, choose, expect, scan, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('gửi đơn vị giao hàng, đối soát tiền thu hộ', async ({ page }) => {
  const shop = await sampleShop()
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const [coffee, courier] = [randomUUID(), randomUUID()]
  await shop.api('PUT', `/menu/items/${coffee}`, {
    categoryId: categories[0]?.id,
    name: 'Cà phê rang gói 500 g',
    price: 150_000,
    position: 9,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'gói', barcodes: ['8930000000055'] },
  })
  await shop.api('PUT', `/couriers/${courier}`, {
    name: 'Giao Nhanh',
    phone: '1900 0001',
    active: true,
  })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  for (const code of ['GN000101', 'GN000102', 'GN000103']) {
    const id = randomUUID()
    await shop.api('PUT', `${shop.at}/counter-sales/${id}`, {
      channel: 'FACEBOOK',
      lines: [{ itemId: coffee, optionIds: [], quantity: 2 }],
    })
    await shop.api('PUT', `${shop.at}/orders/${id}/courier-payments/${randomUUID()}`, {
      amount: 300_000,
      courierId: courier,
      courierCode: code,
    })
    await shop.api('PUT', `${shop.at}/counter-sales/${id}/handed-over`)
  }
  const sheet = page.getByRole('dialog')

  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels?view=couriers`)
  await expect(page.getByRole('button', { name: 'Giao Nhanh', exact: true })).toBeVisible()
  await shot(page, '21-1-don-vi-giao', [
    page.getByRole('button', { name: 'Đơn vị giao', exact: true }),
    page.getByRole('button', { name: 'Thêm đơn vị' }),
    page.getByRole('row', { name: /Giao Nhanh/ }),
  ])

  await page.goto(`/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Cà phê rang/ })).toBeVisible()
  await scan(page, '8930000000055')
  await checkout(page)
  await choose(page.getByLabel('Bán qua'), 'Facebook')
  await page.getByRole('button', { name: 'Việc khác với đơn này' }).click()
  await page.getByRole('menuitem', { name: 'Gửi đơn vị giao hàng' }).click()
  const way = page.getByRole('radio', { name: 'Giao hàng thu hộ' })
  await way.check()
  await choose(sheet.getByLabel('Đơn vị giao hàng'), 'Giao Nhanh')
  await sheet.getByLabel('Mã vận đơn').fill('GN000104')
  const collect = sheet.getByRole('button', { name: /^Ghi thu hộ 150\.000/ })
  await shot(page, '21-2-ghi-thu-ho', [
    sheet.getByText('Giao hàng thu hộ', { exact: true }),
    sheet.getByLabel('Đơn vị giao hàng'),
    sheet.getByLabel('Mã vận đơn'),
    collect,
  ])
  await collect.click()
  await expect(sheet).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/channels`)
  await page.getByRole('button', { name: 'Giao Nhanh', exact: true }).click()
  const find = sheet.getByLabel('Tìm mã vận đơn, hoặc dán nhiều mã')
  await find.fill('GN000101 GN000102')
  const all = sheet.getByText('Chọn cả 2 đơn')
  await all.click()
  await sheet.getByLabel('Thực nhận').fill('556000')
  await shot(page, '21-3-doi-soat', [
    find,
    all,
    sheet.getByLabel('Thực nhận'),
    sheet.getByText('Họ giữ lại'),
    sheet.getByRole('button', { name: 'Đối soát 2 đơn' }),
  ])
})
