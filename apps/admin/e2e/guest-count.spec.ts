import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  signIn,
  test,
} from './support'

test('ghi số khách bằng một chạm, thấy ở sơ đồ bàn, báo cáo chia đúng mỗi khách', async ({
  page,
}) => {
  const shop = await openForSale('Quán Đếm Khách')
  const { session } = await shop.seat(3)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  const count = page.getByRole('dialog', { name: 'Số khách' })
  await page.getByRole('button', { name: 'Số khách' }).click()
  await expect(count).toBeVisible()
  await expectAccessible(page, [], true)
  await count.getByRole('button', { name: '4 khách' }).click()
  await expect(count).toHaveCount(0)

  // Đoàn đông thì gõ số; ghi nhầm thì bỏ được.
  await page.getByRole('button', { name: '4 khách' }).click()
  await count.getByLabel('Số khách khác').fill('12')
  await count.getByRole('button', { name: 'Ghi', exact: true }).click()
  await page.getByRole('button', { name: '12 khách' }).click()
  await count.getByRole('button', { name: 'Bỏ số đã ghi' }).click()
  await page.getByRole('button', { name: 'Số khách' }).click()
  await count.getByRole('button', { name: '3 khách' }).click()
  await expect(page.getByRole('button', { name: '3 khách' })).toBeVisible()
  await expectNoSidewaysScroll(page)

  await page.getByRole('button', { name: 'Sơ đồ bàn' }).click()
  await expect(page.getByRole('button', { name: /^Bàn 1.*3 khách/ })).toBeVisible()

  const order = await shop.api<{ orderId: string }>('GET', `${shop.at}/sessions/${session}`)
  const { due, lines } = await shop.api<{ due: number; lines: { id: string }[] }>(
    'GET',
    `${shop.at}/orders/${order.orderId}`,
  )
  for (const line of lines) {
    await shop.api('PUT', `${shop.at}/order-lines/${line.id}/status`, { status: 'SERVED' })
  }
  const shift = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 })
  await shop.api('PUT', `${shop.at}/orders/${order.orderId}/payments/${crypto.randomUUID()}`, {
    amount: due,
    tendered: due,
  })
  await shop.api('PUT', `${shop.at}/sessions/${session}/closed`)
  await page.goto(`/shops/${shop.id}/reports`)
  const guests = page.getByRole('region', { name: 'Số khách' })
  await expect(guests).toContainText('3 khách')
  await expect(guests).toContainText((due / 3).toLocaleString('vi-VN'))
  await expectAccessible(page)
})
