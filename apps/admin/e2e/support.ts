import { randomInt, randomUUID } from 'node:crypto'
import { AxeBuilder } from '@axe-core/playwright'
import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { localOtp } from '../../../infra/local/otp'

const KEYCLOAK = 'http://localhost:8181'
const TOKEN = 'protocol/openid-connect/token'
export const API = `${process.env.API_URL ?? 'http://localhost:8080'}/api/v1`
export type User = 'van.hanh' | 'chu.quan' | 'thu.ngan'

/** Mọi test đều hỏng nếu trang vi phạm CSP hoặc có lỗi JavaScript. */
export const test = base.extend<{ watch: undefined }>({
  watch: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (e) => problems.push(e.message))
      page.on('console', (m) => {
        if (m.text().includes('Content Security Policy')) problems.push(m.text())
      })
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

export async function tokenOf(user: User) {
  const otp = localOtp(user)
  const login = await fetch(`${KEYCLOAK}/realms/omnistock/${TOKEN}`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'local-cli',
      username: user,
      password: 'local-only',
      ...(otp && { totp: otp }),
    }),
  })
  const { access_token } = (await login.json()) as { access_token: string }
  return access_token
}

export async function call<T>(
  user: User,
  method: string,
  path: string,
  tenant?: string,
  body?: unknown,
) {
  const access_token = await tokenOf(user)
  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${access_token}`,
      'Content-Type': 'application/json',
      ...(tenant && { 'X-Tenant-ID': tenant }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`)
  return (text ? JSON.parse(text) : undefined) as T
}

export const PASSWORD = 'mat-khau-cua-toi-7'

/** Người mới, chưa cài mã. Mỗi test một người vì cài mã xong là không quay lại được. */
export async function newPerson(email = `moi-${randomUUID()}@omnistock.localhost`) {
  const login = await fetch(`${KEYCLOAK}/realms/master/${TOKEN}`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: 'admin',
      password: 'local-only',
    }),
  })
  const { access_token } = (await login.json()) as { access_token: string }
  const created = await fetch(`${KEYCLOAK}/admin/realms/omnistock/users`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: email,
      email,
      emailVerified: true,
      enabled: true,
      firstName: 'Mới',
      lastName: 'Chủ',
      credentials: [{ type: 'password', value: PASSWORD, temporary: false }],
    }),
  })
  expect(created.status).toBe(201)
  return email
}

/** Cửa hàng riêng cho từng test, để các test chạy song song không đụng nhau. */
export async function openShop(name: string, emptyMenu = false) {
  const id = randomUUID()
  const { code } = await call<{ code: string }>('van.hanh', 'PUT', `/platform/tenants/${id}`, id, {
    name,
    taxCode: newTaxCode(),
    ownerEmail: 'chu.quan@omnistock.localhost',
    storeName: 'Chi nhánh 1',
  })
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code })
  const api = <T>(method: string, path: string, body?: unknown) =>
    call<T>('chu.quan', method, path, id, body)
  const stores = await api<{ id: string }[]>('GET', '/stores')
  const store = stores[0]?.id ?? ''

  const category = randomUUID()
  if (!emptyMenu) {
    await api('PUT', `/menu/categories/${category}`, {
      name: 'Gia dụng',
      position: 0,
      active: true,
    })
  }
  const addItem = async (itemName: string, price: number) => {
    const item = randomUUID()
    const body = {
      categoryId: category,
      name: itemName,
      price,
      position: 0,
      active: true,
      optionGroupIds: [],
      goods: { unit: 'cái', barcodes: [] },
    }
    await api('PUT', `/menu/items/${item}`, body)
    return { id: item, body }
  }
  return { id, store, api, addItem }
}

export const newTaxCode = () => String(randomInt(1e9, 1e10))

export type Shop = Awaited<ReturnType<typeof openShop>>

export const hireCashier = (shop: Shop) => hire(shop, 'CASHIER')

type Hired = 'MANAGER' | 'CASHIER' | 'SELLER' | 'WAREHOUSE' | 'DRIVER'

/** Cho thu.ngan vào cửa hàng với một vai trò, trả về cách gọi API bằng người đó. */
export async function hire(shop: Shop, role: Hired) {
  const { code } = await shop.api<{ code: string }>('POST', '/invitations', {
    email: 'thu.ngan@omnistock.localhost',
    role,
    storeIds: [shop.store],
  })
  await call('thu.ngan', 'POST', '/invitations/accept', undefined, { code })
  return <T>(method: string, path: string, body?: unknown) =>
    call<T>('thu.ngan', method, path, shop.id, body)
}

export async function changeRole(shop: Shop, role: Hired) {
  const members = await shop.api<{ userId: string; email: string }[]>('GET', '/members')
  const id = members.find((m) => m.email === 'thu.ngan@omnistock.localhost')?.userId
  await shop.api('PUT', `/members/${id}/access`, { role, storeIds: [shop.store] })
}

/** Cửa hàng có một mặt hàng 50.000, một ngăn tiền, sẵn sàng bán. */
export async function openForSale(name: string) {
  const shop = await openShop(name)
  const at = `/stores/${shop.store}`
  const drawer = randomUUID()
  const [soap] = await Promise.all([
    shop.addItem('Nước rửa chén', 50_000),
    shop.api('PUT', `${at}/drawers/${drawer}`, { name: 'Quầy chính', active: true }),
  ])
  /** Lập một đơn mang đi, làm qua API cho nhanh. */
  const order = async (quantity: number) => {
    const orderId = randomUUID()
    await shop.api('PUT', `${at}/takeaways/${orderId}`, {
      lines: [{ itemId: soap.id, optionIds: [], quantity }],
    })
    return { orderId }
  }
  return { ...shop, at, drawer, soap: soap.id, order }
}

/** Lưu đơn xong thì hộp thu tiền tự mở: đóng lại để xem đơn. */
export async function skipPaying(page: Page) {
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

/** Từ một trang bất kỳ, bắt đầu đơn mang đi. Điện thoại không có nút Tạo đơn nên vào thẳng địa chỉ. */
export async function startTakeaway(page: Page, shop: { id: string; store: string }) {
  await page.goto(`/shops/${shop.id}/takeaway?store=${shop.store}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bán mang đi')
}

/** Mở trang đặt hàng: nhận đơn cả ngày, giao 15.000, đủ 200.000 thì miễn phí. Trả mã trên đường dẫn. */
export const openWebShop = (shop: { at: string; api: Shop['api'] }) =>
  shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
    accepting: true,
    opensAt: 0,
    closesAt: 1440,
    pickup: true,
    delivery: true,
    leadMinutes: 30,
    minTotal: 0,
    freeShipFrom: 200_000,
    checkStock: false,
    zones: [
      { id: randomUUID(), name: 'Dưới 3 km', fee: 15_000 },
      { id: randomUUID(), name: 'Từ 3 tới 6 km', fee: 25_000 },
    ],
    feeBy: 'ZONE',
    distanceFees: [],
    version: null,
  })

export async function signIn(page: Page, user: User, path = '/') {
  await page.goto(path)
  await page.locator('#username').fill(user)
  await page.locator('#password').fill('local-only')
  await page.locator('#kc-login').click()
  const otp = localOtp(user)
  if (otp) {
    await page.locator('#otp').fill(otp)
    await page.locator('#kc-login').click()
  }
  await page.waitForURL((url) => url.port === '5173' && url.pathname !== '/auth/callback')
}

export async function expectAccessible(
  page: Page,
  except: string[] = [],
  /** Menu nổi được gắn ở cuối trang, ngoài mọi vùng; đó là cách làm chuẩn nên bỏ được luật `region`. */
  floating = false,
) {
  // Hộp đang hiện dần thì chữ còn mờ, axe sẽ báo thiếu tương phản oan.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const endless = a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY
      return endless || a.playState !== 'running'
    }),
  )
  const { violations } = await new AxeBuilder({ page })
    .exclude(except)
    .disableRules(floating ? ['region'] : [])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
}

/** Chọn trong ô `PickOne`: mở ra rồi bấm đúng tên, như người dùng làm. */
export async function choose(box: Locator, label: string | RegExp) {
  await box.click()
  const page = box.page()
  await page
    .getByRole('option')
    .filter(
      typeof label === 'string'
        ? { has: page.getByText(label, { exact: true }) }
        : { hasText: label },
    )
    .click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

/** Một mục của danh sách: hàng của bảng trên máy tính, mục hai dòng khi không đủ chỗ cho cột. */
export const listRow = (page: Page, text: string) =>
  page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: text })

/** Bộ lọc của danh sách kèm số đếm: máy tính là hàng nút, điện thoại là ô chọn phải mở ra mới thấy. */
export async function expectFilter(page: Page, label: string, count: number) {
  const named = { name: new RegExp(`^${label}\\s*${count}$`) }
  const box = page.getByRole('combobox', { name: 'Lọc' })
  const chip = page.getByRole('button', named)
  await expect(box.or(chip).first()).toBeVisible()
  if (await chip.isVisible()) return
  await box.click()
  await expect(page.getByRole('option', named)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  // Bảng tự cuộn trong khung của nó: trang không rộng ra nhưng cột cuối, thường là nút, bị khuất.
  const clipped = await page
    .locator('[data-slot=table-container]')
    .evaluateAll((all) => all.map((t) => t.scrollWidth - t.clientWidth).filter((n) => n > 1))
  expect(clipped, 'bảng bị khuất cột').toEqual([])
}

/** Trên điện thoại giỏ hàng thu gọn thành một thanh; máy tính luôn mở sẵn. */
export async function openCart(page: Page) {
  const bar = page.getByRole('button', { name: /^Hàng đã chọn/ })
  await expect(page.getByRole('button', { name: /^(Lưu đơn|Thêm) \d/ })).toBeVisible()
  if ((await bar.isVisible()) && (await bar.getAttribute('aria-expanded')) === 'false') {
    await bar.click()
  }
}

/** Bấm một việc, dù nó là nút hiện sẵn hay nằm trong menu "…". */
export async function act(page: Page, name: string, menu: string | RegExp = /^Việc khác/) {
  const direct = page.getByRole('button', { name, exact: true })
  const more = page.getByRole('button', { name: menu })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(direct.or(more).first()).toBeVisible()
  if (await direct.count()) return direct.first().click()
  for (const trigger of await more.all()) {
    await trigger.click()
    const item = page.getByRole('menuitem', { name, exact: true })
    await expect(page.getByRole('menuitem').first()).toBeVisible()
    if (await item.count()) return item.click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menuitem')).toHaveCount(0)
  }
  throw new Error(`Không thấy việc "${name}"`)
}

/** Một hàng của danh sách: hàng trong bảng, trên điện thoại là một mục. */
export const rowOf = (page: Page, name: string | RegExp) =>
  page.getByRole('main').locator('tbody tr, li').filter({ hasText: name })

/**
 * Máy quét: gõ cả mã thật nhanh rồi Enter, không chọn ô nào trước. Mỗi phím mang giờ bấm riêng như
 * thiết bị thật; `keyboard.type` thì chờ trang trả lời từng phím, máy bận là thành người gõ chậm.
 */
export async function scan(page: Page, code: string) {
  const device = await page.context().newCDPSession(page)
  const start = Date.now()
  for (const [i, key] of [...code, 'Enter'].entries()) {
    const timestamp = (start + i * 10) / 1000
    const text = key === 'Enter' ? '\r' : key
    await device.send('Input.dispatchKeyEvent', { type: 'keyDown', key, text, timestamp })
    await device.send('Input.dispatchKeyEvent', { type: 'keyUp', key, timestamp })
  }
  await device.detach()
}

/** Điện thoại thu gọn giỏ thành một thanh, phải mở ra mới thấy ô tiền. */
export async function checkout(page: Page) {
  const bar = page.getByRole('button', { name: 'Tính tiền' })
  if (await bar.isVisible()) await bar.click()
}

/** Chặn hộp in thật để tờ phiếu còn trên trang mà chụp. */
export async function holdPrint(page: Page) {
  await page.evaluate(() => {
    delete document.body.dataset.printed
    window.print = () => {
      document.body.dataset.printed = 'yes'
    }
  })
}

/** Bấm nút in rồi xem tờ phiếu như trên giấy. */
export async function printSlip(page: Page, name: string) {
  const button = page.getByRole('button', { name })
  // Trang vừa tải còn đi qua Keycloak: có nút rồi mới chặn hộp in được.
  await expect(button).toBeVisible()
  await holdPrint(page)
  await button.click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await page.emulateMedia({ media: 'print' })
}

const menuOf = (page: Page) => page.getByRole('navigation', { name: 'Chính' })
const tabsOf = (page: Page) => page.getByRole('navigation', { name: /^Khu / })

/**
 * Một mục của menu, dù đang ở đâu: máy tính thì mở khu chứa nó trước, điện thoại và người ít mục
 * thì mục nằm ngay ở menu.
 */
export async function inMenu(page: Page, area: string, name: string) {
  await expect(menuOf(page).getByRole('link').first()).toBeVisible()
  const whole = menuOf(page).getByRole('link', { name: area, exact: true })
  if (!(await whole.isVisible())) return menuOf(page).getByRole('link', { name, exact: true })
  await whole.click()
  await expect(whole).toHaveAttribute('aria-current')
  return tabsOf(page).getByRole('link', { name, exact: true })
}

/** Địa chỉ của mọi trang người này mở được từ menu, kể cả trang nằm trong từng khu. */
export async function menuPaths(page: Page): Promise<string[]> {
  const read = (nav: Locator) =>
    nav.getByRole('link').evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).pathname))
  const top = await read(menuOf(page))
  const all = new Set(top)
  for (const path of top) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    for (const one of await read(tabsOf(page))) all.add(one)
  }
  return [...all]
}
