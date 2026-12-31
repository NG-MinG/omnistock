import {
  act,
  call,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hireCashier,
  openShop,
  signIn,
  test,
} from './support'

type Mine = { id: string; name: string; trainingEndsAt?: string | null }

test('tập huấn: tạo chỗ tập, bán thử, quán thật không đổi, dừng thì ra khỏi', async ({
  page,
  browser,
}) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const shop = await openShop(`Quán Tập ${tag}`)
  await shop.addItem('Trà đào', 35_000)
  await hireCashier(shop)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await page.getByRole('button', { name: 'Tạo chỗ tập' }).click()
  await expectAccessible(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo chỗ tập' }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/^Đang mở tới/)).toBeVisible()
  await expectNoSidewaysScroll(page)

  const training = (await call<Mine[]>('thu.ngan', 'GET', '/me/tenants')).find(
    (t) => t.name === `Tập huấn: Quán Tập ${tag}`,
  )
  expect(training?.trainingEndsAt).toBeTruthy()
  const id = training?.id ?? ''

  // Thu ngân vào chỗ tập: thấy ngay là không có thật, đủ hàng để tập.
  const cashier = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(cashier, 'thu.ngan', `/shops/${id}/menu`)
  await expect(cashier.getByText(/^Đang tập huấn tới/)).toBeVisible()
  await expect(cashier.getByText('Trà đào').first()).toBeVisible()
  await expectAccessible(cashier)
  await expectNoSidewaysScroll(cashier)

  // Bán một đơn ở chỗ tập: cửa hàng thật vẫn trống.
  const menu = await call<{ categories: { items: { id: string }[] }[] }>(
    'thu.ngan',
    'GET',
    `/stores/${shop.store}/menu`,
    id,
  )
  await call('thu.ngan', 'PUT', `/stores/${shop.store}/takeaways/${crypto.randomUUID()}`, id, {
    lines: [{ itemId: menu.categories[0]?.items[0]?.id, optionIds: [], quantity: 1 }],
  })
  expect(await shop.api<unknown[]>('GET', `/stores/${shop.store}/orders/open`)).toEqual([])
  await cashier.goto(`/shops/${id}/orders`)
  await expect(cashier.getByRole('link', { name: 'Mang đi 1', exact: true })).toBeVisible()

  // Cửa hàng thật không có dải tập huấn; ở chỗ tập không có nút mời người.
  await expect(page.getByText(/^Đang tập huấn tới/)).toHaveCount(0)
  await page.getByRole('link', { name: 'Vào tập' }).click()
  await expect(page.getByText(/^Đang tập huấn tới/)).toBeVisible()
  await page.goto(`/shops/${id}/staff`)
  await expect(page.getByRole('heading', { level: 1, name: 'Nhân viên' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mời nhân viên' })).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/stores`)
  await act(page, 'Dừng tập huấn', 'Việc với chỗ tập huấn')
  await page.getByRole('dialog').getByRole('button', { name: 'Dừng tập huấn' }).click()
  await expect(page.getByRole('button', { name: 'Tạo chỗ tập' })).toBeVisible()
  await cashier.reload()
  await expect(cashier.getByText('Bạn không làm ở cửa hàng này')).toBeVisible()
  await cashier.context().close()
})
