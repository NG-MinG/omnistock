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

const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  })
const typed = (day: string) => day.split('-').reverse().join('')

test('hạn dùng: bật theo dõi, nhập có hạn, xuất hủy hàng quá hạn', async ({ page }) => {
  const shop = await openForSale('Quán Có Hạn')
  const milk = randomUUID()
  await shop.api('PUT', `/stock-items/${milk}`, {
    name: 'Sữa tươi',
    unit: 'hộp',
    lowAt: 0,
    active: true,
  })
  const kho = `/shops/${shop.id}/stock?store=${shop.store}`
  await signIn(page, 'chu.quan', kho)
  await expect(page.getByRole('button', { name: 'Sữa tươi' })).toBeVisible()
  // Chưa hàng nào theo dõi thì không có gì về hạn dùng.
  await expect(page.getByRole('button', { name: /^Hạn/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Sữa tươi' }).click()
  await page.getByRole('button', { name: 'Sửa nguyên liệu' }).click()
  await page.getByRole('switch', { name: 'Theo dõi hạn dùng' }).click()
  await page.getByRole('button', { name: 'Lưu nguyên liệu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Nhập', exact: true }).click()
  await page.getByLabel('Số lượng Sữa tươi').fill('30')
  const day = page.getByLabel('Hạn dùng Sữa tươi')
  await day.pressSequentially('31022027')
  await expect(day).toHaveValue('31/02/2027')
  await expect(page.getByText('Ngày này không có')).toBeVisible()
  await page.getByRole('button', { name: 'Nhập kho', exact: true }).click()
  await expect(page.getByText('Xem lại hạn dùng: Sữa tươi')).toBeVisible()
  await day.fill('')
  await day.pressSequentially(typed(inDays(5)))
  await expect(page.getByText('Còn 5 ngày')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Nhập kho', exact: true }).dblclick()
  await expect(page.getByText('Nhập kho: đã ghi sổ')).toBeVisible()

  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: milk, quantity: 4, expiresOn: inDays(-2) }],
  })
  await page.goto(`${kho}&view=expiry`)
  await expect(page.getByRole('button', { name: 'Hạn 2 việc chờ' })).toBeVisible()
  await expect(page.getByText('Quá 2 ngày')).toBeVisible()
  await expect(page.getByText('30 hộp')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Sữa tươi', exact: true }).first().click()
  await expect(page.getByLabel('Số lượng Sữa tươi')).toHaveValue('4')
  await expect(page.getByRole('radio', { name: 'Hết hạn' })).toBeChecked()
  await page.getByRole('button', { name: 'Xuất kho', exact: true }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Quá 2 ngày')).toHaveCount(0)
  await expect(page.getByText('30 hộp')).toBeVisible()
})

test('thủ kho ghi hạn hàng có sẵn mà không thấy số còn; chủ bỏ đợt ghi nhầm', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Ghi Hạn')
  const milk = randomUUID()
  await shop.api('PUT', `/stock-items/${milk}`, {
    name: 'Sữa tươi',
    unit: 'hộp',
    lowAt: 0,
    active: true,
    tracksExpiry: true,
  })
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: milk, quantity: 37 }],
  })
  await hire(shop, 'WAREHOUSE')
  const keeper = await (await browser.newContext()).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}/stock?view=expiry`)
  await expect(keeper.getByText('Chưa ghi hạn cho hàng nào.')).toBeVisible()
  await act(keeper, 'Ghi hạn dùng')
  await keeper.getByLabel('Số lượng Sữa tươi').fill('12')
  const save = keeper.getByRole('dialog').getByRole('button', { name: 'Ghi hạn dùng' })
  await save.click()
  await expect(keeper.getByText('Xem lại hạn dùng: Sữa tươi')).toBeVisible()
  await keeper.getByLabel('Hạn dùng Sữa tươi').pressSequentially(typed(inDays(20)))
  await expectAccessible(keeper)
  await expectNoSidewaysScroll(keeper)
  await save.dblclick()
  await expect(keeper.getByRole('dialog')).toHaveCount(0)
  await expect(keeper.getByText('Còn 20 ngày')).toBeVisible()
  await expect(keeper.getByText(/12 hộp|37 hộp/)).toHaveCount(0)
  await expect(keeper.getByRole('button', { name: /^Bỏ đợt/ })).toHaveCount(0)
  await keeper.context().close()

  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock?store=${shop.store}&view=expiry`)
  await expect(page.getByText('12 hộp')).toHaveCount(1)
  await page.getByRole('button', { name: /^Bỏ đợt Sữa tươi/ }).click()
  await expectAccessible(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Bỏ đợt' }).click()
  await expect(page.getByText('Chưa ghi hạn cho hàng nào.')).toBeVisible()
})
