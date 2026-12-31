import { randomUUID } from 'node:crypto'
import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  scan,
  signIn,
  test,
} from './support'

const SHIRT = '8930000000109'

/** Hai đơn đã xong, chỉ đơn đầu có áo. */
async function twoSales(name: string) {
  const shop = await openForSale(name)
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const sell = async (itemName: string, code: string) => {
    const [item, order] = [randomUUID(), randomUUID()]
    await shop.api('PUT', `/menu/items/${item}`, {
      categoryId: categories[0]?.id,
      name: itemName,
      price: 150_000,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods: { unit: 'cái', barcodes: [code] },
    })
    await cashier('PUT', `${shop.at}/counter-sales/${order}`, {
      lines: [{ itemId: item, optionIds: [], quantity: 2 }],
    })
    await cashier('PUT', `${shop.at}/orders/${order}/payments/${randomUUID()}`, {
      amount: 300_000,
      tendered: 300_000,
    })
    await cashier('PUT', `${shop.at}/counter-sales/${order}/handed-over`)
  }
  await sell('Áo thun (Đen, L)', SHIRT)
  await sell('Nón lá', '8930000000116')
  return shop
}

test('khách mất bill: từ Quầy quét áo ra đúng đơn, vào thẳng phiếu trả', async ({ page }) => {
  const shop = await twoSales('Quán Mất Bill')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/counter`)
  await page.getByRole('link', { name: 'Khách trả hàng' }).click()
  await expect(page.getByText('Khách mất bill?')).toBeVisible()
  await expectAccessible(page)
  await scan(page, SHIRT)
  await expect(page.getByLabel('Tên hàng, mã vạch')).toHaveValue(SHIRT)
  await expect(page.getByRole('link', { name: 'Quầy 1', exact: true })).toBeVisible()
  // Số lượng và tên nằm ở hai phần tử, nên so cả dòng.
  const found = page
    .getByRole('main')
    .locator('tr, li')
    .filter({ has: page.getByRole('link', { name: 'Quầy 1', exact: true }) })
  await expect(found).toContainText(/2×\s*Áo thun \(Đen, L\)/)
  await expect(page.getByRole('link', { name: 'Quầy 2', exact: true })).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await page.getByRole('link', { name: 'Đổi, trả Quầy 1' }).click()
  await expect(page.getByRole('heading', { name: 'Đổi, trả hàng' })).toBeVisible()
  await page.getByRole('button', { name: 'Quầy 1' }).last().click()
  await page.getByRole('button', { name: 'Đơn hàng', exact: true }).click()
  // Về đúng kết quả đang tìm, không phải tìm lại.
  await expect(page.getByLabel('Tên hàng, mã vạch')).toHaveValue(SHIRT)
  await expect(page.getByRole('link', { name: 'Quầy 1', exact: true })).toBeVisible()
})

test('gõ tên không dấu; không thấy thì mời tìm xa hơn; tải lại trang vẫn còn', async ({ page }) => {
  const shop = await twoSales('Quán Gõ Tên')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders`)
  await page.getByRole('button', { name: 'Tìm theo hàng' }).click()
  const box = page.getByLabel('Tên hàng, mã vạch')
  await box.pressSequentially('den ao', { delay: 90 })
  await expect(page.getByRole('link', { name: 'Quầy 1', exact: true })).toBeVisible()
  await page.reload()
  await expect(box).toHaveValue('den ao')
  await expect(page.getByRole('link', { name: 'Quầy 1', exact: true })).toBeVisible()
  await box.fill('giày')
  await expect(page.getByText('Không có đơn nào bán mặt hàng này trong 30 ngày qua.')).toBeVisible()
  await page.getByRole('button', { name: 'Tìm trong 90 ngày' }).click()
  await expect(page.getByText('Không có đơn nào bán mặt hàng này trong 90 ngày qua.')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Đang bán' }).click()
  await expect(page.getByText('Không có đơn nào đang bán.')).toBeVisible()
})
