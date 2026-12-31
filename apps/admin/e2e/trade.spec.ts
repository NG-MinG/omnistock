import { expect, test } from '@playwright/test'
import {
  act,
  expectAccessible,
  expectNoSidewaysScroll,
  inMenu,
  openShop,
  rowOf,
  signIn,
} from './support'

test('chủ đổi sang bán lẻ rồi đổi lại: câu chữ và mục đổi theo, dữ liệu còn nguyên', async ({
  page,
}) => {
  const shop = await openShop('Tiệm Đổi Ngành')
  await shop.addItem('Áo thun cổ tròn', 150000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  const stores = `/shops/${shop.id}/stores`
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Cửa hàng')
  await expect(await inMenu(page, 'Bán hàng', 'Bàn')).toBeVisible()
  await page.goto(stores)

  await act(page, 'Đổi ngành hàng')
  await page.getByRole('radio', { name: 'Thời trang, giày dép' }).check()
  await page.getByRole('button', { name: 'Lưu ngành hàng' }).click()
  await expect(title).toHaveText('Chi nhánh')
  await expect(await inMenu(page, 'Bán hàng', 'Quầy')).toBeVisible()
  await expect(await inMenu(page, 'Bán hàng', 'Bàn')).toHaveCount(0)
  await expect(await inMenu(page, 'Bán hàng', 'Bếp')).toHaveCount(0)
  await page.goto(stores)
  await expectAccessible(page)

  // Mở lại trang thì ngành vẫn giữ, vì nằm ở máy chủ.
  await page.goto(`/shops/${shop.id}/menu`)
  await expect(title).toHaveText('Hàng hóa')
  await expect(page.getByText('Áo thun cổ tròn')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thêm hàng' })).toBeVisible()

  await page.goto(`/shops/${shop.id}/stores`)
  await act(page, 'Đổi ngành hàng')
  await page.getByRole('radio', { name: 'Quán ăn, nhà hàng' }).check()
  await page.getByRole('button', { name: 'Lưu ngành hàng' }).click()
  await expect(title).toHaveText('Cửa hàng')
  await expect(await inMenu(page, 'Bán hàng', 'Bàn')).toBeVisible()
  await page.goto(`/shops/${shop.id}/menu`)
  await expect(title).toHaveText('Thực đơn')
  await expect(page.getByText('Áo thun cổ tròn')).toBeVisible()
})

test('chọn tiệm dịch vụ: bỏ sẵn kênh bán, đơn web; nút chính thêm dịch vụ', async ({ page }) => {
  const shop = await openShop('Tiệm Tóc Mây')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await act(page, 'Đổi ngành hàng')
  await page.getByRole('radio', { name: 'Salon, spa, sửa chữa' }).check()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu ngành hàng' }).click()
  await expect(page.getByText('Ngành: Salon, spa, sửa chữa')).toBeVisible()

  // Tắt sẵn chỉ là mức mặc định: chủ thấy và bật lại được ở Thiết lập.
  await page.goto(`/shops/${shop.id}/settings`)
  await expect(page.getByRole('switch', { name: 'Kênh bán' })).not.toBeChecked()
  await expect(page.getByRole('switch', { name: 'Đơn web' })).not.toBeChecked()
  await expect(page.getByRole('switch', { name: 'Khách hàng' })).toBeChecked()

  await page.goto(`/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Thêm dịch vụ' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByLabel('Đơn vị')).toHaveValue('lần')
  await form.getByLabel(/^Tên dịch vụ/).fill('Cắt tóc nam')
  await form.getByLabel(/^Giá bán/).fill('80000')
  await form.getByRole('button', { name: 'Lưu dịch vụ' }).click()
  await expect(form).toHaveCount(0)
  await expect(rowOf(page, 'Cắt tóc nam')).toContainText('80.000')
  await page.goto(`/shops/${shop.id}/stock`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Cắt tóc nam')).toHaveCount(0)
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
