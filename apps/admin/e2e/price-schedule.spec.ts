import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  openWebShop,
  signIn,
  test,
} from './support'

const WEEK = [1, 2, 3, 4, 5, 6, 7]

/** Nước rửa chén của quán mẫu giá 50.000. Không đặt giờ, để test chạy lúc nào cũng như nhau. */
test('giá theo lịch: tạo, bán đúng giá, khách thấy giá cũ thì phải xem lại, tắt là về như thường', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Giờ Vàng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=prices`)
  await page.getByRole('button', { name: 'Thêm lịch' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form.getByText('Từ 1 tới 90')).toBeVisible()
  await expect(form.getByText('Nhập tên lịch')).toBeVisible()
  await form.getByLabel('Phần trăm giảm').fill('20')
  await form.getByLabel('Tên khách thấy').fill('Giờ vàng')
  await form.getByRole('switch', { name: 'Theo khung giờ' }).click()
  await form.getByRole('switch', { name: 'Cả đơn web, kênh khác' }).click()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)
  const row = page.getByRole('button', { name: 'Giờ vàng', exact: true }).filter({ visible: true })
  await expect(row).toBeVisible()
  await expect(page.getByText('Đang áp').filter({ visible: true }).first()).toBeVisible()
  await expectAccessible(page)

  // Nhân viên thấy giá mới và giá thường, đơn ghi đúng giá mới.
  const { orderId } = await shop.order(1)
  await page.goto(`/shops/${shop.id}/orders/${orderId}?store=${shop.store}&view=add-items`)
  await expect(page.getByText('Đang áp giá Giờ vàng')).toBeVisible()
  const dish = page.getByRole('button', { name: /^Nước rửa chén/ })
  await expect(dish).toContainText('40.000')
  await expect(dish).toContainText('50.000')
  await dish.click()
  await page.getByRole('button', { name: /^(Thêm|Lưu đơn) \d+ hàng/ }).click()
  await expect(page.getByRole('button', { name: /^(Thêm|Lưu đơn) \d+ hàng/ })).toHaveCount(0)

  // Khách chọn hàng lúc còn giảm, cửa hàng tắt lịch rồi khách mới bấm gửi.
  const { code } = await openWebShop(shop)
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } })
  const guest = await context.newPage()
  await guest.goto(`http://localhost:5174/#shop=${code}`)
  await expect(guest.getByText('Giờ vàng', { exact: true })).toBeVisible()
  await guest.getByRole('button', { name: 'Thêm Nước rửa chén' }).click()
  await expectAccessible(guest)
  await page.goto(`/shops/${shop.id}/offers?view=prices`)
  await row.click()
  await form.getByRole('switch', { name: 'Đang bật' }).click()
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByText('Đã tắt').filter({ visible: true }).first()).toBeVisible()

  await guest.getByRole('button', { name: /^Xem 1 hàng/ }).click()
  await guest.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  await guest.getByRole('dialog').getByText('Đến lấy').click()
  await guest.getByLabel('Tên của bạn').fill('Chị Lan')
  await guest.getByLabel('Số điện thoại').fill('0901234567')
  await guest.getByRole('button', { name: /^Gửi/ }).click()
  await expect(guest.getByText(/vừa đổi, hãy xem lại/)).toBeVisible()
  await expect(
    guest
      .getByRole('dialog')
      .getByText(/^50\.000\s₫$/)
      .first(),
  ).toBeVisible()
  await guest.getByRole('button', { name: /^Gửi/ }).click()
  await expect(guest.getByText(/vừa đổi, hãy xem lại/)).toHaveCount(0)
  await context.close()

  const waiting = await shop.api<{ total: number; deliveryFee: number }[]>(
    'GET',
    `${shop.at}/web-orders`,
  )
  expect(waiting.map((o) => o.total - o.deliveryFee)).toEqual([50_000])
})

test('lịch theo số tiền và đồng giá: đổi qua lại, bán đúng giá', async ({ page }) => {
  const shop = await openForSale('Quán Đồng Giá')
  const usual = async () => {
    const menu = await shop.api<{
      categories: { items: { name: string; price: number; usualPrice: number }[] }[]
    }>('GET', `${shop.at}/menu`)
    return menu.categories.flatMap((c) => c.items).find((i) => i.name === 'Nước rửa chén')
  }
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=prices`)
  await page.getByRole('button', { name: 'Thêm lịch' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('radio', { name: 'Số tiền' }).check()
  await form.getByLabel('Tên khách thấy').fill('Bớt tiền')
  await form.getByRole('switch', { name: 'Theo khung giờ' }).click()
  await form.getByRole('switch', { name: 'Cả đơn web, kênh khác' }).click()
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form.getByText('Nhập số tiền', { exact: true })).toBeVisible()
  await form.getByLabel('Số tiền giảm').fill('12500')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByText(/Giảm 12\.500\s₫/).filter({ visible: true })).toBeVisible()
  expect(await usual()).toMatchObject({ price: 37_500, usualPrice: 50_000 })

  await page
    .getByRole('button', { name: 'Bớt tiền', exact: true })
    .filter({ visible: true })
    .click()
  await expect(form.getByLabel('Số tiền giảm')).toHaveValue('12.500')
  await form.getByRole('radio', { name: 'Đồng giá' }).check()
  await expect(form.getByRole('radio', { name: 'Phần trăm' })).toHaveCount(0)
  await form.getByLabel('Giá bán').fill('29000')
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByText(/Đồng giá 29\.000\s₫/).filter({ visible: true })).toBeVisible()
  expect(await usual()).toMatchObject({ price: 29_000, usualPrice: 50_000 })

  // Giá cao hơn giá thường thì món giữ giá thường.
  await shop.api('PUT', `/menu/price-schedules/${crypto.randomUUID()}`, {
    name: 'Đồng giá cao',
    fixedPrice: 60_000,
    categoryIds: [],
    days: WEEK,
    online: false,
    active: true,
    startsOn: '2020-01-01',
  })
  expect(await usual()).toMatchObject({ price: 50_000 })
})

test('người khác vừa sửa lịch thì không ghi đè', async ({ page }) => {
  const shop = await openForSale('Quán Hai Người Sửa')
  const id = crypto.randomUUID()
  const lich = (name: string, version: number) => ({
    name,
    percent: 10,
    categoryIds: [],
    days: WEEK,
    online: false,
    active: true,
    version,
  })
  await shop.api('PUT', `/menu/price-schedules/${id}`, lich('Cuối tuần', 0))
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=prices`)
  await page
    .getByRole('button', { name: 'Cuối tuần', exact: true })
    .filter({ visible: true })
    .click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Phần trăm tăng').fill('15')
  await shop.api('PUT', `/menu/price-schedules/${id}`, lich('Cuối tuần, lễ', 0))
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form.getByText('Người khác vừa sửa mục này')).toBeVisible()
  await form.getByRole('button', { name: 'Lấy bản mới' }).click()
  await expect(form.getByLabel('Tên khách thấy')).toHaveValue('Cuối tuần, lễ')
  await expect(form.getByLabel('Phần trăm tăng')).toHaveValue('10')
})
