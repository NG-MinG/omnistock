import { randomUUID } from 'node:crypto'
import {
  changeRole,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hireCashier,
  openForSale,
  signIn,
  test,
} from './support'

/** docs/specs/RSK-4. */
test('chủ quán xem ai đổi giá, lọc theo nhóm, mở đơn; quản lý không thấy', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Nhật Ký')
  await hireCashier(shop)
  type Item = { id: string; categoryId: string; name: string; version: number }
  const [item] = (await shop.api<{ items: Item[] }>('GET', '/menu')).items
  if (!item) throw new Error('Cửa hàng mẫu chưa có hàng')
  await shop.api('PUT', `/menu/items/${item.id}`, {
    categoryId: item.categoryId,
    name: item.name,
    price: 56_000,
    position: 0,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'cái', barcodes: [] },
    version: item.version,
  })
  const order = randomUUID()
  await shop.api('PUT', `${shop.at}/takeaways/${order}`, {
    guest: 'Chị Hoa',
    lines: [{ itemId: item.id, optionIds: [], quantity: 1 }],
  })
  await shop.api('PUT', `${shop.at}/orders/${order}/discounts/${randomUUID()}`, {
    amount: 5000,
    reason: 'REGULAR_CUSTOMER',
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/audit`)
  const changed = page.getByRole('button', { name: `Sửa hàng: ${item.name}` })
  await expect(changed).toBeVisible()
  await expect(page.getByText('→ 56.000').first()).toBeVisible()
  await expect(page.getByText('Chị Hoa')).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await choose(page.getByLabel('Nhóm việc'), 'Đơn và giảm giá')
  await expect(page).toHaveURL(/group=ORDERS/)
  await expect(changed).toHaveCount(0)
  await page.getByRole('button', { name: 'Giảm giá', exact: true }).click()
  await expect(page.getByRole('dialog').getByText('Khách quen')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Mở đơn' }).click()
  await expect(page).toHaveURL(new RegExp(`/orders/${order}`))
  await expect(page.getByText(item.name).first()).toBeVisible()

  await changeRole(shop, 'MANAGER')
  const manager = await (await browser.newContext()).newPage()
  await signIn(manager, 'thu.ngan', `/shops/${shop.id}/audit`)
  await expect(manager.getByText(/không có quyền/i).first()).toBeVisible()
  await expect(manager.getByRole('link', { name: 'Nhật ký' })).toHaveCount(0)
})
