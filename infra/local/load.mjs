// Thử tải: 100 yêu cầu/giây trong 30 giây, 80% xem thực đơn, 20% gửi lượt gọi. Cần `make up`, `make run`.
// Máy cá nhân chỉ cho biết có chỗ nghẽn hay không; số để cam kết phải đo ở staging.
import { execFileSync } from 'node:child_process'
import { randomInt, randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [RATE, SECONDS, TABLES, ITEMS] = [100, 30, 40, 80]
const API = 'http://localhost:8080/api/v1'
const here = dirname(fileURLToPath(import.meta.url))
const token = (user) => execFileSync(join(here, 'token.sh'), [user], { encoding: 'utf8' }).trim()
const tenant = randomUUID()

async function call(auth, method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${auth}`,
      'X-Tenant-ID': tenant,
      'Content-Type': 'application/json',
    },
    ...(body && { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`)
  return text ? JSON.parse(text) : undefined
}

const owner = token('chu.quan')
const { code } = await call(token('van.hanh'), 'PUT', `/platform/tenants/${tenant}`, {
  name: 'Quán thử tải',
  taxCode: String(randomInt(1e9, 1e10)),
  ownerEmail: 'chu.quan@omnistock.localhost',
  storeName: 'Chi nhánh 1',
})
await call(owner, 'POST', '/invitations/accept', { code })
const [{ id: store }] = await call(owner, 'GET', '/stores')
const category = randomUUID()
await call(owner, 'PUT', `/menu/categories/${category}`, { name: 'Món', position: 0, active: true })
const items = Array.from({ length: ITEMS }, () => randomUUID())
for (const [i, id] of items.entries()) {
  await call(owner, 'PUT', `/menu/items/${id}`, {
    categoryId: category,
    name: `Món ${i}`,
    price: 30_000,
    position: i,
    active: true,
    optionGroupIds: [],
  })
}
const orders = []
for (let i = 0; i < TABLES; i++) {
  const table = randomUUID()
  await call(owner, 'PUT', `/stores/${store}/tables/${table}`, {
    area: 'Trệt',
    name: `Bàn ${i}`,
    position: i,
    active: true,
  })
  const session = await call(owner, 'PUT', `/stores/${store}/sessions/${randomUUID()}`, {
    tableId: table,
  })
  orders.push(session.orderId)
}

const times = { menu: [], round: [] }
const failures = []
async function one(i, record) {
  const kind = i % 5 === 0 ? 'round' : 'menu'
  const started = performance.now()
  try {
    if (kind === 'menu') await call(owner, 'GET', `/stores/${store}/menu`)
    else {
      const order = orders[(i / 5) % TABLES]
      const itemId = items[randomInt(ITEMS)]
      await call(owner, 'PUT', `/stores/${store}/orders/${order}/rounds/${randomUUID()}`, {
        lines: [{ itemId, optionIds: [], quantity: 1 }],
      })
    }
    if (record) times[kind].push(performance.now() - started)
  } catch (e) {
    failures.push(String(e))
  }
}
/** Bắn theo nhịp cố định, không chờ câu trả lời, nên máy chủ chậm thì thời gian chờ lộ ra. */
async function fire(count, record) {
  const start = performance.now()
  const running = []
  for (let i = 0; i < count; i++) {
    const wait = start + (i * 1000) / RATE - performance.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    running.push(one(i, record))
  }
  await Promise.all(running)
}
await fire(RATE * 5, false) // làm nóng
await fire(RATE * SECONDS, true)

for (const [kind, list] of Object.entries(times)) {
  list.sort((a, b) => a - b)
  const at = (p) => Math.round(list[Math.floor(list.length * p)])
  console.log(`${kind}: ${list.length} lần, p50 ${at(0.5)} ms, p95 ${at(0.95)} ms, p99 ${at(0.99)} ms`)
}
console.log(`lỗi: ${failures.length}`, failures.slice(0, 3))
process.exit(failures.length > 0 ? 1 : 0)
