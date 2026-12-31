import { expect, test } from '@playwright/test'
import { act, expectAccessible, expectNoSidewaysScroll, openShop, rowOf, signIn } from './support'

test('chủ đổi ngành hàng: ngành nằm ở máy chủ, hàng hóa còn nguyên', async ({ page }) => {
  const shop = await openShop('Tiệm Đổi Ngành')
  await shop.addItem('Áo thun cổ tròn', 150000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await act(page, 'Đổi ngành hàng')
  await expect(page.getByRole('radio', { name: /[Qq]uán ăn|[Ss]alon/ })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Thời trang, giày dép' }).check()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu ngành hàng' }).click()
  await expect(page.getByText('Ngành: Thời trang, giày dép')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Ngành: Thời trang, giày dép')).toBeVisible()
  await page.goto(`/shops/${shop.id}/menu`)
  await expect(page.getByText('Áo thun cổ tròn')).toBeVisible()
})

test('thêm dịch vụ: bán chung với hàng nhưng không vào kho', async ({ page }) => {
  const shop = await openShop('Tiệm Giao Lắp')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await act(page, 'Thêm dịch vụ')
  const form = page.getByRole('dialog')
  await form.getByLabel(/^Tên dịch vụ/).fill('Lắp đặt tại nhà')
  await form.getByLabel(/^Giá bán/).fill('80000')
  await form.getByRole('button', { name: 'Lưu dịch vụ' }).click()
  await expect(form).toHaveCount(0)
  await expect(rowOf(page, 'Lắp đặt tại nhà')).toContainText('80.000')
  await page.goto(`/shops/${shop.id}/stock`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Lắp đặt tại nhà')).toHaveCount(0)
})

test('đường dẫn đầu trang: thấy đang ở đâu, bấm chặng trước để quay lên', async ({ page }, {
  project,
}) => {
  const shop = await openShop('Tiệm Đường Dẫn')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/takeaway`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const trail = page.getByRole('navigation', { name: 'Đường dẫn' })
  if (project.name === 'dien-thoai') {
    // Màn hẹp: nút quay lại lo việc này, đường dẫn nhường chỗ cho nội dung.
    await expect(trail).toBeHidden()
    return
  }
  await expect(trail.getByRole('listitem')).toHaveText(['Đơn hàng', /mang đi/i])
  await trail.getByRole('link', { name: 'Đơn hàng' }).click()
  await expect(page).toHaveURL(/\/orders/)
  // Đứng ngay ở một mục thì tab của khu đã nói đang ở đâu.
  await expect(page.getByRole('navigation', { name: 'Khu Bán hàng' })).toContainText('Đơn hàng')
  await expect(trail).toHaveCount(0)
})
