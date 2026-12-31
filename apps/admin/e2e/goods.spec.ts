import { randomUUID } from 'node:crypto'
import {
  act,
  checkout,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  scan,
  signIn,
  test,
} from './support'

const CAN = '8930000000024'
const CASE = '8930000000031'

/** Quán bán bia lon 15.000 và thùng 24 lon 330.000. */
async function openRetail(name: string) {
  const shop = await openForSale(name)
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const can = randomUUID()
  const add = (id: string, itemName: string, price: number, goods: object) =>
    shop.api('PUT', `/menu/items/${id}`, {
      categoryId: categories[0]?.id,
      name: itemName,
      price,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods,
    })
  await add(can, 'Bia lon', 15_000, { unit: 'lon', barcodes: [CAN] })
  const box = { unit: 'thùng', barcodes: [CASE], pack: { itemId: can, size: 24 } }
  await add(randomUUID(), 'Bia thùng', 330_000, box)
  const openShift = () =>
    shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, { drawerId: shop.drawer, openingCash: 0 })
  type Level = { name: string; onHand: number }
  const left = async () =>
    (await shop.api<Level[]>('GET', `${shop.at}/stock`)).find((i) => i.name === 'Bia lon')?.onHand
  return { ...shop, can, openShift, left }
}

test('tạo áo nhiều cỡ, quét mã cho từng loại, trùng mã thì được báo, rồi bán', async ({ page }) => {
  const shop = await openRetail('Quán Bán Áo')
  await shop.openShift()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await act(page, 'Thêm hàng nhiều cỡ, màu')
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Tên hàng').fill('Áo thun')
  await sheet.getByLabel('Giá bán chung').fill('150000')
  await sheet.getByLabel('Thêm giá trị Màu').fill('Đỏ')
  await sheet.getByLabel('Thêm giá trị Cỡ').fill('M')
  await sheet.getByLabel('Thêm giá trị Cỡ').press('Enter')
  await sheet.getByLabel('Thêm giá trị Cỡ').fill('l')
  await page.getByRole('option', { name: 'L', exact: true }).click()
  await expect(sheet.getByLabel('Cỡ, giá trị 2')).toHaveValue('L')
  await expect(sheet.getByText('2 đang bán')).toBeVisible()
  await sheet.getByLabel('Giá Đỏ, L').fill('160000')
  await sheet.getByLabel('Mã vạch Đỏ, M').focus()
  await scan(page, CAN)
  await sheet.getByRole('button', { name: 'Tạo mã cho Đỏ, L' }).click()
  await expect(sheet.getByLabel('Mã vạch Đỏ, L')).toHaveValue(/^2\d{12}$/)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await sheet.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(sheet.getByText(/Bia lon/)).toBeVisible()
  await sheet.getByLabel('Mã vạch Đỏ, M').fill('AO-DO-M')
  await sheet.getByRole('button', { name: 'Lưu hàng' }).dblclick()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Áo thun/ })).toHaveCount(1)

  await page.goto(`/shops/${shop.id}/counter`)
  await page.getByRole('button', { name: /^Áo thun/ }).click()
  await page.getByRole('radio', { name: 'Đỏ' }).check()
  await page.getByRole('radio', { name: 'L', exact: true }).check()
  await expectAccessible(page)
  await page.getByRole('button', { name: /^Thêm 160\.000/ }).click()
  await scan(page, 'AO-DO-M')
  await checkout(page)
  await expect(page.getByRole('button', { name: /^Thu 310\.000/ })).toBeVisible()
  await expect(page.getByLabel('Số lượng Áo thun (Đỏ, M)')).toHaveValue('1')
})

test('quét ở quầy, thối tiền, quét tiếp là khách mới', async ({ page }) => {
  const shop = await openRetail('Quán Quét Mã')
  await shop.openShift()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Bia lon/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Phở bò/ })).toHaveCount(0)
  await scan(page, CASE)
  await scan(page, CAN)
  await page.getByLabel('Tìm hàng, mã vạch').focus()
  await scan(page, CAN)
  await expect(page.getByLabel('Tìm hàng, mã vạch')).toHaveValue('')
  await scan(page, '000000')
  await expect(page.getByText('Không có hàng nào mang mã 000000')).toBeVisible()
  await checkout(page)
  await page.getByLabel('Khách đưa').fill('300000')
  await page.getByRole('button', { name: /^Thu 360\.000/ }).click()
  await expect(page.getByText('Khách đưa chưa đủ')).toBeVisible()
  await page.getByLabel('Khách đưa').fill('400000')
  await expect(page.getByRole('status').filter({ hasText: '40.000' })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: /^Thu 360\.000/ }).dblclick()
  await expect(page.getByText(/^Quầy 1, đã thu 360\.000/)).toBeVisible()
  await expectAccessible(page)
  expect(await shop.left()).toBe(-26)

  await scan(page, CAN)
  await checkout(page)
  await expect(page.getByLabel('Số lượng Bia lon')).toHaveValue('1')
  await expect(page.getByRole('button', { name: /^Thu 15\.000/ })).toBeVisible()
})

test('đứt mạng ngay sau khi thu: bấm lại không thu hai lần', async ({ page }) => {
  const shop = await openRetail('Quán Rớt Mạng')
  await shop.openShift()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await expect(page.getByRole('button', { name: /^Bia lon/ })).toBeVisible()
  await scan(page, CAN)
  // Máy chủ đã ghi nhận tiền nhưng câu trả lời không về tới máy.
  let lost = 0
  await page.route('**/payments/*', async (route) => {
    if (lost++ > 0) return route.continue()
    await route.fetch()
    await route.abort()
  })
  await checkout(page)
  const collect = page.getByRole('button', { name: /^Thu 15\.000/ })
  await collect.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Số lượng Bia lon')).toHaveCount(0)
  await collect.click()
  await expect(page.getByText(/^Quầy 1, đã thu 15\.000/)).toBeVisible()
  expect(await shop.left()).toBe(-1)
  const drawer = await shop.api<{ shift: { id: string } }>('GET', `${shop.at}/shifts/mine`)
  expect(drawer.shift).toBeTruthy()
  await page.goto(`/shops/${shop.id}/orders`)
  await expect(page.getByText('Quầy 1').filter({ visible: true })).toHaveCount(0)
})

test('chưa mở ca thì không thu được; thu sau thì đơn nằm ở Đơn hàng', async ({ page }) => {
  const shop = await openRetail('Quán Thu Sau')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/counter`)
  await expect(page.getByText('Bạn chưa mở ca')).toBeVisible()
  await scan(page, CAN)
  await checkout(page)
  await expect(page.getByRole('button', { name: /^Thu 15\.000/ })).toBeDisabled()
  await act(page, 'Khách, giảm giá, thu sau', 'Việc khác với đơn này')
  await expect(page).toHaveURL(/\/orders\//)
  await expect(page.getByRole('heading', { name: 'Quầy 1' })).toBeVisible()
  await expectAccessible(page)
})

test('kiểm kê bằng máy quét: thùng cộng 24, không thấy số sổ', async ({ page }) => {
  const shop = await openRetail('Quán Đếm Hàng')
  await hire(shop, 'WAREHOUSE')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/stock`)
  await act(page, 'Kiểm kê')
  await expect(page.getByLabel('Số lượng Bia lon')).toBeVisible()
  await scan(page, CASE)
  await scan(page, CAN)
  await expect(page.getByLabel('Số lượng Bia lon')).toHaveValue('25')
  await expectAccessible(page)
})

test('phục vụ không có màn Quầy', async ({ page }) => {
  const shop = await openRetail('Quán Phân Quyền')
  await hire(shop, 'WAITER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/counter`)
  await expect(page.getByText(/không có quyền/i)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Quầy' })).toHaveCount(0)
})
