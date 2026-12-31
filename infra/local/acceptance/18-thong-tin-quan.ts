// Phần 20: logo và thông tin quán (TEN-6).
import { readFileSync } from 'node:fs'
import {
  call,
  check,
  finish,
  id,
  must,
  outcome,
  type Person,
  readyToSell,
  send,
  sql,
} from './lib.ts'

const API = `${process.env.API_URL ?? 'http://localhost:8080'}/api/v1`
const jpeg = readFileSync(new URL('../../../apps/admin/preview/anh-mon.jpg', import.meta.url))
const ADDRESS = '12 Nguyễn Trãi, Quận 1'
const PHONE = '(028) 3822 1234'

const [shop, other] = await Promise.all([readyToSell('Quán Logo'), readyToSell('Quán Logo Khác')])
const { hire, owner, tenant, at, store } = shop
const second = id()
await must(call(owner, tenant, 'PUT', `/stores/${second}`, { name: 'Chi nhánh 2' }))
const [manager, cashier, outsider] = await Promise.all([
  hire('MANAGER', 'quan-ly', [store, second]),
  hire('CASHIER', 'thu-ngan'),
  other.hire('MANAGER', 'quan-ly-quan-khac'),
])

async function upload(who: Person, quan: string): Promise<string> {
  const res = await fetch(`${API}/photos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'image/jpeg',
      'X-Tenant-ID': quan,
      Authorization: `Bearer ${who.token}`,
    },
    body: new Uint8Array(jpeg),
  })
  return ((await res.json()) as { id: string }).id
}
const setLogo = (who: Person, photoId: string | null, quan = tenant) =>
  call(who, quan, 'PUT', '/logo', { photoId })
const logoSeenBy = async (who: Person) =>
  (
    (await must(call(who, tenant, 'GET', '/me/tenants'))) as { id: string; logoId: string | null }[]
  ).find((t) => t.id === tenant)?.logoId ?? null
const setStore = (who: Person, body: object, target = store) =>
  call(who, tenant, 'PUT', `/stores/${target}`, { name: 'Chi nhánh 1', ...body })
const readStore = async () => must(call(owner, tenant, 'GET', at))
const audited = (action: string) =>
  sql(`select count(*) from audit_log where tenant_id='${tenant}' and action='${action}'`)

const tables = (await must(call(owner, tenant, 'GET', `${at}/tables`))) as { id: string }[]
const { code } = await must(
  call(owner, tenant, 'PUT', `${at}/tables/${tables[0]?.id}/qr-code`, { replaces: null }),
)
const guest = async () =>
  (
    await send(
      { 'X-Table-Code': code, 'X-Guest-Key': id().replaceAll('-', '').padEnd(43, 'A') },
      'GET',
      '/public/table',
    )
  ).body
const seen = async () => {
  const { logoId, address, phone } = await guest()
  return [logoId ?? null, address ?? null, phone ?? null]
}

check('Quán mới: khách chưa thấy logo, địa chỉ, số nào', [null, null, null], await seen())

const [logo, foreign] = await Promise.all([
  upload(owner, tenant),
  upload(other.owner, other.tenant),
])
check('Chủ quán đặt logo', 204, (await setLogo(owner, logo)).status)
check('Gửi lại lần nữa', 204, (await setLogo(owner, logo)).status)
check('Nhật ký chỉ có một dòng', '1', audited('LOGO_CHANGED'))
check('Thu ngân thấy logo', logo, await logoSeenBy(cashier))
check(
  'Khách mở được ảnh, không đăng nhập',
  200,
  (await fetch(`${API}/public/photos/${tenant}/${logo}/small`)).status,
)
check('Dùng ảnh của quán khác', '409 DATA_CONFLICT', outcome(await setLogo(owner, foreign)))
check('Dùng mã ảnh không có thật', '409 DATA_CONFLICT', outcome(await setLogo(owner, id())))
check('Quản lý mọi cửa hàng đổi logo', 403, (await setLogo(manager, null)).status)
check('Thu ngân đổi logo', 403, (await setLogo(cashier, null)).status)
check('Người của quán khác bỏ logo quán này', 403, (await setLogo(outsider, null)).status)
check('Logo vẫn còn nguyên', logo, await logoSeenBy(cashier))

check(
  'Lưu địa chỉ, điện thoại',
  200,
  (await setStore(owner, { address: ADDRESS, phone: PHONE, version: 0 })).status,
)
check('Khách thấy đủ ba thứ', [logo, ADDRESS, PHONE], await seen())
check(
  'Gửi lại đúng nội dung từ bản cũ',
  200,
  (await setStore(owner, { address: ADDRESS, phone: PHONE, version: 0 })).status,
)
check('Nhật ký đổi số chỉ có một dòng', '1', audited('STORE_PHONE_CHANGED'))
check(
  'Trang cũ chỉ gửi tên',
  '409 EDIT_CONFLICT',
  outcome(await call(owner, tenant, 'PUT', at, { name: 'Tên mới' })),
)
check(
  'Sửa từ bản cũ',
  '409 EDIT_CONFLICT',
  outcome(await setStore(owner, { address: 'Chỗ khác', version: 0 })),
)
check(
  'Số quá ngắn',
  '400 VALIDATION_FAILED',
  outcome(await setStore(owner, { phone: '0901', version: 1 })),
)
check(
  'Địa chỉ xuống dòng',
  '400 VALIDATION_FAILED',
  outcome(await setStore(owner, { address: 'Dòng 1\nDòng 2', version: 1 })),
)
check(
  'Quản lý đổi số điện thoại',
  403,
  (await setStore(manager, { phone: '0909999999', version: 1 })).status,
)
const now = await readStore()
check('Địa chỉ, số còn nguyên sau các lần bị từ chối', [ADDRESS, PHONE], [now.address, now.phone])

const both = await Promise.all(
  ['Chỗ A', 'Chỗ B'].map((address) => setStore(owner, { address, phone: PHONE, version: 1 })),
)
check('Hai người lưu cùng lúc: một được, một bị báo', [200, 409], both.map((r) => r.status).sort())
await must(
  call(owner, tenant, 'PUT', `/stores/${second}`, {
    name: 'Chi nhánh 2',
    address: 'Chi nhánh khác',
    phone: '0911111111',
    version: 0,
  }),
)
check('Khách ở chi nhánh 1 không thấy số của chi nhánh 2', PHONE, (await guest()).phone)

await must(setLogo(owner, null))
await must(setStore(owner, { version: (await readStore()).version }))
check('Bỏ hết: khách lại không thấy gì', [null, null, null], await seen())
finish()
