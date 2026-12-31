import { randomUUID } from 'node:crypto'
import { choose, expect, openForSale, signIn, test } from '../e2e/support'
import { shot } from './shots'

test('lịch hẹn theo người làm', async ({ page }) => {
  const shop = await openForSale('Salon Cô Ba')
  const { categories } = await shop.api<{ categories: { id: string; version: number }[] }>(
    'GET',
    '/menu',
  )
  await shop.api('PUT', `/menu/categories/${categories[0]?.id}`, {
    name: 'Tóc',
    position: 1,
    active: true,
    version: categories[0]?.version,
  })
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'SERVICES' })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const sample = await shop.addItem('Dầu gội thảo dược', 90_000)
  const service = async (name: string, price: number) => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/items/${id}`, {
      ...sample.body,
      name,
      price,
      goods: { unit: 'lần', barcodes: [], service: true },
    })
    return id
  }
  const cut = await service('Cắt tóc nữ', 120_000)
  const wash = await service('Gội đầu dưỡng sinh', 150_000)
  const worker = async (name: string) => {
    const id = randomUUID()
    await shop.api('PUT', `${shop.at}/workers/${id}`, { name, active: true })
    return id
  }
  const [hoa, minh] = [await worker('Hoa'), await worker('Minh')]
  const write = (guestName: string, after: number, workerId: string, serviceIds: string[]) =>
    shop.api('PUT', `${shop.at}/appointments/${randomUUID()}`, {
      guestName,
      phone: '0901234567',
      startsAt: new Date(Date.now() + after * 60_000).toISOString(),
      minutes: 60,
      workerId,
      serviceIds,
    })
  await write('Chị Lan', 5, hoa, [cut, wash])
  await write('Cô Sáu', 70, hoa, [wash])
  await write('Anh Tuấn', 20, minh, [cut])

  await signIn(page, 'chu.quan', `/shops/${shop.id}/appointments`)
  const arrived = page.getByRole('button', { name: 'Khách tới Chị Lan' })
  await expect(arrived).toBeVisible()
  await shot(page, '25-1-lich-hen', [
    page.getByRole('button', { name: /^Chọn ngày/ }),
    page.getByRole('button', { name: 'Người làm', exact: true }),
    page.getByRole('button', { name: 'Ghi lịch', exact: true }),
    arrived,
    page.getByRole('button', { name: 'Việc khác của Chị Lan' }),
  ])
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Người làm', exact: true }).click()
  await sheet.getByRole('button', { name: 'Thêm người' }).click()
  await sheet.getByLabel('Tên người thứ 3').fill('Yến')
  await shot(page, '25-2-nguoi-lam', [
    sheet.getByLabel('Tên người thứ 3'),
    sheet.getByRole('switch', { name: 'Minh đang làm' }),
    sheet.getByRole('button', { name: 'Lưu' }),
  ])
  await sheet.getByRole('button', { name: 'Lưu' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Ngày sau' }).click()
  await page.getByRole('button', { name: 'Ghi lịch', exact: true }).click()
  await choose(sheet.getByLabel('Giờ', { exact: true }), '14:00')
  await choose(sheet.getByLabel('Người làm'), 'Yến')
  await choose(sheet.getByLabel('Thêm dịch vụ'), 'Cắt tóc nữ')
  await sheet.getByLabel('Tên khách').fill('Chị Mai')
  await shot(page, '25-3-ghi-lich', [
    sheet.getByLabel('Giờ', { exact: true }),
    sheet.getByLabel('Người làm'),
    sheet.getByLabel('Thêm dịch vụ'),
    sheet.getByLabel('Tên khách'),
    sheet.getByRole('button', { name: 'Ghi lịch' }),
  ])
  await sheet.getByRole('button', { name: 'Ghi lịch' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Ngày trước' }).click()
  await arrived.click()
  const pay = page.getByRole('link', { name: 'Tính tiền Chị Lan' })
  await expect(pay).toBeVisible()
  await shot(page, '25-4-khach-da-toi', [pay])
  await pay.click()
  const collect = page.getByRole('button', { name: /^Thu 270\.000/ })
  await expect(collect).toBeVisible()
  await expect(page.getByText('Đã ghi lịch cho Chị Mai')).toHaveCount(0, { timeout: 15_000 })
  await shot(page, '25-5-quay-co-san', [collect])
})
