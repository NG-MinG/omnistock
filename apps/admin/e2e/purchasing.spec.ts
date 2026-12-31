import { randomUUID } from 'node:crypto'
import { receivedBack } from '../../../infra/local/sql'
import {
  act,
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

const SOAP_RECIPE = (beef: string) => ({
  target: 'ITEM',
  version: 0,
  otherCost: 3_000,
  lines: [{ stockItemId: beef, quantity: 100 }],
})

/** Cửa hàng có mặt hàng định lượng 100 g bò, thu.ngan làm thủ kho hoặc thu ngân. */
async function openStocked(name: string) {
  const shop = await openForSale(name)
  const beef = randomUUID()
  await shop.api('PUT', `/stock-items/${beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 0,
    active: true,
  })
  const { items } = await shop.api<{ items: { id: string }[] }>('GET', '/menu')
  const soap = items[0]?.id ?? ''
  await shop.api('PUT', `/recipes/${soap}`, SOAP_RECIPE(beef))
  return { ...shop, beef, soap }
}

test('đặt hàng, thủ kho nhận thiếu, chủ quán ghi giá, trả tiền, xem lãi gộp', async ({
  page,
  browser,
}) => {
  const shop = await openStocked('Quán Nhập Hàng')
  await hire(shop, 'WAREHOUSE')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/purchasing`)
  await page.getByRole('button', { name: 'Thêm nhà cung cấp' }).click()
  await page.getByLabel('Tên').fill('Lò bò cô Hoa')
  await page.getByRole('button', { name: 'Lưu nhà cung cấp' }).click()
  await expect(page.getByRole('button', { name: 'Lò bò cô Hoa' })).toBeVisible()

  await page.getByRole('button', { name: 'Đơn đặt', exact: true }).click()
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).first().click()
  await page.getByRole('button', { name: 'Ghi đơn đặt' }).click()
  await expect(page.getByText('Chọn nhà cung cấp', { exact: true }).last()).toBeVisible()
  await choose(page.getByLabel('Nhà cung cấp'), 'Lò bò cô Hoa')
  await page.getByLabel('Số lượng Thịt bò').fill('10')
  await page.getByLabel('Giá hẹn Thịt bò').fill('2500000')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Ghi đơn đặt' }).click()
  await expect(page.getByText('Chờ nhận').filter({ visible: true }).first()).toBeVisible()

  const keeper = await (await browser.newContext()).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}/stock`)
  await keeper.getByRole('button', { name: 'Nhập', exact: true }).click()
  await choose(keeper.getByLabel('Lấy từ'), /^Lò bò cô Hoa\s*Đặt /)
  await expect(keeper.getByText('đặt 10 kg')).toBeVisible()
  await expect(keeper.getByText('₫')).toHaveCount(0)
  await keeper.getByLabel('Số lượng Thịt bò').fill('8')
  await keeper.getByRole('button', { name: 'Nhập kho' }).click()
  await expect(keeper.getByText('Nhập kho: đã ghi sổ')).toBeVisible()
  await keeper.goto(`/shops/${shop.id}/purchasing`)
  await expect(keeper.getByText(/không có quyền|không được/i).first()).toBeVisible()
  await keeper.context().close()

  await page.goto(`/shops/${shop.id}/purchasing?view=receipts`)
  await page.getByRole('button', { name: 'Lò bò cô Hoa' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('8 kg / đặt 10 kg')).toBeVisible()
  await expect(sheet.getByLabel('Thành tiền Thịt bò')).toHaveValue('2.000.000')
  await expectAccessible(page)
  await sheet.getByRole('button', { name: /^Ghi nợ 2\.000\.000/ }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('button', { name: 'Công nợ' }).click()
  await page.getByRole('button', { name: 'Lò bò cô Hoa' }).click()
  await expect(sheet.getByText('Nợ 2.000.000 ₫').first()).toBeVisible()
  await expectAccessible(page)
  await sheet.getByRole('button', { name: 'Ghi đã trả' }).click()
  await page.getByRole('radio', { name: 'Chuyển khoản' }).check()
  await page.getByLabel('Số tiền').fill('1500000')
  await page.getByRole('button', { name: /^Ghi đã trả 1\.500\.000/ }).click()
  await expect(sheet.getByText('Nợ 500.000 ₫').first()).toBeVisible()
  await expect(sheet.getByText('Đã trả chuyển khoản')).toBeVisible()
  await page.keyboard.press('Escape')
  await expectNoSidewaysScroll(page)

  const shift = randomUUID()
  const takeaway = randomUUID()
  await shop.api('PUT', `${shop.at}/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 })
  await shop.api('PUT', `${shop.at}/takeaways/${takeaway}`, {
    lines: [{ itemId: shop.soap, quantity: 10, optionIds: [] }],
  })
  await shop.api('PUT', `${shop.at}/orders/${takeaway}/payments/${randomUUID()}`, {
    amount: 500_000,
    tendered: 500_000,
  })
  await shop.api('PUT', `${shop.at}/takeaways/${takeaway}/handed-over`)
  // 100 g × 250 đ + 3.000 đ = 28.000 mỗi tô, bán 50.000.
  await page.goto(`/shops/${shop.id}/reports?view=margin`)
  await expect(page.getByText('220.000 ₫').filter({ visible: true }).first()).toBeVisible()
  await expect(page.getByText('28.000 ₫').filter({ visible: true }).first()).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
})

test('chi từ két trả nhà cung cấp: duyệt xong mới giảm nợ', async ({ page, browser }) => {
  const shop = await openStocked('Quán Trả Nợ')
  const cashier = await hire(shop, 'CASHIER')
  const supplier = randomUUID()
  await shop.api('PUT', `/suppliers/${supplier}`, { name: 'Rau cô Tư', active: true })
  await shop.api('PUT', `${shop.at}/suppliers/${supplier}/adjustments/${randomUUID()}`, {
    amount: 300_000,
    note: 'Nợ cũ',
  })
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const till = await (await browser.newContext()).newPage()
  await signIn(till, 'thu.ngan', `/shops/${shop.id}/shifts`)
  await act(till, 'Chi khác')
  await till.getByLabel('Số tiền').fill('200000')
  await choose(till.getByLabel('Trả cho'), 'Rau cô Tư')
  await expect(till.getByLabel('Lý do')).toHaveValue('Trả tiền hàng')
  await expectAccessible(till)
  await till.getByRole('button', { name: /^Ghi chi khác 200\.000/ }).click()
  await expect(till.getByRole('dialog')).toHaveCount(0)
  await till.context().close()

  await signIn(page, 'chu.quan', `/shops/${shop.id}/purchasing`)
  await expect(page.getByText('300.000 ₫').filter({ visible: true }).first()).toBeVisible()
  await page.goto(`/shops/${shop.id}/approvals`)
  await expect(page.getByText('Rau cô Tư')).toBeVisible()
  await page.getByRole('button', { name: /^Duyệt 200\.000/ }).click()
  await expect(page.getByText('Không có việc nào đang chờ')).toBeVisible()
  await page.goto(`/shops/${shop.id}/purchasing`)
  await page.getByRole('button', { name: 'Rau cô Tư' }).click()
  await expect(page.getByRole('dialog').getByText('Nợ 100.000 ₫').first()).toBeVisible()
  await expect(page.getByRole('dialog').getByText('Đã trả từ két')).toBeVisible()
})

test('đặt số ngày được nợ, được nhắc khoản quá hạn, trả xong thì hết nhắc', async ({ page }) => {
  const shop = await openStocked('Quán Hạn Trả')
  const butcher = randomUUID()
  await shop.api('PUT', `/suppliers/${butcher}`, { name: 'Lò bò cô Hoa', active: true })
  const delivered = async (daysAgo: number, amount: number) => {
    const id = randomUUID()
    await shop.api('PUT', `${shop.at}/stock-documents/${id}`, {
      kind: 'RECEIPT',
      supplierId: butcher,
      lines: [{ stockItemId: shop.beef, quantity: 1_000 }],
    })
    receivedBack(id, daysAgo)
    await shop.api('PUT', `${shop.at}/stock-documents/${id}/bills/${randomUUID()}`, {
      supplierId: butcher,
      lines: [{ stockItemId: shop.beef, amount }],
    })
  }
  await delivered(10, 1_000_000)
  await delivered(0, 500_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/purchasing`)
  await expectFilter(page, 'Tới hạn trả', 0)
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Lò bò cô Hoa' }).click()
  await sheet.getByRole('button', { name: /^Việc khác/ }).click()
  await page.getByRole('menuitem', { name: 'Sửa nhà cung cấp' }).click()
  await page.getByLabel('Được nợ').fill('7')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu nhà cung cấp' }).click()
  await expect(sheet.getByText(/^Quá hạn 1\.000\.000/)).toBeVisible()
  await expect(sheet.getByText('Được nợ 7 ngày')).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(rowOf(page, 'Lò bò cô Hoa')).toContainText('Quá hạn 1.000.000')
  await expectFilter(page, 'Tới hạn trả', 1)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await page.goto(`/shops/${shop.id}/today`)
  await page.getByRole('link', { name: /nơi tới hạn trả/ }).click()
  await page.getByRole('button', { name: 'Lò bò cô Hoa' }).click()
  await sheet.getByRole('button', { name: 'Ghi đã trả' }).click()
  await page.getByRole('radio', { name: 'Chuyển khoản' }).check()
  await page.getByLabel('Số tiền').fill('1000000')
  await page.getByRole('button', { name: /^Ghi đã trả 1\.000\.000/ }).click()
  await expect(sheet.getByText(/^Hạn \d/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expectFilter(page, 'Tới hạn trả', 0)
})
