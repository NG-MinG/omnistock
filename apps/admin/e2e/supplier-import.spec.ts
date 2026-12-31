import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openShop,
  signIn,
  test,
} from './support'

const TABLE = [
  'Nhà cung cấp\tSĐT\tCòn nợ\tTrả trong (ngày)',
  'Lò bò cô Hoa\t903111222\t2.500.000\t45 ngày',
  'Đại lý bia Tư Béo\t0912345678\t',
  'Rau chợ\t\t10k',
].join('\n')

test('nhập nhà cung cấp: đứt mạng lúc ghi nợ, bấm lại, nhập lại đều không cộng nợ hai lần', async ({
  page,
}) => {
  const shop = await openShop('Quán Nhập Nhà Cung Cấp')
  const debts = async () =>
    (
      await shop.api<{ name: string; debt: number; termDays: number | null }[]>(
        'GET',
        `/stores/${shop.store}/suppliers`,
      )
    ).map((s) => [s.name, s.debt, s.termDays])
  await signIn(page, 'chu.quan', `/shops/${shop.id}/purchasing`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  await page.getByLabel('Dán bảng').fill(TABLE)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('region', { name: 'Dòng lỗi, chưa thêm' })).toContainText('Dòng 4')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  let sent = 0
  await page.route('**/adjustments/*', async (route) => {
    if (++sent > 1) return route.continue()
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'Thêm 2 nhà cung cấp' }).click()
  await expect(page.getByText(/Bấm lại, không bị trùng/)).toBeVisible()
  await page.getByRole('button', { name: 'Thêm tiếp 2 nhà cung cấp' }).click()
  await expect(sheet.getByText('Đã thêm')).toBeVisible()
  const expected = [
    ['Lò bò cô Hoa', 2_500_000, 45],
    ['Đại lý bia Tư Béo', 0, null],
  ]
  expect((await debts()).sort()).toEqual(expected.sort())
  await sheet.getByRole('button', { name: 'Đóng', exact: true }).last().click()
  await expect(page.getByRole('main')).toContainText('2.500.000')

  await act(page, 'Nhập từ Excel')
  await page.getByLabel('Dán bảng').fill(TABLE)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(sheet.getByRole('region', { name: /Bỏ qua/ })).toContainText('chưa ghi nợ 2.500.000')
  await expect(sheet.getByRole('button', { name: /^Thêm/ })).toHaveCount(0)
  expect((await debts()).sort()).toEqual(expected.sort())
})

test('quản lý nhập được danh sách nhưng không nhập được nợ cũ', async ({ page }) => {
  const shop = await openShop('Quán Quản Lý Nhập')
  await hire(shop, 'MANAGER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/purchasing`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  await page.getByLabel('Dán bảng').fill(TABLE)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(page.getByText('Chỉ chủ cửa hàng ghi được nợ cũ')).toBeVisible()
  await page.getByRole('button', { name: 'Thêm 1 nhà cung cấp' }).click()
  await expect(page.getByRole('dialog').getByText('Đã thêm')).toBeVisible()
})
