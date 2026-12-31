import { randomUUID } from 'node:crypto'
import { call, expect, newTaxCode, signIn, test } from '../e2e/support'
import { shot } from './shots'

const OWNER = 'chu.quan@omnistock.localhost'
type Code = { code: string }

/** Đưa cửa hàng tới bước thứ mấy: 0 chưa có chủ, 1 có chủ, 2 có hàng, 3 mở ca, 4 bán được. */
async function shopAt(agency: string, name: string, step: number) {
  const id = randomUUID()
  const { code } = await call<Code>('chu.quan', 'PUT', `/partner/shops/${id}`, agency, {
    name,
    taxCode: newTaxCode(),
    ownerEmail: OWNER,
    storeName: 'Chi nhánh 1',
    contact: { person: 'Bà Lan', phone: '0905 555 666', address: '12 Nguyễn Trãi, Quận 1' },
  })
  const api = <T>(method: string, path: string, body?: unknown) =>
    call<T>('chu.quan', method, path, id, body)
  if (step < 1) return
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code })
  if (step < 2) return
  const [category, item, drawer, order] = [1, 2, 3, 4].map(() => randomUUID())
  await api('PUT', `/menu/categories/${category}`, { name: 'Gia dụng', position: 0, active: true })
  await api('PUT', `/menu/items/${item}`, {
    categoryId: category,
    name: 'Nước rửa chén',
    price: 50_000,
    position: 0,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'chai', barcodes: [] },
  })
  if (step < 3) return
  const [store] = await api<{ id: string }[]>('GET', '/stores')
  const at = `/stores/${store?.id}`
  await api('PUT', `${at}/drawers/${drawer}`, { name: 'Quầy', active: true })
  await api('PUT', `${at}/shifts/${randomUUID()}`, { drawerId: drawer, openingCash: 0 })
  if (step < 4) return
  await api('PUT', `${at}/takeaways/${order}`, {
    lines: [{ itemId: item, optionIds: [], quantity: 1 }],
  })
  await api('PUT', `${at}/orders/${order}/payments/${randomUUID()}`, {
    amount: 50_000,
    tendered: 50_000,
  })
  await api('PUT', `${at}/takeaways/${order}/handed-over`)
}

test('đại lý mở cửa hàng và theo dõi', async ({ page }) => {
  const agency = randomUUID()
  const { code } = await call<Code>('van.hanh', 'PUT', `/platform/partners/${agency}`, undefined, {
    name: 'Đại lý Sao Mai',
    taxCode: newTaxCode(),
    ownerEmail: OWNER,
  })
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code })
  await shopAt(agency, 'Tạp hóa Bờ Hồ', 4)
  await shopAt(agency, 'Mỹ phẩm Mây', 3)
  await shopAt(agency, 'Phụ kiện Cô Ba', 2)
  await shopAt(agency, 'Điện máy Hương', 1)
  await shopAt(agency, 'Tạp hóa Bà Lan', 0)

  await signIn(page, 'chu.quan', `/shops/${agency}/managed-shops`)
  const open = page.getByRole('button', { name: 'Mở cửa hàng' })
  const more = page.getByRole('button', { name: 'Việc với Tạp hóa Bà Lan' })
  await expect(more).toBeVisible()
  await call('chu.quan', 'PUT', `/partner/templates/${randomUUID()}`, agency, {
    id: randomUUID(),
    name: 'Tạp hóa khu phố',
    line: 'GROCERY',
    active: true,
    content: {
      groups: [
        {
          name: 'Gia dụng',
          items: [
            { name: 'Nước rửa chén', price: 50_000, unit: 'chai' },
            { name: 'Khăn giấy hộp', price: 45_000, unit: 'hộp' },
          ],
        },
        { name: 'Đồ uống', items: [{ name: 'Nước suối', price: 10_000, unit: 'chai' }] },
      ],
      levels: [],
    },
  })
  const first = page.getByRole('listitem').filter({ hasText: 'Tạp hóa Bờ Hồ' })
  await shot(page, '14-1-danh-sach', [
    open,
    page.getByLabel('Tìm cửa hàng'),
    first.getByText('4/4 bước').locator('..'),
    more,
  ])

  await open.click()
  const template = page.getByRole('combobox', { name: 'Mẫu cửa hàng' })
  await template.click()
  await page.getByRole('option', { name: /Tạp hóa khu phố/ }).click()
  await page.getByLabel('Tên cửa hàng').fill('Tạp hóa Vĩnh Khánh')
  await page.getByLabel('Mã số thuế').fill(newTaxCode())
  await page.getByLabel('Email chủ cửa hàng').fill('chi.hanh@gmail.com')
  await page.getByLabel('Tên chi nhánh đầu tiên').fill('Quận 4')
  const submit = page.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' })
  const usual = page.viewportSize() ?? { width: 1240, height: 800 }
  await page.setViewportSize({ ...usual, height: 1340 })
  await shot(page, '14-2-mo-quan', [
    template,
    page.getByLabel('Tên cửa hàng'),
    page.getByLabel('Mã số thuế'),
    page.getByLabel('Email chủ cửa hàng'),
    page.getByLabel('Tên chi nhánh đầu tiên'),
    submit,
  ])
  await page.setViewportSize(usual)
  await submit.click()
  const link = page.getByLabel('Liên kết mời')
  await expect(link).toBeVisible()
  await shot(page, '14-3-lien-ket', [link, page.getByRole('button', { name: 'Chép' })])
  await page.getByRole('button', { name: 'Xong' }).click()

  await more.click()
  await page.getByRole('menuitem', { name: 'Tạo lại lời mời' }).click()
  await page.getByLabel('Email chủ cửa hàng').fill('ba.lan@gmail.com')
  await shot(page, '14-4-tao-lai', [
    page.getByLabel('Email chủ cửa hàng'),
    page.getByRole('button', { name: 'Tạo lời mời' }),
  ])
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Mỹ phẩm Mây', exact: true }).click()
  const sheet = page.getByRole('dialog')
  const note = sheet.getByLabel('Ghi chú mới')
  await note.fill('Đã gọi, thu ngân chưa biết đóng ca')
  await sheet.getByRole('button', { name: 'Lưu ghi chú' }).click()
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Đã gọi' })).toBeVisible()
  await page.setViewportSize({ ...usual, height: 1120 })
  await note.fill('Hẹn qua chỉ lại cách đóng ca')
  const later = sheet.getByRole('switch', { name: 'Hẹn gọi lại' })
  await later.click()
  await shot(page, '14-10-chi-tiet', [
    sheet.getByRole('link', { name: '0905 555 666' }),
    sheet.getByText('Bán đơn đầu tiên').locator('..'),
    note,
    later,
  ])

  await page.setViewportSize(usual)
  await page.goto(`/shops/${agency}/shop-templates`)
  await page.getByRole('button', { name: 'Tạp hóa khu phố' }).click()
  const paste = page.getByRole('button', { name: 'Dán bảng' })
  await expect(paste).toBeVisible()
  await page.setViewportSize({ ...usual, height: 860 })
  await shot(page, '14-9-mau-quan', [
    page.getByRole('textbox', { name: 'Tên mẫu' }),
    paste,
    page.getByLabel('Giá của Nước rửa chén'),
    page.getByRole('group', { name: 'Kiểu cửa hàng' }),
  ])
})

test('vận hành mở đại lý', async ({ page }) => {
  await signIn(page, 'van.hanh', '/platform')
  await page.getByRole('link', { name: 'Mở đại lý' }).click()
  await page.getByLabel('Tên đại lý').fill('Đại lý Sao Mai')
  await page.getByLabel('Mã số thuế').fill(newTaxCode())
  await page.getByLabel('Email người phụ trách').fill('anh.tuan@saomai.vn')
  await shot(page, '14-5-mo-dai-ly', [
    page.getByLabel('Tên đại lý'),
    page.getByLabel('Mã số thuế'),
    page.getByLabel('Email người phụ trách'),
    page.getByRole('button', { name: 'Mở đại lý và tạo lời mời' }),
  ])
})

/** Cửa hàng của một đại lý: người đại lý là `van.hanh`, chủ là `chu.quan`. */
async function helpedShop() {
  const [agency, shop] = [randomUUID(), randomUUID()]
  const agent = await call<Code>('van.hanh', 'PUT', `/platform/partners/${agency}`, undefined, {
    name: 'Đại lý Sao Mai',
    taxCode: newTaxCode(),
    ownerEmail: 'van.hanh@omnistock.localhost',
  })
  await call('van.hanh', 'POST', '/invitations/accept', undefined, { code: agent.code })
  const owner = await call<Code>('van.hanh', 'PUT', `/partner/shops/${shop}`, agency, {
    name: 'Tạp hóa Bờ Hồ',
    taxCode: newTaxCode(),
    ownerEmail: OWNER,
    storeName: 'Chi nhánh 1',
  })
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code: owner.code })
  const api = <T>(method: string, path: string, body?: unknown) =>
    call<T>('chu.quan', method, path, shop, body)
  const category = randomUUID()
  await api('PUT', `/menu/categories/${category}`, { name: 'Gia dụng', position: 0, active: true })
  for (const [name, price] of [
    ['Nước rửa chén', 50_000],
    ['Khăn giấy hộp', 45_000],
    ['Nước suối', 5_000],
  ] as const) {
    await api('PUT', `/menu/items/${randomUUID()}`, {
      categoryId: category,
      name,
      price,
      position: 0,
      active: true,
      optionGroupIds: [],
      goods: { unit: 'cái', barcodes: [] },
    })
  }
  return { agency, shop, api }
}

const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  })

test('chủ cửa hàng xem gói, cho đại lý vào xem', async ({ page, browser }) => {
  const { agency, shop } = await helpedShop()
  await call('van.hanh', 'PUT', `/platform/tenants/${shop}/plan-terms/${randomUUID()}`, undefined, {
    planName: 'Gói năm, 3 cửa hàng',
    endsOn: inDays(10),
    maxStores: 3,
    maxStaff: 20,
    paidAmount: 4_800_000,
  })
  await signIn(page, 'chu.quan', `/shops/${shop}/stores`)
  const allow = page.getByRole('button', { name: 'Cho xem' })
  const paid = page.getByRole('button', { name: 'Đã đóng' })
  await expect(allow).toBeVisible()
  await expect(paid).toBeVisible()
  await shot(page, '1-20-goi-ho-tro', [
    page.getByText(/^Gói Omnistock còn tới/),
    page.getByText('1/3 chi nhánh').locator('..'),
    paid,
    allow,
  ])
  await allow.click()
  const dialog = page.getByRole('dialog')
  const send = dialog.getByRole('button', { name: 'Cho xem' })
  await shot(page, '1-21-cho-xem', [dialog.getByRole('group', { name: 'Trong bao lâu' }), send])
  await send.click()
  await expect(page.getByText(/^Đang xem được tới/)).toBeVisible()

  const agent = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(agent, 'van.hanh', `/shops/${agency}/managed-shops`)
  const enter = agent.getByRole('button', { name: 'Vào xem Tạp hóa Bờ Hồ' })
  await expect(enter).toBeVisible()
  await shot(agent, '14-6-vao-xem', [enter])
  await enter.click()
  const bar = agent.getByText(/^Đang vào xem để hỗ trợ/)
  await expect(bar).toBeVisible()
  await expect(agent.getByText('Nước rửa chén')).toBeVisible()
  await shot(agent, '14-7-dang-xem', [bar, agent.getByRole('link', { name: 'Chi nhánh' }).first()])
  await agent.goto(`/shops/${shop}/stores`)
  await expect(agent.getByText('Chi nhánh 1')).toBeVisible()
  await agent.context().close()

  await page.reload()
  await page.getByRole('button', { name: 'Các lần đại lý vào xem' }).click()
  await expect(dialog).toContainText('van.hanh')
  await shot(page, '1-22-da-xem', [dialog.getByRole('listitem').first()])
  await page.keyboard.press('Escape')
})

test('vận hành ghi gói cước', async ({ page }) => {
  const shop = randomUUID()
  const tag = newTaxCode()
  await call('van.hanh', 'PUT', `/platform/tenants/${shop}`, undefined, {
    name: 'Điện máy Hương',
    taxCode: tag,
    ownerEmail: OWNER,
    storeName: 'Chi nhánh 1',
  })
  await call('van.hanh', 'PUT', `/platform/tenants/${shop}/plan-terms/${randomUUID()}`, undefined, {
    planName: 'Dùng thử',
    endsOn: inDays(5),
    maxStores: 1,
    paidAmount: 0,
  })
  await signIn(page, 'van.hanh', '/platform')
  await page.getByLabel('Tên, mã số thuế').fill(tag)
  await page
    .getByRole('row', { name: new RegExp(tag) })
    .getByRole('button', { name: 'Việc với Điện máy Hương' })
    .click()
  await page.getByRole('menuitem', { name: 'Gói cước' }).click()
  await page.getByLabel('Tên gói').fill('Gói năm, 3 cửa hàng')
  await page.getByLabel('Số tiền đã thu').fill('4800000')
  await page.getByRole('button', { name: '12 tháng' }).click()
  await page.getByLabel('Số chi nhánh').fill('3')
  await shot(page, '8-1-goi-cuoc', [
    page.getByLabel('Tên gói'),
    page.getByLabel('Số tiền đã thu'),
    page.getByRole('button', { name: '12 tháng' }).locator('..'),
    page.getByRole('button', { name: 'Ghi lần đóng tiền' }),
  ])
  await page.getByRole('button', { name: 'Ghi lần đóng tiền' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Việc với Điện máy Hương' }).click()
  await page.getByRole('menuitem', { name: 'Gói cước' }).click()
  const cancel = page.getByRole('button', { name: /^Hủy lần đóng 4\.800\.000/ })
  await cancel.click()
  await page.getByLabel('Lý do').fill('Ghi nhầm cửa hàng')
  await shot(page, '8-2-huy-goi', [
    page.getByLabel('Lý do'),
    page.getByRole('button', { name: /^Hủy 4\.800\.000/ }),
  ])
})

test('hoa hồng đại lý', async ({ page, browser }) => {
  const { agency, shop } = await helpedShop()
  await signIn(page, 'van.hanh', '/platform')
  await page.getByLabel('Tên, mã số thuế').fill('Sao Mai')
  const work = page.getByRole('button', { name: 'Việc với Đại lý Sao Mai' }).first()
  await work.click()
  await page.getByRole('menuitem', { name: 'Mức hoa hồng' }).click()
  const percent = page.getByLabel('Phần trăm tiền cửa hàng đóng')
  await percent.fill('20')
  await shot(page, '8-3-muc-hoa-hong', [percent, page.getByRole('button', { name: 'Lưu mức' })])
  await page.getByRole('button', { name: 'Lưu mức' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Có thể còn đại lý cùng tên từ lần chụp trước: đặt đúng mức cho đại lý của lần này.
  await call('van.hanh', 'PUT', `/platform/partners/${agency}/commission-rate`, undefined, {
    percent: 20,
  })
  await call('van.hanh', 'PUT', `/platform/tenants/${shop}/plan-terms/${randomUUID()}`, undefined, {
    planName: 'Gói năm',
    endsOn: inDays(365),
    paidAmount: 4_800_000,
  })

  const agent = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(agent, 'van.hanh', `/shops/${agency}/commissions`)
  await expect(agent.getByText('Tạp hóa Bờ Hồ')).toBeVisible()
  await shot(agent, '14-8-hoa-hong', [
    agent.getByText('Chờ Omnistock trả').locator('..'),
    agent.getByText('Chưa tới hạn').first().locator('..'),
    agent.getByText('Đang giữ').first().locator('..'),
    agent.getByText(/^20% của/),
  ])
  await agent.context().close()

  // Phải qua 45 ngày mới có khoản tới hạn, nên số ở hộp này là số mẫu.
  await page.route('**/partners/*/commissions', async (route) => {
    const real = await route.fetch()
    await route.fulfill({ response: real, json: { ...(await real.json()), payable: 960_000 } })
  })
  await work.click()
  await page.getByRole('menuitem', { name: 'Trả hoa hồng' }).click()
  await page.getByLabel('Mã giao dịch').fill('FT26358123456')
  await shot(page, '8-4-tra-hoa-hong', [
    page.getByRole('heading', { name: /^Trả 960\.000/ }),
    page.getByLabel('Mã giao dịch'),
    page.getByRole('button', { name: /^Ghi đã trả/ }),
  ])
})
