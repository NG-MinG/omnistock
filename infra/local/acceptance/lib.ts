// Khung nghiệm thu nghiệp vụ: đi qua Keycloak và API thật ở local, so với kết quả tính tay.
// Chạy: node infra/local/acceptance/1-mo-quan.ts (cần `make up` và `make run`). In ra bảng Markdown.
import { randomInt, randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { localOtp } from '../otp.ts'

export { closedBack, sql } from '../sql.ts'

const KEYCLOAK = 'http://localhost:8181'
const API = `${process.env.API_URL ?? 'http://localhost:8080'}/api/v1`
export const id = randomUUID
export const newTaxCode = () => String(randomInt(1e9, 1e10))

// biome-ignore lint/suspicious/noExplicitAny: kịch bản thử, chỉ đọc vài trường của mỗi phản hồi
type Body = any
export type Reply = { status: number; code: string | undefined; body: Body }
export type Person = { name: string; email: string; token: string }

async function token(realm: string, form: Record<string, string>) {
  const res = await fetch(`${KEYCLOAK}/realms/${realm}/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'password', ...form }),
  })
  const body = (await res.json()) as { access_token?: string }
  if (!body.access_token) throw new Error(`Không lấy được token: ${JSON.stringify(body)}`)
  return body.access_token
}

export async function signIn(username: string, name = username): Promise<Person> {
  const otp = localOtp(username)
  return {
    name,
    email: username.includes('@') ? username : `${username}@omnistock.localhost`,
    token: await token('omnistock', {
      client_id: 'local-cli',
      username,
      password: 'local-only',
      ...(otp && { totp: otp }),
    }),
  }
}

/** Tài khoản mới, chỉ có mật khẩu, chưa thuộc cửa hàng nào. */
export async function newPerson(
  name: string,
  email = `${name}-${id().slice(0, 8)}@omnistock.localhost`,
): Promise<Person> {
  const admin = await token('master', {
    client_id: 'admin-cli',
    username: 'admin',
    password: 'local-only',
  })
  const res = await fetch(`${KEYCLOAK}/admin/realms/omnistock/users`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${admin}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: email,
      email,
      emailVerified: true,
      enabled: true,
      firstName: name,
      lastName: 'Thử',
      credentials: [{ type: 'password', value: 'local-only', temporary: false }],
    }),
  })
  if (res.status !== 201) throw new Error(`Không tạo được ${name}: ${res.status}`)
  return signIn(email, name)
}

export async function send(
  headers: Record<string, string>,
  method: string,
  path: string,
  body?: unknown,
): Promise<Reply> {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  const parsed: Body = text ? JSON.parse(text) : undefined
  return { status: res.status, code: res.ok ? undefined : parsed?.code, body: parsed }
}

export const call = (who: Person, tenant: string, method: string, path: string, body?: unknown) =>
  send({ Authorization: `Bearer ${who.token}`, 'X-Tenant-ID': tenant }, method, path, body)

/** Gọi để chuẩn bị, hỏng thì dừng luôn. */
export async function must(reply: Promise<Reply>): Promise<Body> {
  const r = await reply
  if (r.status >= 300) throw new Error(`Chuẩn bị hỏng: ${r.status} ${JSON.stringify(r.body)}`)
  return r.body
}

const rows: { ok: boolean; line: string }[] = []
const show = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value))

export function check(what: string, expected: unknown, actual: unknown) {
  const ok = isDeepStrictEqual(expected, actual)
  const cells = [rows.length + 1, what, show(expected), show(actual), ok ? 'Đạt' : '**HỎNG**']
  rows.push({ ok, line: `| ${cells.map((c) => String(c).replaceAll('|', '/')).join(' | ')} |` })
}

/** Trạng thái HTTP, kèm mã lỗi nếu có. */
export const outcome = (r: Reply) => (r.code ? `${r.status} ${r.code}` : `${r.status}`)

// Dừng giữa chừng thì vẫn in các bước đã qua: bước hỏng thật thường nằm trong đó.
process.on('uncaughtExceptionMonitor', () => finish())

export function finish() {
  const failed = rows.filter((r) => !r.ok).length
  console.log('| # | Việc kiểm | Phải là | Thực tế | Kết quả |\n|---|---|---|---|---|')
  for (const row of rows) console.log(row.line)
  console.log(`\n${rows.length - failed}/${rows.length} đạt.`)
  process.exitCode = failed ? 1 : 0
}

/** Cửa hàng mới có chủ, một cửa hàng và đủ vai trò. */
export async function openShop(name: string) {
  const [operator, owner] = await Promise.all([
    signIn('van.hanh', 'vận hành'),
    signIn('chu.quan', 'chủ cửa hàng'),
  ])
  const tenant = id()
  const { code } = await must(
    call(operator, tenant, 'PUT', `/platform/tenants/${tenant}`, {
      name,
      taxCode: newTaxCode(),
      ownerEmail: owner.email,
      storeName: 'Chi nhánh 1',
    }),
  )
  await must(call(owner, tenant, 'POST', '/invitations/accept', { code }))
  const [{ id: store }] = await must(call(owner, tenant, 'GET', '/stores'))
  const hire = async (role: string, label: string, stores = [store], email?: string) => {
    const person = await newPerson(label, email)
    const invitation = await must(
      call(owner, tenant, 'POST', '/invitations', { email: person.email, role, storeIds: stores }),
    )
    await must(call(person, tenant, 'POST', '/invitations/accept', { code: invitation.code }))
    return person
  }
  return { tenant, store: store as string, at: `/stores/${store}`, operator, owner, hire }
}

/** Hàng bán và ngăn tiền dùng chung cho các phần bán hàng. */
export async function readyToSell(name: string) {
  const shop = await openShop(name)
  const { tenant, owner, at } = shop
  const as = (who: Person) => (method: string, path: string, body?: unknown) =>
    call(who, tenant, method, at + path, body)
  const put = (path: string, body: unknown) => must(call(owner, tenant, 'PUT', path, body))
  const ids = { group: id(), soap: id(), bag: id(), oil: id() }
  await put(`/menu/categories/${ids.group}`, { name: 'Gia dụng', position: 1, active: true })
  const item = (label: string, price: number, unit = 'cái') => ({
    categoryId: ids.group,
    name: label,
    price,
    position: 1,
    active: true,
    optionGroupIds: [],
    goods: { unit, barcodes: [] },
  })
  await put(`/menu/items/${ids.soap}`, item('Nước rửa chén', 60_000, 'chai'))
  await put(`/menu/items/${ids.oil}`, item('Dầu ăn', 30_000, 'chai'))
  await put(`/menu/items/${ids.bag}`, item('Túi vải', 35_000))
  const drawer = id()
  await must(as(owner)('PUT', `/drawers/${drawer}`, { name: 'Quầy', active: true }))
  return { ...shop, as, ids, item, drawer }
}

type Caller = ReturnType<Awaited<ReturnType<typeof readyToSell>>['as']>

/** Đơn mang đi mới với các dòng này. */
export async function newOrder(who: Caller, lines: unknown[]) {
  const order = id()
  await must(who('PUT', `/takeaways/${order}`, { lines }))
  return { orderId: order }
}

export const line = (itemId: string, quantity: number, optionIds: string[] = []) => ({
  itemId,
  quantity,
  optionIds,
})

/** Cấu hình trang đặt hàng mở cả ngày, để thử phần khách nhìn thấy. */
export const OPEN_WEB = {
  accepting: true,
  opensAt: 0,
  closesAt: 1440,
  pickup: true,
  delivery: false,
  leadMinutes: 30,
  minTotal: 0,
  checkStock: false,
  zones: [],
  feeBy: 'ZONE',
  distanceFees: [],
  version: null,
}
