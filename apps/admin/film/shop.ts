import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import type { Browser, Page } from '@playwright/test'
import { API, call, openShop, type Shop, tokenOf, type User } from '../e2e/support'

const KEYCLOAK = 'http://localhost:8081'

/** Tài khoản nhân viên riêng cho phim, mật khẩu như các tài khoản thử khác ở local. */
export async function person(name: string) {
  const login = await fetch(`${KEYCLOAK}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: 'admin',
      password: 'local-only',
    }),
  })
  const { access_token } = (await login.json()) as { access_token: string }
  const res = await fetch(`${KEYCLOAK}/admin/realms/omnistock/users`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: name,
      email: `${name}@omnistock.localhost`,
      emailVerified: true,
      enabled: true,
      firstName: name,
      lastName: 'Phim',
      credentials: [{ type: 'password', value: 'local-only', temporary: false }],
    }),
  })
  // 409: lần quay trước đã tạo.
  if (![201, 409].includes(res.status)) throw new Error(`Tạo ${name}: ${res.status}`)
  // Keycloak lấy email làm tên đăng nhập, trừ các tài khoản nạp sẵn.
  return `${name}@omnistock.localhost` as User
}

export async function join(shop: Shop, user: User, role: string) {
  const { code } = await shop.api<{ code: string }>('POST', '/invitations', {
    email: user.includes('@') ? user : `${user}@omnistock.localhost`,
    role,
    storeIds: [shop.store],
  })
  await call(user, 'POST', '/invitations/accept', undefined, { code })
}

/** Quán mẫu: thực đơn có ảnh, sáu bàn, một ngăn tiền. Chưa bật vé buffet. */
export async function grillHouse() {
  const shop = await openShop('Lẩu Nướng Cô Ba', true)
  const at = `/stores/${shop.store}`
  const token = await tokenOf('chu.quan')
  const photo = async (file: string) => {
    const jpeg = execFileSync('ffmpeg', [
      ...['-v', 'error', '-i', `src/assets/anh-mau/${file}.webp`],
      ...['-q:v', '2', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'],
    ])
    const res = await fetch(`${API}/photos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Tenant-ID': shop.id,
        'Content-Type': 'image/jpeg',
      },
      body: jpeg,
    })
    if (!res.ok) throw new Error(`Ảnh ${file}: ${res.status}`)
    return ((await res.json()) as { id: string }).id
  }
  const items: Record<string, string> = {}
  const groups: [string, [string, number, string][]][] = [
    [
      'Món nướng',
      [
        ['Thịt bò cuộn', 119_000, 'thitbo'],
        ['Cá hồi nướng', 139_000, 'cahoi'],
        ['Mực nướng', 129_000, 'muc'],
        ['Xúc xích nướng', 59_000, 'xucxich'],
      ],
    ],
    [
      'Lẩu, rau',
      [
        ['Lẩu thái', 180_000, 'lau'],
        ['Rau xà lách', 25_000, 'rau'],
        ['Nghêu hấp', 79_000, 'oc'],
        ['Mì ramen', 45_000, 'mi'],
      ],
    ],
    [
      'Đồ uống',
      [
        ['Nước cam', 39_000, 'nuoccam'],
        ['Trà đào', 35_000, 'tra'],
        ['Soda chanh', 35_000, 'nuocchanh'],
        ['Nước suối', 15_000, 'nuocloc'],
      ],
    ],
  ]
  const categories: string[] = []
  for (const [position, [name, dishes]] of groups.entries()) {
    const categoryId = randomUUID()
    categories.push(categoryId)
    await shop.api('PUT', `/menu/categories/${categoryId}`, { name, position, active: true })
    for (const [i, [dish, price, file]] of dishes.entries()) {
      const id = randomUUID()
      items[dish] = id
      await shop.api('PUT', `/menu/items/${id}`, {
        categoryId,
        name: dish,
        price,
        position: i,
        active: true,
        optionGroupIds: [],
        photoId: await photo(file),
      })
    }
  }
  const tables: Record<string, string> = {}
  for (let i = 1; i <= 8; i++) {
    const id = randomUUID()
    tables[`Bàn ${i}`] = id
    await shop.api('PUT', `${at}/tables/${id}`, {
      area: i <= 4 ? 'Tầng trệt' : 'Tầng 2',
      name: `Bàn ${i}`,
      position: i,
      active: true,
    })
  }
  await shop.api('PUT', `${at}/drawers/${randomUUID()}`, { name: 'Quầy chính', active: true })
  return { ...shop, at, items, tables, categories }
}

const local = { locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', deviceScaleFactor: 2 }

export const desk = async (browser: Browser): Promise<Page> =>
  (await browser.newContext({ ...local, viewport: { width: 1280, height: 720 } })).newPage()

export const phone = async (browser: Browser): Promise<Page> =>
  (await browser.newContext({ ...local, viewport: { width: 390, height: 780 } })).newPage()

/** Tên hiện trong quán của từng người đóng phim. */
const NAMES = {
  'phuc.vu': 'Anh Nam',
  'thu.ngan': 'Chị Hạnh',
  'bep.chinh': 'Anh Dũng',
  'quan.ly': 'Chị Mai',
}
const ROLES = {
  'phuc.vu': 'WAITER',
  'thu.ngan': 'CASHIER',
  'bep.chinh': 'KITCHEN',
  'quan.ly': 'MANAGER',
}
type Actor = keyof typeof NAMES

type Line = { id: string; name: string; status: string }
type Buffet = { id: string; tickets: { itemId: string; name: string; price: number }[] }

/** Quán đang mở cửa: đã có vé 299, mã QR, đủ người, ca đang mở. Mỗi phim một vai dùng một quán như vậy. */
export async function openNight({ shift = true } = {}) {
  const shop = await grillHouse()
  const { api, at, tables, items } = shop
  const people = {} as Record<Actor, User>
  for (const name of Object.keys(NAMES) as Actor[]) {
    people[name] = name === 'thu.ngan' ? name : await person(name)
    await join(shop, people[name], ROLES[name])
  }
  const members = await api<{ userId: string; email: string }[]>('GET', '/members')
  for (const name of Object.keys(NAMES) as Actor[]) {
    const id = members.find((m) => m.email.startsWith(`${name}@`))?.userId
    await api('PUT', `/members/${id}/name`, { name: NAMES[name] })
  }
  await api('PUT', '/settings', { changes: [{ name: 'SHOW_BUFFET', value: 1 }] })
  const plan: Buffet = {
    id: randomUUID(),
    tickets: [
      { itemId: randomUUID(), name: 'Người lớn', price: 299_000 },
      { itemId: randomUUID(), name: 'Trẻ em', price: 149_000 },
    ],
  }
  await api('PUT', `/buffet-plans/${plan.id}`, {
    ...plan,
    name: 'Buffet lẩu nướng 299',
    minutes: 120,
    lastOrderMinutes: 20,
    categoryIds: shop.categories.slice(0, 2),
    active: true,
  })
  const as =
    (name: Actor) =>
    <T>(method: string, path: string, body?: unknown) =>
      call<T>(people[name], method, path, shop.id, body)
  if (shift) {
    const [drawer] = await api<{ id: string }[]>('GET', `${at}/drawers`)
    await as('thu.ngan')('PUT', `${at}/shifts/${randomUUID()}`, {
      drawerId: drawer?.id,
      openingCash: 500_000,
    })
  }
  const sell = (orderId: string, [adults = 0, children = 0]: number[], guests: number) =>
    api('PUT', `${at}/orders/${orderId}/buffet-sales/${randomUUID()}`, {
      planId: plan.id,
      tickets: [adults, children]
        .map((quantity, i) => ({ itemId: plan.tickets[i]?.itemId, quantity }))
        .filter((t) => t.quantity > 0),
      guests,
    })
  /** Khách ngồi vào bàn, mua vé: [người lớn, trẻ em]. */
  const seat = async (table: string, tickets: number[], guests = tickets[0] ?? 0) => {
    const session = randomUUID()
    const { orderId } = await api<{ orderId: string }>('PUT', `${at}/sessions/${session}`, {
      tableId: tables[table],
    })
    if (tickets.length > 0) await sell(orderId, tickets, guests)
    return { session, orderId }
  }
  const round = (orderId: string, dishes: [string, number, string?][]) =>
    api('PUT', `${at}/orders/${orderId}/rounds/${randomUUID()}`, {
      lines: dishes.map(([name, quantity, note]) => ({
        itemId: items[name],
        optionIds: [],
        quantity,
        ...(note && { note }),
      })),
    })
  const lines = async (orderId: string) =>
    (await api<{ lines: Line[] }>('GET', `${at}/orders/${orderId}`)).lines
  /** Chuyển món sang chặng khác; không nêu món nào thì chuyển hết. */
  const move = async (orderId: string, status: string, ...names: string[]) => {
    for (const l of await lines(orderId)) {
      const dish = l.name in items
      if (
        dish &&
        !['SERVED', 'VOIDED'].includes(l.status) &&
        (names.length === 0 || names.includes(l.name))
      ) {
        await api('PUT', `${at}/order-lines/${l.id}/status`, { status })
      }
    }
  }
  const askCancel = async (orderId: string, name: string, quantity = 1) => {
    const line = (await lines(orderId)).find((l) => l.name === name)
    await as('phuc.vu')('PUT', `${at}/order-lines/${line?.id}/cancel-requests/${randomUUID()}`, {
      quantity,
      reason: 'CUSTOMER_CHANGED',
    })
  }
  const pay = (orderId: string, amount: number) =>
    as('thu.ngan')('PUT', `${at}/orders/${orderId}/payments/${randomUUID()}`, {
      amount,
      tendered: amount,
    })
  const codeOf = async (table: string) =>
    (await api<{ code: string }>('PUT', `${at}/tables/${tables[table]}/qr-code`, {})).code
  return {
    ...{ ...shop, people, plan, as, seat, sell, round, move, askCancel, pay, codeOf },
    path: (page: string) => `/shops/${shop.id}/${page}`,
  }
}
export type Night = Awaited<ReturnType<typeof openNight>>
