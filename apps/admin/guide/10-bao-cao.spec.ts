import { closedBack } from '../../../infra/local/sql'
import { expect, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

/** Số đơn mỗi ngày, từ 13 ngày trước tới hôm nay. */
const DAYS = [2, 1, 2, 3, 2, 4, 3, 2, 1, 3, 2, 3, 5, 2]

test('báo cáo bán hàng', async ({ page }) => {
  test.setTimeout(180_000)
  const shop = await sampleShop()
  const { categories } = await shop.api<{
    categories: { items: { id: string; name: string; optionGroupIds: string[] }[] }[]
  }>('GET', `${shop.at}/menu`)
  const items = categories.flatMap((c) => c.items).filter((i) => i.name !== 'Bộ ly thủy tinh')
  const shift = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 })
  let total = 0
  for (const [i, orders] of DAYS.entries()) {
    for (let n = 0; n < orders; n++) {
      const id = crypto.randomUUID()
      const { due } = await shop.api<{ due: number }>('PUT', `${shop.at}/takeaways/${id}`, {
        lines: items
          .filter((_, k) => (i + n + k) % 2 === 0)
          .map((item, k) => ({ itemId: item.id, quantity: 2 + ((i + n * k) % 3), optionIds: [] })),
      })
      await shop.api('PUT', `${shop.at}/orders/${id}/payments/${crypto.randomUUID()}`, {
        amount: due,
        tendered: due,
      })
      await shop.api('PUT', `${shop.at}/takeaways/${id}/handed-over`)
      total += due
      const back = DAYS.length - 1 - i
      // Trải ra các giờ trong ngày cho giống thật.
      const hour = [7, 11, 12, 12, 18][n % 5]
      if (back > 0)
        closedBack(
          id,
          back,
          `(business_date - ${back} + time '${hour}:15') at time zone 'Asia/Ho_Chi_Minh'`,
        )
    }
  }
  await shop.api('PUT', `${shop.at}/shifts/${shift}/count`, {
    countedCash: total - 20_000,
    note: 'Thối nhầm',
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/reports`)
  const range = page.getByRole('button', { name: /^Chọn khoảng ngày/ })
  await expect(page.getByRole('heading', { name: 'Hàng bán chạy' })).toBeVisible()
  await shot(page, '10-1-tong-quan', [
    range,
    page.getByText('Bán được').locator('..'),
    page.getByRole('region', { name: 'Bán theo ngày' }),
    page.getByRole('region', { name: 'Hàng bán chạy' }),
  ])
  await range.click()
  await expect(page.getByRole('grid')).toBeVisible()
  await shot(page, '10-2-chon-ngay', [
    page.getByRole('button', { name: 'Tháng này' }),
    page.getByRole('grid'),
  ])
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Hàng', exact: true }).click()
  const never = page.getByRole('button', { name: /^Chưa bán/ })
  await expect(never).toBeVisible()
  await shot(page, '10-3-mon', [
    never,
    page.getByRole('combobox', { name: 'Nhóm hàng' }),
    page.getByRole('button', { name: 'Tải bảng hàng (CSV)' }),
    page.getByRole('button', { name: 'Phần', exact: true }),
  ])
  await page.getByRole('button', { name: 'Nhân viên', exact: true }).click()
  await page.getByRole('button', { name: 'Ca', exact: true }).click()
  const off = page.getByRole('button', { name: /^Lệch/ })
  await expect(off).toBeVisible()
  await shot(page, '10-4-ca', [off, page.getByText('Thiếu 20.000 ₫')])

  // Mức tròn để thanh đo đứng quanh 85%, con số không mang nghĩa pháp lý.
  await shop.api('PUT', `/revenue-years/${new Date().getFullYear()}`, {
    mark: total * 2,
    soldBefore: Math.round((total * 0.7) / 1000) * 1000,
  })
  await page.getByRole('button', { name: 'Tổng quan' }).click()
  await page.getByRole('link', { name: /^Doanh thu cả năm/ }).click()
  await expect(page.getByRole('region', { name: 'Bán theo tháng' })).toBeVisible()
  await shot(page, '10-5-ca-nam', [
    page.getByText('Đã bán trong năm').locator('..'),
    page.getByRole('progressbar').locator('..'),
    page.getByRole('button', { name: 'Sửa mức' }),
    page.getByRole('region', { name: 'Bán theo tháng' }),
  ])
})
