import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  newTaxCode,
  openForSale,
  openShop,
  signIn,
  test,
} from './support'

test('đăng nhập xong về đúng trang, token không nằm trong bộ nhớ trình duyệt', async ({ page }) => {
  const shop = await openShop('Quán Phiên')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await expect(page.getByRole('heading', { name: 'Cửa hàng' })).toBeVisible()
  const stored = await page.evaluate(
    () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage),
  )
  // Chỉ được nhớ mã các quán mở gần đây, không gì khác.
  expect(stored).toBe(`${JSON.stringify({ 'xem.quan-gan-day': shop.id })}{}`)
  await expectAccessible(page)

  await page.reload() // còn phiên Keycloak nên vào thẳng, không hỏi lại mật khẩu
  await expect(page.getByRole('heading', { name: 'Cửa hàng' })).toBeVisible()
})

test('đăng xuất ở một tab thì tab kia cũng ra, bấm Quay lại không thấy dữ liệu', async ({
  page,
  context,
}) => {
  const shop = await openShop('Quán Dùng Chung')
  const item = await shop.addItem('Trà bí mật', 30000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await expect(page.getByText(item.body.name)).toBeVisible()
  const other = await context.newPage()
  await other.goto(`/shops/${shop.id}/menu`)
  await expect(other.getByText(item.body.name)).toBeVisible()

  await page.getByRole('button', { name: /^Tài khoản/ }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
  await expect(page.locator('#password')).toBeVisible()
  await expect(other.getByRole('heading', { name: 'Đã đăng xuất' })).toBeVisible()
  await expect(other.getByText(item.body.name)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByText(item.body.name)).toHaveCount(0)
})

test('đổi quán không lẫn dữ liệu', async ({ page }) => {
  const [a, b] = await Promise.all([openShop('Quán Alpha'), openShop('Quán Beta')])
  await Promise.all([a.addItem('Món của Alpha', 10000), b.addItem('Món của Beta', 20000)])
  await signIn(page, 'chu.quan', `/shops/${a.id}/menu`)
  await expect(page.getByText('Món của Alpha')).toBeVisible()

  // Trì hoãn thực đơn quán B: trong lúc chờ không được còn món của quán A.
  await page.route('**/api/v1/menu', async (route) => {
    await new Promise((done) => setTimeout(done, 500))
    await route.continue()
  })
  await page.evaluate((id) => {
    history.pushState(null, '', `/shops/${id}/menu`)
    dispatchEvent(new PopStateEvent('popstate'))
  }, b.id)
  await expect(page.getByRole('button', { name: /Quán Beta/ })).toBeVisible()
  await expect(page.getByText('Món của Alpha')).toHaveCount(0)
  await expect(page.getByText('Món của Beta')).toBeVisible()
  await expect(page.getByText('Món của Alpha')).toHaveCount(0)
})

test('vận hành mở quán, chủ quán nhận lời mời bằng liên kết', async ({ page, browser }) => {
  await signIn(page, 'van.hanh', '/platform')
  await page.getByRole('link', { name: 'Mở cửa hàng' }).click()
  await page.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' }).click()
  await expect(page.getByText('Nhập tên cửa hàng')).toBeVisible()
  await expect(page.getByLabel('Tên cửa hàng')).toBeFocused()
  await page.getByLabel('Tên cửa hàng').fill('Quán Mới Mở')
  await page.getByRole('radio', { name: 'Quán ăn, nhà hàng' }).check()
  await page.getByLabel('Mã số thuế').fill(newTaxCode())
  await page.getByLabel('Email chủ cửa hàng').fill('chu.quan@omnistock.localhost')
  await page.getByLabel('Tên chi nhánh đầu tiên').fill('Chi nhánh 1')
  await page.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' }).click()
  const link = await page.getByLabel('Liên kết mời').inputValue()
  await expectAccessible(page)

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, 'chu.quan', link)
  await expect(owner).toHaveURL(/accept-invitation$/) // mã không nằm lại trên thanh địa chỉ
  await expectAccessible(owner)
  await owner.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(owner.getByRole('button', { name: /Quán Mới Mở/ })).toBeVisible()
  await expect(owner.getByText('Chưa có đơn nào trong ngày này.')).toBeVisible()
  await owner.getByRole('main').getByRole('link', { name: 'Nhập thực đơn' }).click()
  await expect(owner.getByText('Thực đơn còn trống.')).toBeVisible()
})

test('vận hành tạm khóa quán: nhân viên và khách bị chặn ngay, mở lại thì làm tiếp', async ({
  page,
  browser,
}) => {
  const name = `Quán Tranh Chấp ${crypto.randomUUID().slice(0, 8)}`
  const shop = await openForSale(name)
  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/tables`)
  await expect(owner.getByRole('button', { name: /^Bàn 1/ })).toBeVisible()

  await signIn(page, 'van.hanh', '/platform')
  await page.getByLabel('Tên, mã số thuế').fill(name.toUpperCase())
  await expect(page.getByRole('button', { name: /^Việc với/ })).toHaveCount(1)
  await expectAccessible(page)
  await act(page, 'Tạm khóa', `Việc với ${name}`)
  await page.getByRole('button', { name: 'Tạm khóa cửa hàng' }).click()
  await expect(page.getByText('Ghi lý do trước')).toBeVisible()
  await page.getByLabel('Lý do').fill('Hai người cùng nhận là chủ')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Tạm khóa cửa hàng' }).click()
  await expect(page.getByText('Đang khóa')).toBeVisible()
  await expectNoSidewaysScroll(page)

  await owner.reload()
  await expect(owner.getByText('Quán đang tạm khóa')).toBeVisible()
  await expect(owner.getByText('Hai người cùng nhận')).toHaveCount(0)
  await expectAccessible(owner)
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByRole('heading', { name: 'Mã này không dùng được nữa' })).toBeVisible()
  await guest.context().close()

  await act(page, 'Mở lại', `Việc với ${name}`)
  await page.getByLabel('Lý do').fill('Đã xem giấy tờ gốc')
  await page.getByRole('button', { name: 'Mở lại cửa hàng' }).click()
  await expect(page.getByText('Đang khóa')).toHaveCount(0)
  await owner.goto(`/shops/${shop.id}/tables`)
  await expect(owner.getByRole('button', { name: /^Bàn 1/ })).toBeVisible()
  await owner.context().close()
})
