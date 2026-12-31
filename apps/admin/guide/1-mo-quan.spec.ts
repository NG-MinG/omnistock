import { totp } from '../../../infra/local/otp'
import {
  act,
  choose,
  expect,
  hireCashier,
  newPerson,
  newTaxCode,
  openShop,
  openWebShop,
  PASSWORD,
  printSlip,
  signIn,
  test,
} from '../e2e/support'
import { phonePage, sampleShop, shot, slipShot } from './shots'

test('mở cửa hàng và cài hai lớp', async ({ page, browser }) => {
  const email = await newPerson(`ba.lan.${Date.now() % 100000}@omnistock.localhost`)
  await signIn(page, 'van.hanh', '/platform/new-shop')
  await page.getByLabel('Tên cửa hàng').fill('Tạp hóa Bà Lan')
  await page.getByLabel('Mã số thuế').fill(newTaxCode())
  await page.getByLabel('Email chủ cửa hàng').fill(email)
  await page.getByLabel('Tên chi nhánh đầu tiên').fill('Chi nhánh 1')
  const open = page.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' })
  await shot(page, '1-1-mo-quan', [
    page.getByLabel('Tên cửa hàng'),
    page.getByLabel('Mã số thuế'),
    page.getByLabel('Email chủ cửa hàng'),
    page.getByLabel('Tên chi nhánh đầu tiên'),
    open,
  ])
  await open.click()
  const link = page.getByLabel('Liên kết mời')
  await expect(link).toBeVisible()
  await shot(page, '1-2-lien-ket-moi', [link, page.getByRole('button', { name: 'Chép' })])

  const owner = await phonePage(browser)
  await owner.goto(await link.inputValue())
  await owner.locator('#username').fill(email)
  await owner.locator('#password').fill(PASSWORD)
  await owner.locator('#kc-login').click()
  const join = owner.getByRole('button', { name: 'Nhận lời mời' })
  await expect(join).toBeVisible()
  await shot(owner, '1-3-nhan-loi-moi', [join])
  await join.click()
  const enable = owner.getByRole('button', { name: 'Bật xác thực hai lớp' })
  await expect(enable).toBeVisible()
  await shot(owner, '1-4-bat-hai-lop', [enable])
  await enable.click()
  await owner.setViewportSize({ width: 390, height: 1190 })
  const secret = await owner.locator('input[name=totpSecret]').inputValue()
  await shot(owner, '1-5-quet-ma', [
    owner.locator('#kc-totp-secret-qr-code'),
    owner.locator('#totp'),
    owner.locator('#userLabel'),
    owner.locator('#saveTOTPBtn'),
  ])
  await owner.locator('#totp').fill(totp(secret))
  await owner.locator('#saveTOTPBtn').click()
  await expect(owner.locator('#kcRecoveryCodesConfirmationCheck')).toBeVisible()
  await shot(owner, '1-6-ma-du-phong', [
    owner.locator('#kc-recovery-codes-list'),
    owner.getByText('Tôi đã lưu các mã này'),
    owner.locator('#saveRecoveryAuthnCodesBtn'),
  ])
})

test('nhân viên', async ({ page }) => {
  const shop = await sampleShop()
  await hireCashier(shop)
  type Hired = { userId: string; email: string }[]
  const cashier = (await shop.api<Hired>('GET', '/members')).find((m) => m.email.startsWith('thu.'))
  await shop.api('PUT', `/members/${cashier?.userId}/name`, { name: 'Chị Lan' })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  const staff = 'Chị Lan'
  const invite = page.getByRole('button', { name: 'Mời nhân viên' })
  await expect(page.getByText(staff, { exact: true })).toBeVisible()
  await shot(page, '1-7-nhan-vien', [
    invite,
    page.getByRole('button', { name: `Việc với ${staff}` }),
  ])
  await act(page, 'Sửa tên, quyền', `Việc với ${staff}`)
  await page.getByLabel('Số điện thoại').fill('0903 333 444')
  await page.getByLabel('Ngày vào làm').fill('05/01/2026')
  await page.getByLabel('Ghi chú').fill('Làm được ca tối, thứ Bảy')
  await shot(page, '1-25-lien-he-nhan-vien', [
    page.getByLabel('Số điện thoại'),
    page.getByLabel('Ngày vào làm'),
    page.getByLabel('Ghi chú'),
    page.getByRole('button', { name: 'Lưu', exact: true }),
  ])
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await invite.click()
  await page.getByLabel('Tên ở cửa hàng').fill('Hoa')
  await page.getByLabel('Email').fill('hoa.banhang@gmail.com')
  await choose(page.getByLabel('Vai trò'), 'Bán hàng')
  await shot(page, '1-8-moi-nhan-vien', [
    page.getByLabel('Tên ở cửa hàng'),
    page.getByLabel('Email'),
    page.getByLabel('Vai trò'),
    page.getByRole('button', { name: 'Tạo lời mời' }),
  ])
  await page.getByRole('button', { name: 'Tạo lời mời' }).click()
  await page.getByRole('button', { name: 'Xong' }).click()
  const waiting = page.getByRole('region', { name: 'Đang chờ nhận' })
  await expect(waiting.getByText('Còn 3 ngày')).toBeVisible()
  await shot(page, '1-29-dang-cho-nhan', [waiting])
  await waiting.getByRole('button', { name: 'Hoa' }).click()
  await shot(page, '1-30-mot-loi-moi', [
    page.getByRole('button', { name: 'Tạo lại liên kết' }),
    page.getByRole('button', { name: 'Hủy lời mời' }),
  ])
})

test('vai trò riêng', async ({ page }) => {
  const shop = await sampleShop()
  await hireCashier(shop)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  await act(page, 'Vai trò riêng')
  await page.getByRole('button', { name: 'Thêm vai trò' }).click()
  const name = page.getByLabel('Tên vai trò')
  await name.fill('Thu ngân kiêm kho')
  await page.getByRole('checkbox', { name: 'Thu ngân' }).click()
  await page.getByRole('checkbox', { name: 'Kho', exact: true }).click()
  const money = page.getByRole('button', { name: /^Tiền/ })
  await money.click()
  const discount = page.getByRole('switch', { name: 'Giảm giá, tặng hàng' })
  await discount.click()
  const save = page.getByRole('button', { name: 'Lưu' })
  await shot(page, '1-23-vai-tro-rieng', [
    name,
    page.getByRole('group', { name: 'Làm được việc của' }),
    money,
    discount,
    save,
  ])
  await save.click()
  await expect(page.getByText('Tắt 1 việc')).toBeVisible()
  await page.keyboard.press('Escape')
  await act(page, 'Sửa tên, quyền', 'Việc với thu.ngan@omnistock.localhost')
  const role = page.getByLabel('Vai trò')
  await choose(role, 'Thu ngân kiêm kho')
  await shot(page, '1-24-giao-vai-tro', [
    role,
    page.getByRole('button', { name: 'Đổi thành Thu ngân kiêm kho' }),
  ])
})

test('bảng phân quyền', async ({ page }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/staff`)
  const tab = page.getByRole('button', { name: 'Phân quyền' })
  await tab.click()
  const areas = page.getByRole('group', { name: 'Lọc' })
  await areas.getByRole('button', { name: /^Tiền/ }).click()
  await expect(page.getByText('Giảm giá, tặng hàng')).toBeVisible()
  await shot(page, '1-28-phan-quyen', [tab, areas, page.getByLabel('Vai trò', { exact: true })])
})

test('vận hành tạm khóa cửa hàng', async ({ page }) => {
  const name = `Tạp hóa Bà Lan ${Date.now() % 100000}`
  await openShop(name)
  await signIn(page, 'van.hanh', '/platform')
  const find = page.getByLabel('Tên, mã số thuế')
  await find.fill(name)
  await expect(page.getByRole('button', { name: /^Việc với/ })).toHaveCount(1)
  await shot(page, '1-9-danh-sach-quan', [
    find,
    page.getByRole('link', { name: 'Mở cửa hàng' }),
    page.getByRole('button', { name: `Việc với ${name}` }),
  ])
  await act(page, 'Tạm khóa', `Việc với ${name}`)
  await page.getByLabel('Lý do').fill('Hai người cùng nhận là chủ, chờ giấy tờ gốc')
  await shot(page, '1-10-tam-khoa', [
    page.getByLabel('Lý do'),
    page.getByRole('button', { name: 'Tạm khóa cửa hàng' }),
  ])
})

test('đổi cửa hàng, tìm nhanh, đăng xuất', async ({ page }) => {
  const shop = await sampleShop()
  await shop.order(2)
  // Tài khoản thử có hàng nghìn cửa hàng; ảnh chỉ cần vài cửa hàng có tên thật.
  await page.route(/\/me\/tenants$/, async (route) => {
    const all = (await (await route.fetch()).json()) as { id: string }[]
    const mine = all.find((t) => t.id === shop.id)
    const others = ['Điện máy Sân Ga', 'Tạp hóa Cô Ba', 'Phụ kiện Nhà Mèo'].map((name, i) => ({
      ...mine,
      id: `${i}${crypto.randomUUID().slice(1)}`,
      name,
      role: i === 1 ? 'MANAGER' : 'OWNER',
      line: i === 1 ? 'GROCERY' : 'ELECTRONICS',
    }))
    await route.fulfill({ json: [mine, ...others] })
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders`)
  const name = page.getByRole('banner').getByRole('button').first()
  const account = page.getByRole('button', { name: /^Tài khoản/ })
  await expect(page.getByRole('link', { name: 'Mang đi 1', exact: true })).toBeVisible()
  await shot(page, '1-16-khung', [
    name,
    page.getByRole('button', { name: /^Tìm nhanh/ }),
    page.getByRole('button', { name: 'Tạo đơn' }),
    account,
  ])
  await name.click()
  await expect(page.getByLabel('Tìm cửa hàng')).toBeVisible()
  await shot(page, '1-17-doi-quan', [
    page.getByLabel('Tìm cửa hàng'),
    page.getByRole('link', { name: /Điện máy Sân Ga/ }),
    page.getByRole('link', { name: 'Xem chi tiết mọi cửa hàng' }),
  ])
  await page.getByRole('link', { name: 'Xem chi tiết mọi cửa hàng' }).click()
  const recent = page.getByRole('region', { name: 'Mở gần đây' })
  await expect(recent).toBeVisible()
  await shot(page, '1-27-chon-quan', [
    page.getByLabel('Tìm cửa hàng'),
    page.getByRole('group', { name: 'Lĩnh vực' }),
    page.getByRole('combobox', { name: 'Sắp xếp' }),
    recent.getByRole('link').first(),
  ])
  await page.goBack()
  await account.click()
  await shot(page, '1-18-tai-khoan', [
    page.getByRole('menuitem', { name: 'Thêm điện thoại nhận mã' }),
    page.getByRole('menuitem', { name: 'Đăng xuất' }),
  ])
})

test('logo và thông tin cửa hàng', async ({ page, browser }) => {
  const shop = await sampleShop()
  const { orderId } = await shop.order(2)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  const menu = page.getByRole('button', { name: 'Việc với Chi nhánh 1' })
  const more = page.getByRole('button', { name: 'Việc khác', exact: true })
  await expect(more).toBeVisible()
  await shot(page, '1-11-cua-hang', [more, menu])
  await act(page, 'Đổi ngành hàng')
  await shot(page, '1-19-nganh-hang', [
    page.getByRole('radio', { name: 'Tạp hóa, siêu thị nhỏ' }).locator('..'),
    page.getByRole('button', { name: 'Lưu ngành hàng' }),
  ])
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await act(page, 'Thêm logo')
  await page.getByLabel('Thêm ảnh').setInputFiles('preview/logo-mau.png')
  const save = page.getByRole('button', { name: 'Lưu logo' })
  await expect(page.getByText('Đổi ảnh')).toBeVisible()
  await shot(page, '1-12-logo', [page.getByText('Đổi ảnh'), save])
  await save.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await act(page, 'Sửa thông tin', 'Việc với Chi nhánh 1')
  await page.getByLabel('Địa chỉ').fill('12 Nguyễn Trãi, Quận 1, TP.HCM')
  await page.getByLabel('Số điện thoại').fill('0901 234 567')
  await page
    .getByLabel('Dòng cuối phiếu')
    .fill('Wi-Fi: taphoabalan, mật khẩu 12345678\nCảm ơn, hẹn gặp lại!')
  await shot(page, '1-13-thong-tin', [
    page.getByLabel('Địa chỉ'),
    page.getByLabel('Số điện thoại'),
    page.getByLabel('Dòng cuối phiếu'),
    page.getByRole('button', { name: 'Lưu chi nhánh' }),
  ])
  await page.getByRole('button', { name: 'Lưu chi nhánh' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await act(page, 'Người liên hệ')
  const person = page.getByRole('textbox', { name: 'Người liên hệ' })
  await person.fill('Bà Lan')
  await page.getByLabel('Số điện thoại').fill('0905 555 666')
  await shot(page, '1-26-nguoi-lien-he', [
    person,
    page.getByLabel('Số điện thoại'),
    page.getByRole('button', { name: 'Lưu liên hệ' }),
  ])
  await page.getByRole('button', { name: 'Lưu liên hệ' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/orders/${orderId}?store=${shop.store}`)
  await printSlip(page, 'In tạm tính')
  await page.setViewportSize({ width: 302, height: 560 })
  await expect(page.getByText('ĐT: 0901 234 567')).toBeVisible()
  await slipShot(page, '1-14-phieu')

  const { code } = await openWebShop(shop)
  const guest = await phonePage(browser)
  await guest.setViewportSize({ width: 390, height: 920 })
  await guest.goto(`http://localhost:5174/#shop=${code}`)
  const call = guest.getByRole('link', { name: /^Gọi/ })
  await expect(call).toBeVisible()
  await shot(guest, '1-15-khach-thay', [guest.locator('header img'), call])
})
