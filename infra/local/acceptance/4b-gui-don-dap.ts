// Phần 4b: khách gửi dồn dập. Cấu hình local nới mọi mức giới hạn cho test trình duyệt, nên phải chạy
// với một bản API dùng mức thật: java -jar apps/api/target/<jar> --spring.profiles.active=local
// --server.port=8082 --omnistock.limits.table-per-minute=300 (và các mức khác như LimitProperties),
// rồi API_URL=http://localhost:8082 node infra/local/acceptance/4b-gui-don-dap.ts
import { randomBytes } from 'node:crypto'
import { check, finish, must, readyToSell, send } from './lib.ts'

const shop = await readyToSell('Quán Bị Phá')
const boss = shop.as(shop.owner)
const codes = await Promise.all(
  shop.tables
    .slice(0, 2)
    .map(
      async (t) =>
        (await must(boss('PUT', `/tables/${t}/qr-code`, { replaces: null }))).code as string,
    ),
)
const guest = (code: string) =>
  send(
    { 'X-Table-Code': code, 'X-Guest-Key': randomBytes(24).toString('base64url') },
    'GET',
    '/public/table',
  )

// Chờ đầu phút để cả đợt nằm trong một phút, đếm được chính xác.
const second = new Date().getSeconds()
if (second > 30) await new Promise((done) => setTimeout(done, (61 - second) * 1000))
const statuses: number[] = []
for (let i = 0; i < 8; i++) {
  const batch = await Promise.all(Array.from({ length: 50 }, () => guest(codes[0] as string)))
  statuses.push(...batch.map((r) => r.status))
}
const count = (s: number) => statuses.filter((x) => x === s).length
check(
  'Gửi 400 lần vào Bàn 1, mỗi lần một khóa máy khác: được qua / bị chặn 429',
  [300, 100],
  [count(200), count(429)],
)
check(
  'Ngay lúc đó: khách ở Bàn 2 / nhân viên',
  [200, 200],
  [(await guest(codes[1] as string)).status, (await boss('GET', '/floor')).status],
)
finish()
