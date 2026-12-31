import { closedBack } from '../../../infra/local/sql'
import { businessDay, shiftDay } from '../src/lib/format'
import {
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  type Shop,
  signIn,
  test,
} from './support'

/** Bán một đơn mang đi cho tới khi giao xong, qua API. */
async function sold(shop: Shop & { drawer: string }, itemId: string, quantity: number) {
  const id = crypto.randomUUID()
  const at = `/stores/${shop.store}`
  const { due } = await shop.api<{ due: number }>('PUT', `${at}/takeaways/${id}`, {
    lines: [{ itemId, quantity, optionIds: [] }],
  })
  await shop.api('PUT', `${at}/orders/${id}/payments/${crypto.randomUUID()}`, {
    amount: due,
    tendered: due,
  })
  await shop.api('PUT', `${at}/takeaways/${id}/handed-over`)
  return id
}

test('chủ quán xem báo cáo: tổng, mặt hàng, tải bảng, đổi khoảng ngày', async ({ page }) => {
  const shop = await openForSale('Quán Báo Cáo')
  const tissue = (await shop.addItem('Khăn giấy hộp', 40_000)).id
  await shop.addItem('Chè bưởi', 20_000)
  const shift = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 })
  await sold(shop, tissue, 3)
  closedBack(await sold(shop, tissue, 2), 1)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/reports`)
  await expect(page.getByText('200.000 ₫').first()).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await page.getByRole('button', { name: 'Hàng', exact: true }).click()
  await expect(page.getByText('Khăn giấy hộp').filter({ visible: true })).toBeVisible()
  await expectFilter(page, 'Chưa bán', 2)
  const box = page.getByRole('combobox', { name: 'Lọc' })
  if (await box.isVisible()) {
    await box.click()
    await page.getByRole('option', { name: 'Chưa bán' }).click()
  } else await page.getByRole('button', { name: /^Chưa bán/ }).click()
  await expect(page.getByText('Chè bưởi').filter({ visible: true })).toBeVisible()
  await expectAccessible(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải bảng hàng (CSV)' }).click()
  const file = await download
  const today = businessDay()
  expect(file.suggestedFilename()).toBe(`hang-ban_${shiftDay(today, -6)}_${today}.csv`)
  const chunks: Buffer[] = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer)
  expect(Buffer.concat(chunks).toString()).toContain('"Khăn giấy hộp","Gia dụng",5,200000,0,0')

  await page.getByRole('button', { name: 'Ca', exact: true }).click()
  await expect(page.getByText('Chưa có ca nào đóng trong khoảng này.')).toBeVisible()
  await shop.api('PUT', `${shop.at}/shifts/${shift}/count`, { countedCash: 190_000 })
  await page.reload()
  await expect(page.getByText('Thiếu 10.000 ₫').filter({ visible: true })).toBeVisible()

  // Bấm một cột ngày thì sang đúng ngày đó.
  await page.getByRole('button', { name: 'Tổng quan' }).click()
  await page.getByRole('button', { name: /80\.000 ₫, 1 đơn/ }).click()
  await expect(page).toHaveURL(new RegExp(`today.*date=${shiftDay(today, -1)}`))
  await expect(page.getByText('80.000 ₫').first()).toBeVisible()
  await page.goBack()

  // Bấm cùng một ngày hai lần là xem đúng ngày đó.
  await page.getByRole('button', { name: /^Chọn khoảng ngày/ }).click()
  const day = page.getByRole('grid').locator(`[data-day="${today}"] button`)
  await day.click()
  await expect(page.getByText('Bấm ngày cuối')).toBeVisible()
  await day.click()
  await expect(page).toHaveURL(new RegExp(`from=${today}&to=${today}`))
  await expect(page.getByText('120.000 ₫').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Bán theo ngày' })).toHaveCount(0)
})

test('chủ quán đặt mức cần nhắc cả năm, tới 80% thì Trong ngày nhắc', async ({ page }) => {
  const shop = await openForSale('Quán Cả Năm')
  const tissue = (await shop.addItem('Khăn giấy hộp', 40_000)).id
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await sold(shop, tissue, 2)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/reports`)
  await page.getByRole('link', { name: /^Doanh thu cả năm/ }).click()
  await expect(page).toHaveURL(/reports\/year$/)
  await expect(page.getByText('Chưa đặt')).toBeVisible()
  await expect(page.getByText('80.000 ₫').first()).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Đặt mức cần nhắc' }).click()
  await page.getByLabel('Mức cả năm').fill('200000')
  await page.getByLabel('Đã bán trước khi dùng Omnistock').fill('80000')
  await page.getByRole('button', { name: 'Lưu mức' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('80%').first()).toBeVisible()
  await expect(page.getByText(/gồm 80\.000\s₫ bán trước/)).toBeVisible()
  await expectNoSidewaysScroll(page)

  await page.goto(`/shops/${shop.id}/today`)
  await page.getByRole('link', { name: 'Xem cả năm' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Doanh thu cả năm' })).toBeVisible()
})

test('quản lý không thấy doanh thu cả năm', async ({ page }) => {
  const shop = await openForSale('Quán Kín Năm')
  await hire(shop, 'MANAGER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/reports`)
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Doanh thu cả năm/ })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/reports/year`)
  await expect(page.getByText(/không có quyền|không được/i).first()).toBeVisible()
})

test('thu ngân không thấy mục Báo cáo, gọi thẳng địa chỉ thì bị từ chối', async ({ page }) => {
  const shop = await openForSale('Quán Kín Số')
  await hire(shop, 'CASHIER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/reports`)
  await expect(page.getByText(/không có quyền|không được/i).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Báo cáo' })).toHaveCount(0)
})
