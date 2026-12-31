import { randomUUID } from 'node:crypto'
import { closedBack } from '../../../infra/local/sql'
import { businessDay, formatDay, shiftDay } from '../src/lib/format'
import {
  act,
  checkout,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  signIn,
  test,
} from './support'

test('đặt mức hoa hồng, chọn người ở quầy, báo cáo tính đúng, đổi người thì số đổi theo', async ({
  page,
}) => {
  const shop = await openForSale('Salon Hoa Hồng')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'SERVICES' })
  const sample = await shop.addItem('Dầu gội', 90_000)
  const goods = { unit: 'chai', barcodes: [] }
  await shop.api('PUT', `/menu/items/${sample.id}`, { ...sample.body, goods, version: 0 })
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    ...sample.body,
    name: 'Cắt tóc',
    price: 80_000,
    goods: { unit: 'lần', barcodes: [], service: true },
  })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/appointments`)
  const box = page.getByRole('dialog')
  await act(page, 'Người làm')
  for (const [i, name, percent] of [
    [1, 'Hoa', '30'],
    [2, 'Minh', '40'],
  ] as const) {
    const field = box.getByLabel(`Tên người thứ ${i}`)
    if (!(await field.isVisible())) await box.getByRole('button', { name: 'Thêm người' }).click()
    await field.fill(name)
    await box.getByLabel(`Hoa hồng của ${name}`).fill(percent)
  }
  await expectAccessible(page)
  await box.getByRole('button', { name: 'Lưu' }).click()
  await expect(box).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  await page
    .getByRole('button', { name: /^Cắt tóc/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /^Dầu gội/ })
    .first()
    .click()
  await checkout(page)
  await expect(page.getByLabel('Người làm Dầu gội')).toHaveCount(0)
  await choose(page.getByLabel('Người làm Cắt tóc'), 'Hoa')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: /^Thu 170\.000/ }).click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()

  const report = `/shops/${shop.id}/reports?view=staff`
  await page.goto(report)
  const hoa = page.getByRole('button', { name: /^Hoa/ })
  await expect(hoa).toContainText('24.000')
  await hoa.click()
  await expect(box.getByText('30% của')).toBeVisible()
  await expectAccessible(page)
  await box.getByRole('link', { name: /^Quầy/ }).click()

  await page.getByRole('button', { name: 'Đổi người: Cắt tóc' }).click()
  await choose(box.getByLabel('Người làm'), 'Minh')
  await box.getByRole('button', { name: 'Lưu người làm' }).click()
  await expect(box).toHaveCount(0)
  await expect(page.getByText('Minh', { exact: true })).toBeVisible()
  await expectNoSidewaysScroll(page)
  await page.goto(report)
  await expect(page.getByRole('button', { name: /^Minh/ })).toContainText('32.000')
  await expect(page.getByRole('button', { name: /^Hoa/ })).toHaveCount(0)
})

test('mức riêng, ngày nghỉ, rồi chốt hoa hồng và hủy lần chốt nhầm', async ({ page }) => {
  const shop = await openForSale('Salon Chốt Kỳ')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'SERVICES' })
  const sample = await shop.addItem('Dầu gội', 90_000)
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    ...sample.body,
    name: 'Cắt tóc',
    price: 80_000,
    goods: { unit: 'lần', barcodes: [], service: true },
  })
  await shop.api('PUT', `/menu/items/${sample.id}`, {
    ...sample.body,
    goods: { unit: 'chai', barcodes: [] },
    version: 0,
  })
  await shop.api('PUT', `${shop.at}/workers/${randomUUID()}`, {
    name: 'Hoa',
    active: true,
    commissionPercent: 30,
  })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const tomorrow = shiftDay(businessDay(), 1)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/appointments`)
  const box = page.getByRole('dialog')
  await act(page, 'Người làm')
  await box.getByRole('button', { name: 'Ngày nghỉ, mức riêng của Hoa' }).click()
  await choose(box.getByLabel('Hoa hồng riêng cho'), 'Cắt tóc')
  await box.getByLabel('Hoa hồng Cắt tóc').fill('50')
  await box.getByRole('button', { name: /^Thêm ngày nghỉ/ }).click()
  const calendar = page.getByRole('dialog', { name: 'Thêm ngày nghỉ' })
  if (tomorrow.endsWith('-01')) await calendar.getByRole('button', { name: /tháng tiếp theo/i }).click()
  await calendar.locator(`[data-day="${tomorrow}"] button`).click()
  await expect(
    box.getByRole('button', { name: `Bỏ ngày nghỉ ${formatDay(tomorrow)}` }),
  ).toBeVisible()
  await expect(box.getByRole('button', { name: /^1 ngày nghỉ lẻ, 1 mức riêng/ })).toBeVisible()
  await expectAccessible(page)
  await box.getByRole('button', { name: 'Lưu' }).click()
  await expect(box).toHaveCount(0)

  await page.getByRole('button', { name: 'Ngày sau' }).click()
  await page.getByRole('button', { name: 'Ghi lịch', exact: true }).click()
  await box.getByLabel('Tên khách').fill('Chị Lan')
  await choose(box.getByLabel('Giờ', { exact: true }), '14:00')
  await choose(box.getByLabel('Người làm'), 'Hoa')
  await expect(box.getByText('Hoa nghỉ ngày này')).toBeVisible()
  await box.getByRole('button', { name: 'Ghi lịch' }).click()
  await expect(box.getByLabel('Tên khách')).toBeVisible()
  await choose(box.getByLabel('Người làm'), 'Chọn sau')
  await box.getByRole('button', { name: 'Ghi lịch' }).click()
  await expect(box).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  await page
    .getByRole('button', { name: /^Cắt tóc/ })
    .first()
    .click()
  await checkout(page)
  await choose(page.getByLabel('Người làm Cắt tóc'), 'Hoa')
  await page.getByRole('button', { name: /^Thu 80\.000/ }).click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()

  await page.goto(`/shops/${shop.id}/reports?view=staff`)
  const hoa = page.getByRole('button', { name: /^Hoa/ })
  await expect(hoa).toContainText('40.000')
  await hoa.click()
  const order = box.getByRole('link', { name: /^Quầy/ })
  const href = await order.getAttribute('href')
  await order.click()
  // Hôm nay chưa chốt được, nên đưa đơn về hôm qua.
  closedBack(href?.split('/').at(-1)?.split('?')[0] ?? '', 1, "now() - interval '1 day'")
  await page.goto(`/shops/${shop.id}/reports?view=staff`)
  const openPay = async () => {
    await hoa.click()
    await box.getByRole('button', { name: 'Chốt hoa hồng' }).click()
  }
  await openPay()
  await expectAccessible(page)
  await box.getByRole('button', { name: /^Đã trả 40\.000/ }).dblclick()
  await expect(box).toHaveCount(0)
  await openPay()
  await expect(box.getByText(/^Đã chốt hết ngày/)).toBeVisible()
  await expect(box.getByRole('listitem')).toHaveCount(1)
  await expectNoSidewaysScroll(page)
  await box.getByRole('button', { name: /^Việc khác của kỳ/ }).click()
  await page.getByRole('menuitem', { name: 'Hủy lần chốt này' }).click()
  await box.getByRole('button', { name: 'Hủy lần chốt', exact: true }).click()
  await expect(box.getByText('Đã hủy')).toBeVisible()
  await expect(box.getByRole('button', { name: /^Đã trả 40\.000/ })).toBeVisible()
})

test('thu ngân thấy ngày nghỉ nhưng không thấy mức và số đã trả', async () => {
  const shop = await openForSale('Salon Kín Mức')
  const worker = `${shop.at}/workers/${randomUUID()}`
  await shop.api('PUT', worker, {
    name: 'Hoa',
    active: true,
    commissionPercent: 30,
    weeklyOff: [1],
  })
  const cashier = await hire(shop, 'CASHIER')
  const [hoa] = (await cashier('GET', `${shop.at}/workers`)) as Record<string, unknown>[]
  expect(hoa).toMatchObject({ name: 'Hoa', weeklyOff: [1] })
  expect(hoa?.commissionPercent ?? null).toBeNull()
  expect(hoa?.rates ?? null).toBeNull()
})
