import { randomUUID } from 'node:crypto'
import type { Locator } from '@playwright/test'
import {
  act,
  choose,
  expect,
  expectAccessible,
  hire,
  hireCashier,
  listRow,
  openForSale,
  openShop,
  signIn,
  test,
} from './support'

test('mời, đổi quyền, ngừng quyền; quán luôn còn một chủ', async ({ page }) => {
  const shop = await openShop('Quán Nhân Viên')
  await hireCashier(shop)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  await page.getByRole('button', { name: 'Mời nhân viên' }).click()
  await page.getByLabel('Tên ở quán').fill('Anh Tư Bếp')
  await page.getByLabel('Email').fill('bep@omnistock.localhost')
  await choose(page.getByLabel('Vai trò'), 'Bếp')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Tạo lời mời' }).click()
  await expect(page.getByLabel('Liên kết mời')).toHaveValue(/\/accept-invitation#/)
  await page.getByRole('button', { name: 'Xong' }).click()

  await act(page, 'Sửa tên, quyền', 'Việc với thu.ngan@omnistock.localhost')
  await page.getByLabel('Tên ở quán').fill('Chị Lan')
  await choose(page.getByLabel('Vai trò'), 'Quản lý')
  await page.getByRole('button', { name: 'Đổi thành Quản lý' }).click()
  const row = listRow(page, 'thu.ngan@omnistock.localhost')
  await expect(row.getByText('Quản lý', { exact: true })).toBeVisible()
  await expect(row.getByText('Chi nhánh 1')).toBeVisible()
  await expectAccessible(page)

  await expect(row.getByText('Chị Lan', { exact: true })).toBeVisible()
  await act(page, 'Ngừng quyền', 'Việc với Chị Lan')
  await page.getByRole('button', { name: 'Ngừng quyền', exact: true }).click()
  await expect(row.getByText('Đã ngừng')).toBeVisible()

  await act(page, 'Ngừng quyền', 'Việc với chu.quan@omnistock.localhost')
  await page.getByRole('button', { name: 'Ngừng quyền', exact: true }).click()
  await expect(page.getByText('Quán phải còn ít nhất một chủ quán')).toBeVisible()
})

/** docs/specs/TEN-14. */
test('lời mời đang chờ: tạo lại liên kết thì liên kết cũ hỏng, hủy thì biến mất', async ({
  page,
}) => {
  const shop = await openShop('Quán Lời Mời')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  await expect(page.getByRole('button', { name: 'Mời nhân viên' })).toBeVisible()
  const pending = page.getByRole('region', { name: 'Đang chờ nhận' })
  await expect(pending).toHaveCount(0)
  await page.getByRole('button', { name: 'Mời nhân viên' }).click()
  await page.getByLabel('Tên ở quán').fill('Hoa')
  await page.getByLabel('Email').fill('hoa@omnistock.localhost')
  await page.getByRole('button', { name: 'Tạo lời mời' }).click()
  const link = page.getByLabel('Liên kết mời')
  await expect(link).toHaveValue(/#/)
  const first = await link.inputValue()
  await page.getByRole('button', { name: 'Xong' }).click()

  await expect(pending.getByText('Còn 3 ngày')).toBeVisible()
  await pending.getByRole('button', { name: 'Hoa' }).click()
  await expect(page.getByRole('dialog').getByText('hoa@omnistock.localhost')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Tạo lại liên kết' }).click()
  await expect(link).toHaveValue(/#/)
  expect(await link.inputValue()).not.toBe(first)
  await page.getByRole('button', { name: 'Xong' }).click()
  await expect(pending.getByRole('listitem')).toHaveCount(1)

  await pending.getByRole('button', { name: 'Hoa' }).click()
  await page.getByRole('button', { name: 'Hủy lời mời' }).click()
  await expect(page.getByText('Hủy lời mời hoa@omnistock.localhost?')).toBeVisible()
  await page.getByRole('button', { name: 'Hủy lời mời' }).click()
  await expect(pending).toHaveCount(0)
})

test('ảnh nhân viên: thêm, thấy ở danh sách, bỏ', async ({ page }) => {
  const shop = await openShop('Quán Ảnh Nhân Viên')
  await hireCashier(shop)
  const who = 'thu.ngan@omnistock.localhost'
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  const picture = listRow(page, who).locator('img')
  await expect(listRow(page, who)).toBeVisible()
  await expect(picture).toHaveCount(0)
  await act(page, 'Sửa tên, quyền', `Việc với ${who}`)
  await page.getByLabel('Thêm ảnh').setInputFiles('preview/anh-mon.jpg')
  await expect(page.getByText('Đổi ảnh')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(picture).toHaveAttribute('src', /^data:image\/jpeg/)

  await act(page, 'Sửa tên, quyền', `Việc với ${who}`)
  await page.getByRole('button', { name: 'Bỏ ảnh' }).click()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(picture).toHaveCount(0)
})

test('chủ quán thêm và đổi tên cửa hàng', async ({ page }) => {
  const shop = await openShop('Quán Nhiều Cửa Hàng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await page.getByRole('button', { name: 'Thêm cửa hàng' }).click()
  await page.getByRole('textbox', { name: 'Tên cửa hàng' }).fill('Chi nhánh 2')
  await page.getByRole('button', { name: 'Lưu cửa hàng' }).click()
  await act(page, 'Sửa thông tin', 'Việc với Chi nhánh 2')
  await page.getByRole('textbox', { name: 'Tên cửa hàng' }).fill('Chi nhánh Nguyễn Trãi')
  await page.getByRole('button', { name: 'Lưu cửa hàng' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Nguyễn Trãi' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Chi nhánh' })).toHaveCount(2)
})

/** docs/specs/TEN-11. */
test('vai trò riêng: gộp việc, bớt quyền, giao cho người, đổi là có hiệu lực', async ({ page }) => {
  const shop = await openForSale('Quán Kiêm Việc')
  await hire(shop, 'WAITER')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  await act(page, 'Vai trò riêng')
  await page.getByRole('button', { name: 'Thêm vai trò' }).click()
  await page.getByLabel('Tên vai trò').fill('Thu ngân kiêm kho')
  await page.getByRole('checkbox', { name: 'Quản lý' }).click()
  await page.getByRole('checkbox', { name: 'Thu ngân' }).click()
  await expect(page.getByRole('checkbox', { name: 'Quản lý' })).not.toBeChecked()
  await page.getByRole('checkbox', { name: 'Kho', exact: true }).click()
  await page.getByRole('button', { name: /^Tiền/ }).click()
  await page.getByRole('switch', { name: 'Giảm giá, tặng món' }).click()
  await expect(page.getByRole('button', { name: /^Tiền/ })).toContainText('7/8 việc')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByText('Thu ngân, Kho. Tắt 1 việc')).toBeVisible()
  await page.keyboard.press('Escape')

  await act(page, 'Sửa tên, quyền', 'Việc với thu.ngan@omnistock.localhost')
  await choose(page.getByLabel('Vai trò'), 'Thu ngân kiêm kho')
  await page.getByRole('button', { name: 'Đổi thành Thu ngân kiêm kho' }).click()
  const row = listRow(page, 'thu.ngan@omnistock.localhost')
  await expect(row.getByText('Thu ngân kiêm kho')).toBeVisible()
  await expectAccessible(page)
})

test('tắt thu tiền thì việc cần ca tắt theo, bật lại thì trở về như cũ', async ({ page }) => {
  const shop = await openForSale('Quán Kéo Theo')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  await act(page, 'Vai trò riêng')
  await page.getByRole('button', { name: 'Thêm vai trò' }).click()
  await page.getByLabel('Tên vai trò').fill('Quản lý kho')
  await page.getByRole('checkbox', { name: 'Quản lý' }).click()
  const [sell, money] = [/^Bán hàng/, /^Tiền/].map((name) => page.getByRole('button', { name }))
  await money?.click()
  const shift = page.getByRole('switch', { name: 'Thu tiền, mở và đóng ca của mình' })
  const debt = page.getByRole('switch', { name: 'Thu nợ của khách' })
  await shift.click()
  await expect(debt).not.toBeChecked()
  await expect(debt).toBeDisabled()
  await expect(page.getByText('Cần bật “Thu tiền, mở và đóng ca của mình” trước')).toHaveCount(6)
  await expect(sell as Locator).toContainText('16/17 việc')
  await shift.click()
  await expect(debt).toBeChecked()

  await page.getByRole('switch', { name: 'Duyệt hoàn tiền, đổi trả, thu chi' }).click()
  await expect(page.getByText('Chỉ còn chủ quán và quản lý khác duyệt')).toBeVisible()
  await shift.click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu' }).click()
  // Máy chủ tự thêm bảy việc kéo theo: hai việc đã tắt thành chín.
  await expect(page.getByText('Quản lý. Tắt 9 việc')).toBeVisible()

  await page.getByRole('button', { name: /^Quản lý kho/ }).click()
  for (const area of ['Bán hàng', 'Tiền', 'Hàng và kho', 'Khách hàng', 'Quản lý']) {
    await page.getByRole('button', { name: new RegExp(`^${area}\\s*\\d+/`) }).click()
    const all = page.getByRole('button', { name: `Tắt hết ${area}` })
    await all.click()
  }
  await expect(page.getByText('Bật ít nhất một việc')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('người giữ vai trò riêng thấy đúng phần của mình', async ({ page }) => {
  const shop = await openForSale('Quán Đúng Phần')
  await hire(shop, 'WAITER')
  const role = randomUUID()
  await shop.api('PUT', `/shop-roles/${role}`, {
    name: 'Thu ngân kiêm kho',
    roles: ['CASHIER', 'WAREHOUSE'],
    denied: ['DISCOUNT'],
    active: true,
  })
  const members = await shop.api<{ userId: string; email: string }[]>('GET', '/members')
  const id = members.find((m) => m.email.startsWith('thu.ngan'))?.userId
  await shop.api('PUT', `/members/${id}/access`, {
    role: 'CASHIER',
    shopRoleId: role,
    storeIds: [shop.store],
  })
  const { orderId } = await shop.seat(1)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables`)
  const menu = page.getByRole('navigation', { name: 'Chính' })
  // Trên điện thoại, mục thứ năm trở đi nằm sau nút "Thêm".
  const more = page.getByRole('button', { name: 'Thêm', exact: true })
  await expect(menu.getByRole('link', { name: 'Bàn', exact: true })).toBeVisible()
  if (await more.isVisible()) await more.click()
  await expect(page.getByRole('link', { name: 'Kho' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tiền và ca' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Nhân viên' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Bếp' })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/orders/${orderId}?store=${shop.store}`)
  await page.getByRole('button', { name: 'Việc khác với bill' }).click()
  await expect(page.getByRole('menuitem').first()).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Giảm giá' })).toHaveCount(0)
})
