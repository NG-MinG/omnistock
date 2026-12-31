import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import {
  act,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  holdPrint,
  openForSale,
  type Shop,
  signIn,
  test,
} from './support'

type Log = { prints: { kind: string; part?: string; number: number; printedBy: string }[] }
const logOf = (shop: Shop & { at: string }) => shop.api<Log>('GET', `${shop.at}/prints`)

/** Tờ phiếu đang nằm trong hộp in. */
const paper = (page: Page) => page.locator('.slip-room')
async function printed(page: Page) {
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
}
async function closePrint(page: Page) {
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  await expect(paper(page)).toHaveCount(0)
}

test('in tạm tính hai lần rồi in phiếu thanh toán: bản sau có dấu in lại, sổ ghi đủ', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán In Phiếu')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const { session, orderId } = await shop.seat(2)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await expect(page.getByRole('button', { name: 'In tạm tính' })).toBeVisible()

  // Tự bấm in của trình duyệt thì không ra phiếu nào.
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('PHIẾU TẠM TÍNH')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })

  await holdPrint(page)
  await page.getByRole('button', { name: 'In tạm tính' }).click()
  await printed(page)
  await expect(paper(page)).toContainText('PHIẾU TẠM TÍNH, KHÔNG PHẢI HÓA ĐƠN')
  await expect(paper(page)).not.toContainText('IN LẠI')
  await closePrint(page)

  await holdPrint(page)
  await page.getByRole('button', { name: 'In lại lần 2' }).click()
  await printed(page)
  await expect(paper(page)).toContainText('BẢN IN LẠI, LẦN 2')
  await closePrint(page)

  await page.getByRole('button', { name: /^Thu 100\.000/ }).click()
  await page.getByLabel('Khách đưa').fill('100000')
  await page.getByRole('button', { name: /Đã nhận 100\.000/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/orders/${orderId}`)
  await expect(page.getByRole('button', { name: 'In phiếu thanh toán' })).toBeVisible()
  await holdPrint(page)
  await page.getByRole('button', { name: 'In phiếu thanh toán' }).click()
  await printed(page)
  await expect(paper(page)).toContainText('PHIẾU THANH TOÁN')
  await expect(paper(page)).toContainText('Tiền mặt')
  await expect(paper(page)).not.toContainText('Chưa thanh toán')

  const owner = await (
    await browser.newContext({ viewport: page.viewportSize(), baseURL: 'http://localhost:5173' })
  ).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop.id}/prints`)
  const rows = owner.getByRole('link', { name: 'Bàn 1' }).filter({ visible: true })
  await expect(rows).toHaveCount(3)
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)
  await choose(owner.getByRole('combobox', { name: 'Lần in' }), 'In lại')
  await expect(rows).toHaveCount(1)
  await expect(owner.getByText('Lần 2').filter({ visible: true })).toBeVisible()
  await rows.click()
  await owner.waitForURL(`**/orders/${orderId}**`)
  await owner.context().close()
})

test('chưa ghi được sổ thì không in; bấm lại không thành hai lần in', async ({ page }) => {
  const shop = await openForSale('Quán Rớt Mạng In')
  await hire(shop, 'CASHIER')
  const { session } = await shop.seat(1)
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await expect(page.getByRole('button', { name: 'In tạm tính' })).toBeVisible()
  await holdPrint(page)
  // Máy chủ đã ghi nhưng câu trả lời không về tới nơi.
  await page.route('**/prints/*', async (route) => {
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'In tạm tính' }).click()
  await expect(page.getByText('Chưa in được').first()).toBeVisible()
  await expect(page.locator('body[data-printed]')).toHaveCount(0)
  await page.unroute('**/prints/*')
  await page.getByRole('button', { name: /^In (tạm tính|lại)/ }).click()
  await printed(page)
  await expect(paper(page)).not.toContainText('IN LẠI')
  expect((await logOf(shop)).prints).toHaveLength(1)
})

test('phiếu bếp: in ở màn Bếp và in lại từ bill, không có giá', async ({ page }) => {
  const shop = await openForSale('Quán In Bếp')
  const { session } = await shop.seat(3)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/kitchen`)
  await expect(page.getByText('3× Phở bò').or(page.getByText('Phở bò')).first()).toBeVisible()
  await holdPrint(page)
  await page.getByRole('button', { name: 'In phiếu bếp, Bàn 1' }).click()
  await printed(page)
  await expect(paper(page)).toContainText('3×Phở bò')
  await expect(paper(page)).not.toContainText('₫')
  await closePrint(page)

  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await expect(page.getByRole('button', { name: 'In tạm tính' })).toBeVisible()
  await holdPrint(page)
  await act(page, 'In phiếu bếp')
  await page.getByRole('dialog').getByRole('button', { name: 'In phiếu bếp' }).click()
  await printed(page)
  await expect(paper(page)).toContainText('BẢN IN LẠI, LẦN 2')
  expect((await logOf(shop)).prints.map((p) => p.kind)).toEqual(['KITCHEN', 'KITCHEN'])
})

test('chủ quán đổi mẫu tạm tính; thu ngân in ra đúng mẫu, không vào được trang Phiếu in', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Đổi Mẫu')
  await hire(shop, 'CASHIER')
  const { session } = await shop.seat(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/prints?view=templates`)
  await page.getByRole('radio', { name: '58 mm' }).check()
  const preview = page.locator('section[aria-label="Xem trước Tạm tính"]')
  await expect(preview).toContainText('Nguyễn Thị Lan')
  await page.getByRole('button', { name: 'Tên người in', exact: true }).click()
  await page.getByRole('button', { name: 'Bỏ khối' }).click()
  await expect(preview).not.toContainText('Nguyễn Thị Lan')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await holdPrint(page)
  await page.getByRole('button', { name: 'In thử' }).click()
  await printed(page)
  await expect(paper(page)).toContainText('IN THỬ')
  await closePrint(page)
  expect((await logOf(shop)).prints).toHaveLength(0)
  await page.getByRole('button', { name: 'Lưu mẫu' }).click()
  await expect(page.getByText('Đã lưu mẫu tạm tính')).toBeVisible()

  const cashier = await (
    await browser.newContext({ viewport: page.viewportSize(), baseURL: 'http://localhost:5173' })
  ).newPage()
  await signIn(cashier, 'thu.ngan', `/shops/${shop.id}/tables/${session}`)
  await expect(cashier.getByRole('button', { name: 'In tạm tính' })).toBeVisible()
  await holdPrint(cashier)
  await cashier.getByRole('button', { name: 'In tạm tính' }).click()
  await printed(cashier)
  await expect(paper(cashier).locator('.slip-MM58')).toHaveCount(1)
  const [print] = (await logOf(shop)).prints
  await expect(paper(cashier)).not.toContainText(print?.printedBy ?? 'thiếu tên')
  await cashier.goto(`/shops/${shop.id}/prints`)
  await expect(cashier.getByText('Bạn không có quyền xem phần này')).toBeVisible()
  await cashier.context().close()
})

const block = (page: Page, name: string | RegExp) =>
  page
    .getByRole('region', { name: 'Các khối trên phiếu' })
    .getByRole('button', { name, expanded: false })
const names = (page: Page) =>
  page
    .getByRole('region', { name: 'Các khối trên phiếu' })
    .getByRole('listitem')
    .locator('[aria-expanded]')
    .allInnerTexts()
async function pick(page: Page, menu: string, item: string) {
  await page.getByRole('button', { name: menu, exact: true }).click()
  await page.getByRole('menuitem', { name: item, exact: true }).click()
}

test('soạn dòng chữ có biến, dời khối; phiếu in thật ra đúng bố cục và số tiền', async ({
  page,
}) => {
  const shop = await openForSale('Quán Tự Soạn')
  const { session, orderId } = await shop.seat(2)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/prints?view=templates`)
  const preview = page.locator('section[aria-label="Xem trước Tạm tính"]')

  await pick(page, 'Thêm khối', 'Dòng chữ')
  const text = page.getByRole('textbox', { name: 'Nội dung dòng chữ' })
  await expect(text).toBeFocused()
  await page.keyboard.type('Bàn , tổng  nhé')
  // Chèn vào giữa: con trỏ đứng ngay sau "Bàn ".
  for (let i = 0; i < ', tổng  nhé'.length; i++) await page.keyboard.press('ArrowLeft')
  await pick(page, 'Chèn biến', 'Tên đơn')
  await expect(text).toHaveText('Bàn Tên đơn, tổng  nhé')
  await expect(text).toBeFocused()
  for (let i = 0; i < ', tổng '.length; i++) await page.keyboard.press('ArrowRight')
  await pick(page, 'Chèn biến', 'Tổng tiền')
  await expect(preview).toContainText(/Bàn Bàn 5, tổng 310\.500\s₫ nhé/)

  // Xóa một lần là mất cả biến.
  await page.keyboard.press('Backspace')
  await expect(text).toHaveText('Bàn Tên đơn, tổng  nhé')
  await pick(page, 'Chèn biến', 'Tổng tiền')
  await page.getByRole('button', { name: 'Căn phải' }).click()
  await page.getByRole('radio', { name: 'To', exact: true }).check()

  // Dời lên đầu chỉ bằng bàn phím.
  const grip = page.getByRole('button', { name: /^Dời Bàn/ })
  await grip.focus()
  for (let i = 0; i < 13; i++) await page.keyboard.press('ArrowUp')
  await expect(grip).toBeFocused()
  expect((await names(page))[0]).toContain('Bàn [Tên đơn], tổng [Tổng tiền] nhé')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Phần tiền không đổi thứ tự với nhau được.
  await block(page, /^Giảm giá, tổng tiền/).click()
  await expect(page.getByRole('button', { name: 'Lên', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Bỏ khối' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Lưu mẫu' }).click()
  await expect(page.getByText('Đã lưu mẫu tạm tính')).toBeVisible()
  // Lưu lần nữa ngay tại chỗ, không bị coi là người khác vừa sửa.
  await page.getByRole('radio', { name: '58 mm' }).check()
  await page.getByRole('button', { name: 'Lưu mẫu' }).click()
  await expect(page.getByRole('button', { name: 'Lưu mẫu' })).toBeDisabled()
  await expect(page.getByText('Người khác vừa sửa')).toHaveCount(0)

  const { total } = await shop.api<{ total: number }>('GET', `${shop.at}/orders/${orderId}`)
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await expect(page.getByRole('button', { name: 'In tạm tính' })).toBeVisible()
  await holdPrint(page)
  await page.getByRole('button', { name: 'In tạm tính' }).click()
  await printed(page)
  const first = paper(page).locator('[data-block="0"]')
  await expect(first).toHaveText(
    new RegExp(`^Bàn Bàn 1, tổng ${total.toLocaleString('vi-VN').replaceAll('.', '\\.')}\\s₫ nhé$`),
  )
  await expect(paper(page)).toContainText('Chưa thanh toán')
})

test('khách lẻ thì dòng có tên khách không in; đổi loại phiếu khi chưa lưu thì hỏi', async ({
  page,
}) => {
  const shop = await openForSale('Quán Khách Lẻ')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/prints?view=templates`)
  const preview = page.locator('section[aria-label="Xem trước Tạm tính"]')
  await pick(page, 'Thêm khối', 'Dòng chữ')
  await page.keyboard.type('Cảm ơn ')
  await pick(page, 'Chèn biến', 'Tên khách')
  await expect(preview).toContainText('Cảm ơn Chị Hạnh')
  const narrow = (page.viewportSize()?.width ?? 0) < 1024
  if (narrow) await page.getByRole('button', { name: 'Xem trước' }).click()
  await choose(page.getByRole('combobox', { name: 'Dữ liệu mẫu' }), 'Khách lẻ')
  await expect(preview).not.toContainText('Cảm ơn')
  await expect(preview).not.toContainText('undefined')

  // Bấm vào tờ phiếu thì mở đúng khối đó.
  await preview.getByText('PHIẾU TẠM TÍNH').click()
  await expect(page.getByRole('button', { name: /^Tên phiếu/, expanded: true })).toBeVisible()

  await choose(page.getByRole('combobox', { name: 'Loại phiếu' }), 'Báo giá')
  await page.getByRole('button', { name: 'Ở lại' }).click()
  await expect(page.getByRole('combobox', { name: 'Loại phiếu' })).toContainText('Tạm tính')
  await choose(page.getByRole('combobox', { name: 'Loại phiếu' }), 'Báo giá')
  await page.getByRole('button', { name: 'Bỏ thay đổi' }).click()
  await expect(page.getByRole('combobox', { name: 'Loại phiếu' })).toContainText('Báo giá')
})

test('mẫu có sẵn, về mặc định, kéo khối, chép sang cửa hàng khác', async ({ page }) => {
  const shop = await openForSale('Quán Hai Nơi')
  const other = randomUUID()
  await shop.api('PUT', `/stores/${other}`, { name: 'Chi nhánh Hai' })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/prints?view=templates&store=${shop.store}`)
  await expect(block(page, /^Tên quán/)).toBeVisible()
  const standard = await names(page)

  // Kéo khối đầu xuống dưới khối thứ ba.
  const grip = await page.getByRole('button', { name: 'Dời Logo' }).boundingBox()
  const third = await page.getByRole('listitem').filter({ hasText: 'Địa chỉ' }).boundingBox()
  if (!grip || !third) throw new Error('Không thấy khối để kéo')
  await page.mouse.move(grip.x + 10, grip.y + 10)
  await page.mouse.down()
  await page.mouse.move(grip.x + 10, third.y + third.height - 2, { steps: 12 })
  await page.mouse.up()
  expect((await names(page))[2]).toContain('Logo')

  await pick(page, 'Việc khác với mẫu', 'Về mặc định')
  await page.getByRole('button', { name: 'Bỏ thay đổi' }).click()
  await expect.poll(() => names(page)).toEqual(standard)
  await expect(page.getByRole('button', { name: 'Lưu mẫu' })).toBeDisabled()

  await pick(page, 'Việc khác với mẫu', 'Dùng mẫu Có lời cảm ơn')
  await expect(page.locator('section[aria-label="Xem trước Tạm tính"]')).toContainText(
    'Quán Hai Nơi cảm ơn quý khách',
  )
  await pick(page, 'Việc khác với mẫu', 'Chép sang cửa hàng khác')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('của Chi nhánh Hai sẽ bị thay')
  await dialog.getByRole('button', { name: 'Chép mẫu' }).click()
  await expect(dialog).toHaveCount(0)
  type Templates = { kind: string; layout: { type: string; text?: string }[] }[]
  const there = await shop.api<Templates>('GET', `/stores/${other}/print-templates`)
  const bill = there.find((t) => t.kind === 'BILL')
  expect(bill?.layout.at(-2)?.text).toBe('{{shop.name}} cảm ơn quý khách')
})

test('quản lý không đưa số tài khoản lên phiếu được, máy chủ nói rõ vì sao', async ({ page }) => {
  const shop = await openForSale('Quán Số Lạ')
  await hire(shop, 'MANAGER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/prints?view=templates`)
  await pick(page, 'Thêm khối', 'Dòng chữ')
  await page.keyboard.type('CK 0123 456 789')
  await page.getByRole('button', { name: 'Lưu mẫu' }).click()
  await expect(page.getByText('chỉ chủ quán lưu được')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Nội dung dòng chữ' })).toHaveText(
    'CK 0123 456 789',
  )
})

test('mọi biến máy chủ cho chèn đều có giá trị trên phiếu mẫu', async ({ page }) => {
  const shop = await openForSale('Quán Đủ Biến')
  const [now] = await shop.api<{ version: number }[]>('GET', '/stores')
  await shop.api('PUT', `/stores/${shop.store}`, {
    name: 'Chi nhánh 1',
    version: now?.version,
    address: '12 Lê Lợi, Quận 1',
    phone: '02838221234',
  })
  type Template = {
    kind: string
    paper: string
    layout: object[]
    variables: string[]
    version: number
  }
  const templates = await shop.api<Template[]>('GET', `/stores/${shop.store}/print-templates`)
  const own = templates.filter((t) => t.layout.length > 0)
  expect(own.map((t) => t.kind).sort()).toEqual(['BILL', 'DELIVERY', 'QUOTE', 'RECEIPT'])
  const lines = (t: Template) =>
    Array.from({ length: Math.ceil(t.variables.length / 2) }, (_, i) =>
      t.variables.slice(i * 2, i * 2 + 2),
    )
  for (const t of own) {
    const texts = lines(t).map((keys, i) => ({
      type: 'TEXT',
      text: `Dòng ${i + 1}: ${keys.map((k) => `{{${k}}}`).join(' và ')}`,
    }))
    await shop.api('PUT', `/stores/${shop.store}/print-templates/${t.kind}`, {
      paper: t.paper,
      hidden: [],
      layout: [...t.layout, ...texts],
      version: t.version,
    })
  }
  await signIn(page, 'chu.quan', `/shops/${shop.id}/prints?view=templates`)
  const names = { BILL: 'Tạm tính', RECEIPT: 'Thanh toán', DELIVERY: 'Giao hàng', QUOTE: 'Báo giá' }
  for (const t of own) {
    const name = names[t.kind as keyof typeof names]
    const kinds = page.getByRole('combobox', { name: 'Loại phiếu' })
    await expect(kinds).toBeVisible()
    if (!(await kinds.innerText()).includes(name)) await choose(kinds, name)
    const preview = page.locator(`section[aria-label="Xem trước ${name}"]`)
    for (let i = 1; i <= lines(t).length; i++) await expect(preview).toContainText(`Dòng ${i}: `)
    await expect(preview).not.toContainText('{{')
    await expect(preview).not.toContainText(/undefined|null|NaN/)
  }
})
