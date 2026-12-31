import { randomUUID } from 'node:crypto'
import { expect, expectAccessible, openForSale, signIn, test } from './support'

test('chia khu: bar thấy món của bar và món chưa chia, tải lại vẫn đúng khu', async ({ page }) => {
  const shop = await openForSale('Quán Có Bar')
  const add = async (category: string, dish: string, station?: string) => {
    const [group, item] = [randomUUID(), randomUUID()]
    await shop.api('PUT', `/menu/categories/${group}`, {
      name: category,
      position: 1,
      active: true,
      station,
    })
    await shop.api('PUT', `/menu/items/${item}`, {
      categoryId: group,
      name: dish,
      price: 30_000,
      position: 0,
      active: true,
      optionGroupIds: [],
    })
    return item
  }
  const rice = await add('Món nóng', 'Cơm rang', 'Bếp')
  const fruit = await add('Tráng miệng', 'Trái cây')

  // Nhóm "Trà" chưa có nơi làm: đặt ngay trên phiếu, có gợi ý tên đã dùng.
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Sửa nhóm Trà' }).filter({ visible: true }).click()
  await page.getByLabel('Nơi làm').click()
  await expect(page.getByRole('option', { name: 'Bếp' })).toBeVisible()
  await page.getByLabel('Nơi làm').fill('Bar')
  await page.getByRole('button', { name: 'Lưu nhóm' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Bar', { exact: true }).filter({ visible: true })).toBeVisible()

  const { orderId } = await shop.seat(2)
  await shop.api('PUT', `${shop.at}/orders/${orderId}/rounds/${randomUUID()}`, {
    lines: [rice, fruit].map((itemId) => ({ itemId, optionIds: [], quantity: 1 })),
  })
  await page.goto(`/shops/${shop.id}/kitchen`)
  const areas = page.getByRole('group', { name: 'Khu' })
  await expect(areas.getByRole('button', { name: 'Tất cả 4' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await areas.getByRole('button', { name: 'Bar 3' }).click()
  await expect(page.getByText('2× Phở bò')).toBeVisible()
  await expect(page.getByText('1× Trái cây')).toBeVisible()
  await expect(page.getByText('1× Cơm rang')).toHaveCount(0)
  await expect(areas.getByRole('button', { name: 'Bếp 2' })).toBeVisible()
  await expectAccessible(page)

  await page.reload()
  await expect(areas.getByRole('button', { name: 'Bar 3' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('1× Cơm rang')).toHaveCount(0)
  await areas.getByRole('button', { name: /Tất cả/ }).click()
  await expect(page.getByText('1× Cơm rang')).toBeVisible()
})
