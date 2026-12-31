import type { Page } from '@playwright/test'
import { buffetBack } from '../../../infra/local/sql'
import {
  act,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  signIn,
  test,
} from './support'

const strip = (page: Page) => page.getByRole('region', { name: 'Vé buffet' })
const dialog = (page: Page) => page.getByRole('dialog')

/** Quán bật vé buffet, có hai loại vé trên nhóm Trà (có Phở bò); nhóm Đồ uống ngoài vé. */
async function buffetShop(name: string) {
  const shop = await openForSale(name)
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const grill = categories[0]?.id ?? ''
  const drinks = crypto.randomUUID()
  await shop.api('PUT', `/menu/categories/${drinks}`, {
    name: 'Đồ uống',
    position: 1,
    active: true,
  })
  await shop.api('PUT', `/menu/items/${crypto.randomUUID()}`, {
    categoryId: drinks,
    name: 'Bia lon',
    price: 25_000,
    position: 0,
    active: true,
    optionGroupIds: [],
  })
  await shop.api('PUT', '/settings', {
    changes: [{ name: 'SHOW_BUFFET', value: 1 }],
  })
  const plan = async (planName: string, prices: [string, number][]) => {
    const id = crypto.randomUUID()
    const tickets = prices.map(([label, price]) => ({
      itemId: crypto.randomUUID(),
      name: label,
      price,
    }))
    await shop.api('PUT', `/buffet-plans/${id}`, {
      id,
      name: planName,
      minutes: 120,
      lastOrderMinutes: 15,
      categoryIds: [grill],
      tickets,
      active: true,
    })
    return { id, tickets }
  }
  return { ...shop, grill, plan }
}

test('khai loại vé, bán vé, gọi món trong vé, đổi vé rồi thu đúng tiền vé', async ({ page }) => {
  const shop = await buffetShop('Buffet Khai Vé')
  await shop.plan('Buffet hải sản', [['Mỗi khách', 399_000]])
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu?view=buffets`)
  await page.getByRole('button', { name: 'Thêm loại vé' }).click()
  const sheet = dialog(page)
  await sheet.getByLabel('Tên loại vé').fill('Buffet nướng 299')
  await sheet.getByLabel('Tên vé 1').fill('Người lớn')
  await sheet.getByLabel('Giá vé 1').fill('299000')
  await sheet.getByRole('button', { name: 'Lưu loại vé' }).click()
  await expect(sheet.getByText('Nhập giá, vé miễn phí thì nhập 0')).toBeVisible()
  await sheet.getByLabel('Giá vé 2').fill('149000')
  await sheet.getByRole('checkbox', { name: 'Trà' }).check()
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Lưu loại vé' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Buffet nướng 299' })).toBeVisible()

  // Vé không lẫn vào thực đơn: không gọi được như món thường.
  await page.getByRole('button', { name: 'Món', exact: true }).click()
  await expect(page.getByText('Phở bò')).toBeVisible()
  await expect(page.getByText('Người lớn')).toHaveCount(0)

  const { session, orderId } = await shop.seat(1)
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await strip(page).getByRole('button', { name: 'Bán vé' }).click()
  await page.getByRole('radio', { name: 'Buffet nướng 299' }).check()
  await page.getByRole('button', { name: 'Thêm Người lớn' }).click()
  await page.getByRole('button', { name: 'Thêm Người lớn' }).click()
  await page.getByRole('button', { name: 'Thêm Trẻ em' }).click()
  await dialog(page)
    .getByRole('textbox', { name: /Số khách của bàn/ })
    .fill('3')
  await expect(page.getByText(/^Món gọi trước khi mua vé vẫn tính tiền: Phở bò/)).toBeVisible()
  await expectAccessible(page, [], true)
  await dialog(page).getByRole('button', { name: 'Bán 3 vé' }).dblclick()
  await expect(dialog(page)).toHaveCount(0)
  await expect(strip(page)).toContainText('3 khách, 3 vé')
  await expect(page.getByRole('button', { name: 'Thu 797.000' })).toBeVisible()

  await page.getByRole('button', { name: 'Gọi món' }).click()
  await page.getByRole('button', { name: /^Phở bò Trong vé/ }).click()
  await expect(page.getByRole('button', { name: /^Người lớn/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Gửi bếp 1 món' }).click()
  await expect(page.getByRole('button', { name: 'Thu 797.000' })).toBeVisible()

  await act(page, 'Đổi loại vé', 'Việc khác với vé')
  await page.getByRole('button', { name: 'Thêm Mỗi khách' }).click()
  await page.getByRole('button', { name: 'Thêm Mỗi khách' }).click()
  await page.getByRole('button', { name: 'Thêm Mỗi khách' }).click()
  await dialog(page).getByRole('button', { name: 'Đổi sang 3 vé' }).click()
  await expect(strip(page)).toContainText('Buffet hải sản')
  await expect(page.getByRole('button', { name: 'Thu 1.247.000' })).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  const { lines } = await shop.api<{ lines: { id: string; status: string }[] }>(
    'GET',
    `${shop.at}/orders/${orderId}`,
  )
  for (const l of lines.filter((x) => x.status === 'SENT')) {
    await shop.api('PUT', `${shop.at}/order-lines/${l.id}/status`, { status: 'SERVED' })
  }
  await page.reload()
  await page.getByRole('button', { name: 'Thu 1.247.000' }).click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  await expect(page).toHaveURL(/tables(\?|$)/)
  await page.goto(`/shops/${shop.id}/reports`)
  await expect(page.getByRole('region', { name: 'Vé buffet' })).toContainText('3 vé')
})

test('hết giờ thì không gọi thêm món theo vé; người phục vụ không thêm giờ được, quản lý thì được', async ({
  page,
  browser,
}) => {
  const shop = await buffetShop('Buffet Hết Giờ')
  const { id, tickets } = await shop.plan('Buffet nướng', [['Mỗi khách', 299_000]])
  const staff = await hire(shop, 'WAITER')
  const session = crypto.randomUUID()
  const { orderId } = await staff<{ orderId: string }>('PUT', `${shop.at}/sessions/${session}`, {
    tableId: shop.table,
  })
  await staff('PUT', `${shop.at}/orders/${orderId}/buffet-sales/${crypto.randomUUID()}`, {
    planId: id,
    tickets: [{ itemId: tickets[0]?.itemId, quantity: 2 }],
    guests: 2,
  })
  buffetBack(orderId, 121)

  const waiter = await (await browser.newContext()).newPage()
  await signIn(waiter, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await expect(strip(waiter)).toContainText('Hết giờ')
  await expect(strip(waiter).getByRole('button', { name: 'Thêm giờ' })).toHaveCount(0)
  await waiter.getByRole('button', { name: 'Gọi món' }).click()
  await expect(waiter.getByRole('button', { name: /^Phở bò.*Hết giờ/ })).toBeDisabled()
  await expect(waiter.getByRole('button', { name: /^Bia lon/ })).toBeEnabled()

  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await expectFilter(page, 'Sắp hết giờ', 1)
  await page.getByRole('button', { name: /^Bàn 1/ }).click()
  await strip(page).getByRole('button', { name: 'Thêm giờ' }).click()
  await page.getByRole('radio', { name: '30 phút' }).check()
  await page.getByRole('radio', { name: 'Món ra chậm' }).check()
  await expectAccessible(page, [], true)
  await dialog(page).getByRole('button', { name: 'Thêm 30 phút' }).click()
  await expect(strip(page)).toContainText(/còn (30|29) phút/)
})

test('đóng bàn thiếu vé phải ghi lý do, nhật ký có đủ', async ({ page }) => {
  const shop = await buffetShop('Buffet Thiếu Vé')
  const { id, tickets } = await shop.plan('Buffet nướng', [['Mỗi khách', 299_000]])
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const session = crypto.randomUUID()
  const { orderId } = await shop.api<{ orderId: string }>('PUT', `${shop.at}/sessions/${session}`, {
    tableId: shop.table,
  })
  await shop.api('PUT', `${shop.at}/orders/${orderId}/buffet-sales/${crypto.randomUUID()}`, {
    planId: id,
    tickets: [{ itemId: tickets[0]?.itemId, quantity: 3 }],
    guests: 4,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  await expect(strip(page)).toContainText('Thiếu 1 vé')
  await expect(page.getByText('Bàn còn thiếu 1 vé so với số khách.')).toBeVisible()
  await page.getByRole('button', { name: 'Thu 897.000' }).click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  const short = page.getByRole('dialog', { name: 'Bàn 1 thiếu vé buffet' })
  await expect(short).toBeVisible()
  await expectAccessible(page, [], true)
  await short.getByRole('button', { name: 'Vẫn đóng' }).click()
  await expect(short.getByRole('alert')).toHaveText('Chọn lý do')
  await short.getByRole('radio', { name: 'Khách về trước, không ăn' }).check()
  await short.getByRole('button', { name: 'Vẫn đóng' }).click()
  await expect(page).toHaveURL(/tables(\?|$)/)
  await page.goto(`/shops/${shop.id}/audit`)
  await expect(page.getByText('Đóng bàn thiếu vé buffet').first()).toBeVisible()
})

test('khách quét QR: chưa có vé thì khóa món bán kèm vé, có vé thì gọi món không tính tiền', async ({
  browser,
}) => {
  const shop = await buffetShop('Buffet Quét Mã')
  const { id, tickets } = await shop.plan('Buffet nướng', [['Mỗi khách', 299_000]])
  const { categories } = await shop.api<{
    categories: { id: string; name: string; position: number; version: number }[]
  }>('GET', '/menu')
  const tea = categories.find((c) => c.id === shop.grill)
  await shop.api('PUT', `/menu/categories/${shop.grill}`, {
    name: tea?.name,
    position: tea?.position,
    active: true,
    ticketOnly: true,
    version: tea?.version,
  })
  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await (
    await browser.newContext({ viewport: { width: 360, height: 740 } })
  ).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByText('Gọi nhân viên để mua vé.')).toBeVisible()
  await expect(guest.getByRole('button', { name: 'Thêm Phở bò' })).toHaveCount(0)
  await expect(guest.getByRole('button', { name: 'Thêm Bia lon' })).toBeVisible()
  await expectAccessible(guest)

  const session = crypto.randomUUID()
  const { orderId } = await shop.api<{ orderId: string }>('PUT', `${shop.at}/sessions/${session}`, {
    tableId: shop.table,
  })
  await shop.api('PUT', `${shop.at}/orders/${orderId}/buffet-sales/${crypto.randomUUID()}`, {
    planId: id,
    tickets: [{ itemId: tickets[0]?.itemId, quantity: 2 }],
    guests: 2,
  })
  await guest.reload()
  await expect(guest.getByText(/Buffet nướng, còn 1(19|20) phút/)).toBeVisible()
  await guest.getByRole('button', { name: 'Thêm Phở bò' }).click()
  await guest.getByRole('button', { name: /Xem 1 món đã chọn/ }).click()
  await expectAccessible(guest)
  await guest.getByRole('button', { name: 'Gửi cho quán' }).click()
  await expect
    .poll(async () => {
      const order = await shop.api<{ total: number }>('GET', `${shop.at}/orders/${orderId}`)
      return order.total
    })
    .toBe(598_000)
  await expectNoSidewaysScroll(guest)
})
