import type { Browser } from '@playwright/test'
import {
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  openForSale,
  type Shop,
  signIn,
  test,
} from './support'

const ORDERING = 'http://localhost:5174'

const codeOf = async (shop: Shop & { at: string; table: string }) =>
  (await shop.api<{ code: string }>('PUT', `${shop.at}/tables/${shop.table}/qr-code`, {})).code

/** Một điện thoại khác: ngữ cảnh riêng nên khóa riêng. Hỏng nếu trang vi phạm CSP. */
async function phone(browser: Browser, code: string) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } })
  const page = await context.newPage()
  page.on('pageerror', (e) => {
    throw e
  })
  page.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) throw new Error(m.text())
  })
  await page.goto(`${ORDERING}/#${code}`)
  return page
}

test('khách quét QR: lượt đầu chờ xác nhận, lượt sau thẳng bếp, xin tính tiền', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Quét Mã')
  const group = crypto.randomUUID()
  await shop.api('PUT', `/menu/option-groups/${group}`, {
    name: 'Cỡ ly',
    minSelect: 1,
    maxSelect: 1,
    options: [
      { id: crypto.randomUUID(), name: 'Nhỏ', price: 0 },
      { id: crypto.randomUUID(), name: 'Lớn', price: 5000 },
    ],
  })
  const drink = await shop.addItem('Trà đào', 20_000)
  await shop.api('PUT', `/menu/items/${crypto.randomUUID()}`, {
    ...drink.body,
    name: 'Trà sữa',
    optionGroupIds: [group],
  })
  const guest = await phone(browser, await codeOf(shop))
  await expect(guest.getByRole('heading', { name: 'Bàn 1' })).toBeVisible()
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await guest.getByRole('button', { name: 'Thêm Phở bò' }).click()
  await guest.getByLabel('Tìm món').fill('tra sua')
  await guest.getByRole('button', { name: 'Thêm Trà sữa' }).click()
  await guest.getByRole('button', { name: /Thêm món/ }).click()
  await expect(guest.getByRole('alert')).toHaveText('Cỡ ly: chọn ít nhất 1')
  await guest.getByRole('radio', { name: /Lớn/ }).check()
  await expectAccessible(guest)
  await guest.getByRole('button', { name: /Thêm món, 25\.000/ }).click()
  // Điện thoại tự tải lại trang khi khách chuyển ứng dụng: món đang chọn phải còn.
  await guest.reload()
  await guest.getByRole('button', { name: /Xem 2 món đã chọn, 75\.000/ }).click()
  await guest.getByLabel('Ghi chú cho Phở bò').fill('không hành')
  await expect(guest.getByText('Lượt gọi đầu cần nhân viên xác nhận')).toBeVisible()
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await guest.getByRole('button', { name: 'Gửi cho quán' }).dblclick()
  await expect(guest.getByText('Đã gửi, chờ nhân viên xác nhận')).toBeVisible()
  await expectAccessible(guest)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  const waiting = page.getByRole('region', { name: 'Khách đang chờ' })
  await expect(waiting.getByText('Ghi chú: không hành')).toBeVisible()
  await expect(waiting.getByText('Bàn chưa mở')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await waiting.getByRole('button', { name: 'Mở bàn, gửi bếp Bàn 1' }).click()
  await expect(waiting).toHaveCount(0)
  await expectFilter(page, 'Có khách', 1)

  await expect(guest.getByText('Chờ bếp')).toHaveCount(2, { timeout: 10_000 })
  await guest.getByRole('button', { name: 'Gọi thêm Phở bò' }).click()
  await guest.getByRole('button', { name: /Xem 1 món/ }).click()
  await page.goto(`/shops/${shop.id}/kitchen`)
  await expect(page.getByText('1× Phở bò')).toHaveCount(1)
  await guest.getByRole('button', { name: 'Gửi bếp' }).click()
  await expect(page.getByText('1× Phở bò')).toHaveCount(2, { timeout: 2_000 })
  await expect(guest.getByText('Chờ bếp')).toHaveCount(3)
  await expect(guest.getByText('125.000')).toBeVisible()

  await guest.getByRole('button', { name: 'Xin tính tiền' }).click()
  await expect(guest.getByRole('button', { name: 'Đã báo, chờ chút' })).toBeDisabled()
  await expectAccessible(guest)
  await page.goto(`/shops/${shop.id}/tables`)
  await expect(page.getByText('Xin tính tiền')).toBeVisible()
  await page.getByRole('button', { name: /^Bàn 1/ }).click()
  await expect(page.getByText('Khách đang chờ: Bàn 1')).toBeVisible()
  await page.getByRole('link', { name: 'Xem ở sơ đồ bàn' }).click()
  await page.getByRole('button', { name: 'Đã tới Bàn 1' }).click()
  await expect(page.getByRole('region', { name: 'Khách đang chờ' })).toHaveCount(0)
  await expect(guest.getByRole('button', { name: 'Xin tính tiền' })).toBeEnabled({
    timeout: 10_000,
  })

  // Tải lại trang vẫn là điện thoại đó; điện thoại khác cùng bàn không thấy món của bàn.
  await guest.reload()
  await expect(guest.getByRole('button', { name: 'Đã gọi (3)' })).toBeVisible()
  const friend = await phone(browser, await codeOf(shop))
  await friend.getByRole('button', { name: 'Đã gọi' }).click()
  await expect(friend.getByText('Bạn chưa gọi món từ điện thoại này')).toBeVisible()
  await expect(friend.getByText('125.000')).toHaveCount(0)
  await guest.context().close()
  await friend.context().close()
})

test('khách mất mạng lúc gửi thì bấm lại không thành hai lượt; quán không nhận thì báo rõ', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Mạng Yếu')
  const guest = await phone(browser, await codeOf(shop))
  await guest.getByRole('button', { name: 'Thêm Phở bò' }).click()
  await guest.getByRole('button', { name: /Xem 1 món/ }).click()
  await guest.route(
    '**/rounds/*',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await guest.getByRole('button', { name: 'Gửi cho quán' }).click()
  await expect(guest.getByText('Không kết nối được')).toBeVisible()
  await guest.getByRole('button', { name: 'Gửi cho quán' }).click()
  await expect(guest.getByText('Đã gửi, chờ nhân viên xác nhận')).toBeVisible()

  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await expect(page.getByRole('button', { name: /^Không nhận/ })).toHaveCount(1)
  await page.getByRole('button', { name: 'Không nhận Bàn 1' }).click()
  await expect(guest.getByText('Quán chưa nhận lượt gọi này')).toBeVisible({ timeout: 10_000 })
  await guest.context().close()
})

test('món tắt ở Khách quét QR: khách không thấy, nhân viên vẫn bán', async ({ page, browser }) => {
  const shop = await openForSale('Quán Rượu')
  await shop.addItem('Rượu mạnh', 500_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/channels?view=prices`)
  await choose(page.getByRole('combobox', { name: 'Kênh' }), 'Khách quét QR')
  const listed = page.getByRole('switch', { name: 'Bán Rượu mạnh: Khách quét QR' })
  await listed.click()
  await expect(listed).not.toBeChecked()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  const guest = await phone(browser, await codeOf(shop))
  await expect(guest.getByRole('button', { name: 'Thêm Phở bò' })).toBeVisible()
  await expect(guest.getByText('Rượu mạnh')).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/takeaway`)
  await expect(page.getByRole('button', { name: /^Rượu mạnh/ })).toBeVisible()
})

test('màn rộng: xem kỹ món, chọn số phần, ghi chú, gửi từ giỏ mở sẵn', async ({ browser }) => {
  const shop = await openForSale('Quán Máy Bảng')
  const guest = await phone(browser, await codeOf(shop))
  await guest.setViewportSize({ width: 1280, height: 800 })
  const cart = guest.getByRole('complementary', { name: 'Món sắp gọi' })
  await expect(cart.getByText('Chưa chọn món nào.')).toBeVisible()
  await guest.getByRole('button', { name: /^Phở bò/ }).click()
  const dish = guest.getByRole('dialog', { name: 'Phở bò' })
  await dish.getByRole('button', { name: 'Thêm Phở bò' }).click()
  await dish.getByLabel('Ghi chú cho Phở bò').fill('ít bánh')
  await expectAccessible(guest)
  await dish.getByRole('button', { name: /Thêm món, 100\.000/ }).click()
  await expect(dish).toHaveCount(0)
  await expect(cart.getByLabel('Ghi chú cho Phở bò')).toHaveValue('ít bánh')
  // Bớt ngay trên thẻ món thì giỏ đổi theo.
  await guest.getByRole('main').getByRole('button', { name: 'Bớt Phở bò' }).click()
  await expect(cart.getByText('50.000')).toHaveCount(2)
  // Gõ thẳng số trên thẻ món.
  const typed = guest.getByRole('main').getByLabel('Số lượng Phở bò')
  await typed.fill('12')
  await typed.press('Enter')
  await expect(cart.getByLabel('Số lượng Phở bò')).toHaveValue('12')
  await cart.getByLabel('Số lượng Phở bò').fill('1')
  await expect(cart.getByText('50.000')).toHaveCount(2)
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await cart.getByRole('button', { name: 'Gửi cho quán' }).click()
  await expect(guest.getByText('Ghi chú: ít bánh')).toBeVisible()
  await expect(cart.getByText('Chưa chọn món nào.')).toBeVisible()
  await guest.context().close()
})

test('tạo, in và đổi mã QR; mã cũ báo không dùng được', async ({ page, browser }) => {
  const shop = await openForSale('Quán In Mã')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables?view=arrange`)
  await page.getByRole('button', { name: 'Mã QR' }).click()
  await expect(page.getByText('chưa có mã')).toBeVisible()
  await page.getByRole('button', { name: 'Tạo 1 mã' }).click()
  await page.evaluate(() => {
    window.print = () => document.body.setAttribute('data-printed', 'yes')
  })
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'In 1 mã' }).click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('img', { name: 'Mã gọi món Bàn 1' })).toBeVisible()
  await expect(page.getByText('Trang đúng: localhost:5174')).toBeVisible()
  await page.setViewportSize({ width: 794, height: 1123 }) // khổ A4
  await expectNoSidewaysScroll(page)
  const card = await page.getByRole('listitem').boundingBox()
  expect(card?.width).toBeGreaterThan(300)
  await expect(page.getByRole('button')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })

  const codes = await shop.api<{ code: string }[]>('GET', `${shop.at}/table-codes`)
  const guest = await phone(browser, codes[0]?.code ?? '')
  await expect(guest.getByRole('heading', { name: 'Bàn 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Đổi mã Bàn 1' }).click()
  await expectAccessible(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Đổi mã Bàn 1' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(guest.getByRole('heading', { name: 'Mã này không dùng được nữa' })).toBeVisible({
    timeout: 10_000,
  })
  await expectAccessible(guest)
  await guest.goto(`${ORDERING}/`)
  await expect(guest.getByRole('heading', { name: 'Quét mã QR ở bàn' })).toBeVisible()
  await guest.context().close()
})

test('tên món và ghi chú chứa mã độc chỉ hiện thành chữ', async ({ page, browser }) => {
  const evil = '<img src=x onerror=alert(1)>'
  const shop = await openForSale('Quán Chữ Lạ')
  await shop.addItem(evil, 10_000)
  const guest = await phone(browser, await codeOf(shop))
  await guest.getByRole('button', { name: `Thêm ${evil}` }).click()
  await guest.getByRole('button', { name: /Xem 1 món/ }).click()
  await guest.getByLabel(`Ghi chú cho ${evil}`).fill(evil)
  await guest.getByRole('button', { name: 'Gửi cho quán' }).click()
  await expect(guest.getByText(`Ghi chú: ${evil}`)).toBeVisible()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables`)
  await expect(page.getByText(`Ghi chú: ${evil}`)).toBeVisible()
  await expect(page.locator('img[src="x"]')).toHaveCount(0)
  await guest.context().close()
})

test('khách báo bill sai: bàn đóng rồi vẫn thấy số quán ghi, chủ quán nhận được', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Đối Bill')
  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const guest = await phone(browser, await codeOf(shop))
  await guest.getByRole('button', { name: 'Thêm Phở bò' }).click()
  await guest.getByRole('button', { name: /Xem 1 món/ }).click()
  await guest.getByRole('button', { name: 'Gửi cho quán' }).click()
  await expect(guest.getByText('Đã gửi, chờ nhân viên xác nhận')).toBeVisible()
  const { rounds } = await shop.api<{ rounds: { id: string }[] }>(
    'GET',
    `${shop.at}/guest-requests`,
  )
  await shop.api('PUT', `${shop.at}/guest-rounds/${rounds[0]?.id}/decision`, { approve: true })
  const [seated] = await shop.api<{ sessionId: string }[]>('GET', `${shop.at}/floor`)
  const table = await shop.api<{ id: string; orderId: string }>(
    'GET',
    `${shop.at}/sessions/${seated?.sessionId}`,
  )
  const order = await shop.api<{ total: number; lines: { id: string }[] }>(
    'GET',
    `${shop.at}/orders/${table.orderId}`,
  )
  await shop.api('PUT', `${shop.at}/order-lines/${order.lines[0]?.id}/status`, { status: 'SERVED' })
  await expect(guest.getByRole('button', { name: 'Bill này sai?' })).toBeVisible({
    timeout: 10_000,
  })
  await shop.api('PUT', `${shop.at}/orders/${table.orderId}/payments/${crypto.randomUUID()}`, {
    amount: order.total,
    tendered: order.total,
  })
  await shop.api('PUT', `${shop.at}/sessions/${table.id}/closed`)

  const closed = guest.getByRole('region', { name: 'Bill vừa đóng' })
  await expect(closed.getByText('50.000')).toBeVisible({ timeout: 10_000 })
  await expectAccessible(guest)
  await closed.getByRole('button', { name: 'Bill này sai?' }).click()
  await guest.getByRole('button', { name: 'Báo chủ quán' }).click()
  await expect(guest.getByText('Chọn chỗ sai')).toBeVisible()
  await guest.getByText('Bị đòi khác số ở đây').click()
  await guest.getByLabel('Bạn bị đòi bao nhiêu').fill('80000')
  await expect(guest.getByLabel('Bạn bị đòi bao nhiêu')).toHaveValue('80.000')
  await guest.getByLabel('Kể thêm').fill('Đòi thêm tiền khăn')
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await guest.getByRole('button', { name: 'Báo chủ quán' }).dblclick()
  await expect(guest.getByText('Đã báo chủ quán bill này sai')).toBeVisible()

  await signIn(page, 'chu.quan', `/shops/${shop.id}/alerts`)
  await expect(page.getByRole('heading', { name: 'Khách báo bill sai' })).toHaveCount(1)
  await expect(page.getByText('80.000').first()).toBeVisible()
  await expect(page.getByText(/Đòi thêm tiền khăn$/).first()).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await guest.context().close()
})
