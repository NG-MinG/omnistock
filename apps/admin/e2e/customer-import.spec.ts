import {
  act,
  call,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openShop,
  signIn,
  test,
} from './support'

test('nhập khách và nợ cũ: đứt mạng, bấm lại, rồi nhập lại cả bảng không cộng nợ hai lần', async ({
  page,
}) => {
  const shop = await openShop('Quán Chuyển Sổ')
  const owing = async () => {
    const { customers } = await shop.api<{ customers: { name: string; debt: number }[] }>(
      'GET',
      '/customers/owing',
    )
    return customers.map((c) => [c.name, c.debt]).sort()
  }
  const table = [
    'Họ tên\tSĐT\tCòn nợ\tHạn mức',
    'Chú Hùng\t901234567\t350.000\t500.000',
    'Chị Mai\t0912000111\t20.000\t',
    'Anh Tuấn\t0987654321\t\t',
    'Cô Sáu\t123\t\t',
  ].join('\n')
  const sheet = page.getByRole('dialog')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/customers`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  await sheet.getByLabel('Dán bảng').fill(table)
  await sheet.getByRole('button', { name: 'Xem trước' }).click()
  await expect(sheet.getByRole('region', { name: 'Dòng lỗi, chưa thêm' })).toContainText('Dòng 5')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Khoản nợ đầu đã tới máy chủ nhưng câu trả lời không về.
  let sent = 0
  await page.route('**/adjustments/*', async (route) => {
    if (route.request().method() !== 'PUT' || ++sent > 1) return route.continue()
    await route.fetch()
    await route.abort()
  })
  await sheet.getByRole('button', { name: 'Thêm 3 khách' }).click()
  await expect(sheet.getByText(/Bấm lại, không bị trùng/)).toBeVisible()
  await sheet.getByRole('button', { name: 'Thêm tiếp 3 khách' }).click()
  await expect(sheet.getByText('Đã thêm')).toBeVisible()
  await sheet.getByRole('button', { name: 'Đóng', exact: true }).last().click()
  await expect(sheet).toHaveCount(0)
  const expected = [
    ['Chú Hùng', 350_000],
    ['Chị Mai', 20_000],
  ].sort()
  expect(await owing()).toEqual(expected)
  const { customers } = await shop.api<{ customers: { id: string; name: string }[] }>(
    'GET',
    '/customers/owing',
  )
  const hung = customers.find((c) => c.name === 'Chú Hùng')
  const ledger = await shop.api<unknown>('GET', `/customers/${hung?.id}/ledger`)
  expect(JSON.stringify(ledger).match(/Nợ cũ chuyển sang/g)).toHaveLength(1)

  await act(page, 'Nhập từ Excel')
  await sheet.getByLabel('Dán bảng').fill(table)
  await sheet.getByRole('button', { name: 'Xem trước' }).click()
  await sheet.getByRole('button', { name: 'Thêm 3 khách' }).click()
  await expect(sheet.getByRole('region', { name: /^Bỏ qua/ })).toContainText('chưa ghi nợ 350.000')
  expect(await owing()).toEqual(expected)
})

test('quản lý nhập được khách nhưng không nhập được nợ cũ', async ({ page }) => {
  const shop = await openShop('Quán Quản Lý Nhập')
  const { code } = await shop.api<{ code: string }>('POST', '/invitations', {
    email: 'thu.ngan@omnistock.localhost',
    role: 'MANAGER',
    storeIds: [shop.store],
  })
  await call('thu.ngan', 'POST', '/invitations/accept', undefined, { code })
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/customers`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Dán bảng').fill('Chú Hùng\t0901234567\t350.000\nChị Mai\t0912000111')
  await sheet.getByRole('button', { name: 'Xem trước' }).click()
  await expect(sheet.getByText('Chỉ chủ cửa hàng ghi được nợ cũ')).toBeVisible()
  await sheet.getByRole('button', { name: 'Thêm 1 khách' }).click()
  await expect(sheet.getByText('Đã thêm')).toBeVisible()
})
