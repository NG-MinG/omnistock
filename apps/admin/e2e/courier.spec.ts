import { randomUUID } from 'node:crypto'
import {
  API,
  checkout,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  rowOf,
  scan,
  signIn,
  test,
} from './support'

const SHIRT = '8930000000062'

async function openStall(name: string) {
  const shop = await openForSale(name)
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const shirt = randomUUID()
  await shop.api('PUT', `/menu/items/${shirt}`, {
    categoryId: categories[0]?.id,
    name: 'Áo thun',
    price: 100_000,
    position: 1,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'cái', barcodes: [SHIRT] },
  })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  return { ...shop, shirt }
}

test('đơn Facebook gửi đơn vị giao hàng: thu hộ, rồi dán mã để đối soát', async ({ page }) => {
  const shop = await openStall('Tiệm Gửi Hàng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels?view=couriers`)
  await page.getByRole('button', { name: 'Thêm đơn vị' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Lưu đơn vị' }).click()
  await expect(dialog.getByText('Nhập tên')).toBeVisible()
  await dialog.getByLabel('Tên').fill('Giao Nhanh')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: 'Lưu đơn vị' }).dblclick()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Giao Nhanh', exact: true })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await page.goto(`/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Áo thun/ })).toBeVisible()
  await scan(page, SHIRT)
  await checkout(page)
  await choose(page.getByLabel('Bán qua'), 'Facebook')
  await page.getByRole('button', { name: 'Việc khác với đơn này' }).click()
  await page.getByRole('menuitem', { name: 'Gửi đơn vị giao hàng' }).click()
  await page.getByRole('radio', { name: 'Giao hàng thu hộ' }).check()
  await dialog.getByRole('button', { name: /^Ghi thu hộ 100\.000/ }).click()
  await expect(dialog.getByText('Chọn đơn vị giao hàng')).toBeVisible()
  await choose(dialog.getByLabel('Đơn vị giao hàng'), 'Giao Nhanh')
  await dialog.getByLabel('Mã vận đơn').fill('gn 1')
  await dialog.getByRole('button', { name: /^Ghi thu hộ 100\.000/ }).click()
  await expect(dialog.getByText(/^Mã vận đơn từ 3 tới 40/)).toBeVisible()
  await dialog.getByLabel('Mã vận đơn').fill('gn0001')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: /^Ghi thu hộ 100\.000/ }).dblclick()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Giao Nhanh thu hộ, mã GN0001')).toBeVisible()

  await page.goto(`/shops/${shop.id}/channels`)
  await page.getByRole('button', { name: 'Giao Nhanh', exact: true }).click()
  await dialog.getByLabel('Tìm mã vận đơn, hoặc dán nhiều mã').fill('GN0001 GN0002')
  await dialog.getByRole('checkbox', { name: /^Chọn cả 1 đơn/ }).click()
  await dialog.getByLabel('Thực nhận').fill('75000')
  await expect(dialog.getByRole('status').filter({ hasText: 'Họ giữ lại' })).toContainText('(25%)')
  await expectAccessible(page)
  await dialog.getByRole('button', { name: 'Đối soát 1 đơn' }).dblclick()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Không ai còn giữ tiền của bạn.')).toBeVisible()
})

test('đơn web giao qua đơn vị ngoài: bấm đã giao là đơn xong, tiền sang sổ của họ', async ({
  page,
}) => {
  const shop = await openStall('Tiệm Giao Ngoài')
  const [zone, courier, order] = [randomUUID(), randomUUID(), randomUUID()]
  await shop.api('PUT', `/couriers/${courier}`, { name: 'Giao Nhanh', active: true })
  const { code } = await shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
    accepting: true,
    opensAt: 0,
    closesAt: 1440,
    pickup: true,
    delivery: true,
    leadMinutes: 30,
    minTotal: 0,
    freeShipFrom: null,
    checkStock: false,
    booking: false,
    zones: [{ id: zone, name: 'Dưới 3 km', fee: 15_000 }],
    feeBy: 'ZONE',
    distanceFees: [],
    version: null,
  })
  const sent = await fetch(`${API}/public/shop/orders/${order}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Shop-Code': code,
      'X-Guest-Key': randomUUID(),
    },
    body: JSON.stringify({
      name: 'Cô Bảy',
      phone: '0912345678',
      address: '12 Lê Lợi',
      zoneId: zone,
      total: 115_000,
      lines: [{ itemId: shop.shirt, optionIds: [], quantity: 1 }],
    }),
  })
  expect(sent.ok).toBe(true)
  await shop.api('PUT', `${shop.at}/web-orders/${order}/accepted`)
  // Hàng hóa không qua bếp nên nhận xong là giao được ngay.

  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  const row = rowOf(page, 'Cô Bảy')
  await row.getByRole('button', { name: /^Giao đi/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Giao Nhanh' }).check()
  await dialog.getByLabel('Mã vận đơn').fill('GN0009')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await dialog.getByRole('button', { name: 'Giao đi' }).dblclick()
  await expect(dialog).toHaveCount(0)
  await row.getByRole('button', { name: /^Đã giao/ }).click()
  await expect(page.getByText(/Giao Nhanh đang giữ 115\.000/).first()).toBeVisible()

  const accounts = await shop.api<object[]>('GET', `${shop.at}/channel-accounts`)
  expect(accounts).toMatchObject([{ courier: 'Giao Nhanh', orders: 1, owed: 115_000 }])
  const done = await shop.api<{ status: string }>('GET', `${shop.at}/orders/${order}`)
  expect(done.status).toBe('COMPLETED')
})
