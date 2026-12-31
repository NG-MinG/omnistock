import { randomUUID } from 'node:crypto'
import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  signIn,
  test,
} from './support'

test('chuyển kho: chủ gửi, thủ kho nơi nhận đếm mù, phần lệch hiện ra', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Hai Nơi')
  const beef = randomUUID()
  await shop.api('PUT', `/stock-items/${beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 0,
    active: true,
  })
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: beef, quantity: 5_000 }],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock?store=${shop.store}`)
  await expect(page.getByText('5 kg').filter({ visible: true }).first()).toBeVisible()
  // Một cửa hàng thì không có gì về chuyển kho.
  await expect(page.getByRole('button', { name: /^Chuyển/ })).toHaveCount(0)

  const second = randomUUID()
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  await hire({ ...shop, store: second }, 'WAREHOUSE')
  await page.reload()
  await act(page, 'Chuyển kho')
  await page.getByRole('button', { name: 'Chuyển đi', exact: true }).click()
  await expect(page.getByText('Nhập số lượng ít nhất một nguyên liệu')).toBeVisible()
  await page.getByLabel('Số lượng Thịt bò').fill('2')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Chuyển đi', exact: true }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('3 kg').filter({ visible: true }).first()).toBeVisible()

  const keeper = await (await browser.newContext()).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}/stock`)
  await keeper.getByRole('button', { name: 'Chuyển 1 việc chờ' }).click()
  await keeper.getByRole('button', { name: 'Từ Chi nhánh 1' }).click()
  await expect(keeper.getByText('Đếm số thực nhận')).toBeVisible()
  await expect(keeper.getByText(/2 kg|2\.000/)).toHaveCount(0)
  await keeper.getByRole('button', { name: 'Nhận vào kho' }).click()
  await expect(keeper.getByText('Chưa ghi: Thịt bò')).toBeVisible()
  await keeper.getByLabel('Số lượng Thịt bò').fill('1,9')
  await expectAccessible(keeper)
  await expectNoSidewaysScroll(keeper)
  await keeper.getByRole('button', { name: 'Nhận vào kho' }).dblclick()
  await expect(keeper.getByText('Đã nhận hàng vào kho')).toBeVisible()
  await expect(keeper.getByText('Lệch 1 thứ')).toBeVisible()
  await keeper.context().close()

  await page.goto(`/shops/${shop.id}/stock?store=${shop.store}&view=transfers`)
  await page.getByRole('button', { name: 'Đến Chi nhánh 2' }).click()
  await expect(page.getByText('gửi 2 kg, lệch −100 g')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Hủy, đưa hàng/ })).toHaveCount(0)
})

test('hủy phiếu chuyển chưa nhận thì hàng về lại kho', async ({ page }) => {
  const shop = await openForSale('Quán Chuyển Nhầm')
  const [beer, second, transfer] = [randomUUID(), randomUUID(), randomUUID()]
  await shop.api('PUT', `/stock-items/${beer}`, {
    name: 'Bia',
    unit: 'lon',
    lowAt: 0,
    active: true,
  })
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: beer, quantity: 50 }],
  })
  await shop.api('PUT', `${shop.at}/stock-transfers/${transfer}`, {
    toStoreId: second,
    lines: [{ stockItemId: beer, quantity: 20 }],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock?store=${shop.store}&view=transfers`)
  await page.getByRole('button', { name: 'Đến Chi nhánh 2' }).click()
  await page.getByRole('button', { name: 'Hủy, đưa hàng về kho' }).click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Hủy phiếu chuyển' }).click()
  await expect(page.getByText('Đã hủy').first()).toBeVisible()
  await page.goto(`/shops/${shop.id}/stock?store=${shop.store}`)
  await expect(page.getByText('50 lon').filter({ visible: true }).first()).toBeVisible()
})
