// Phần 11: ảnh món và nguyên liệu (CAT-4).
import { readFileSync } from 'node:fs'
import { call, check, finish, id, must, type Person, readyToSell, sql } from './lib.ts'

const API = `${process.env.API_URL ?? 'http://localhost:8080'}/api/v1`
const jpeg = readFileSync(new URL('../../../apps/admin/preview/anh-mon.jpg', import.meta.url))

const [shop, other] = await Promise.all([
  readyToSell('Cửa hàng Ảnh'),
  readyToSell('Cửa hàng Ảnh Khác'),
])
const { ids, hire, owner, tenant, at } = shop
const second = id()
await must(call(owner, tenant, 'PUT', `/stores/${second}`, { name: 'Chi nhánh 2' }))
const [chiefP, managerP, sellerP, keeperP] = await Promise.all([
  hire('MANAGER', 'quan-ly-chung', [shop.store, second]),
  hire('MANAGER', 'quan-ly'),
  hire('SELLER', 'ban-hang'),
  hire('WAREHOUSE', 'thu-kho'),
])

async function upload(who: Person | null, bytes: Buffer, quan = tenant) {
  const res = await fetch(`${API}/photos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'image/jpeg',
      'X-Tenant-ID': quan,
      ...(who && { Authorization: `Bearer ${who.token}` }),
    },
    body: new Uint8Array(bytes),
  })
  const text = await res.text()
  return { status: res.status, id: res.ok ? (JSON.parse(text).id as string) : undefined }
}
const open = (photo: string, size = 'small', quan = tenant) =>
  fetch(`${API}/public/photos/${quan}/${photo}/${size}`)

/** Chiều rộng, cao ghi trong khối SOF của tệp JPEG. */
function dimensions(bytes: Buffer) {
  for (let i = 2; i < bytes.length; ) {
    const marker = bytes[i + 1] ?? 0
    if (marker >= 0xc0 && marker <= 0xc2) {
      return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) }
    }
    i += 2 + bytes.readUInt16BE(i + 2)
  }
  throw new Error('Không phải JPEG')
}

const first = await upload(owner, jpeg)
const photo = first.id ?? ''
check('Chủ cửa hàng tải một ảnh', true, first.status < 300 && photo !== '')
const again = await Promise.all([1, 2, 3].map(() => upload(owner, jpeg)))
check(
  'Tải lại ảnh đó ba lần cùng lúc: vẫn một mã',
  [photo, photo, photo],
  again.map((r) => r.id),
)
check(
  'Database chỉ có một dòng',
  '1',
  sql(`select count(*) from photo where tenant_id='${tenant}'`),
)

const small = await open(photo)
const bytes = Buffer.from(await small.arrayBuffer())
check('Đọc ảnh nhỏ không cần đăng nhập', 200, small.status)
check('Trả ra đúng loại tệp', 'image/jpeg', small.headers.get('content-type'))
check('Cấm trình duyệt đoán loại tệp', 'nosniff', small.headers.get('x-content-type-options'))
const large = Buffer.from(await (await open(photo, 'large')).arrayBuffer())
check('Cỡ lớn rộng hơn cỡ nhỏ', true, dimensions(large).width > dimensions(bytes).width)

// Chèn một đoạn EXIF giả vào tệp gốc: chữ này không được có ở ảnh trả ra.
const secret = Buffer.from('Exif\0\0VI-TRI-NHA-TOI')
const head = Buffer.from([0xff, 0xe1, 0, secret.length + 2])
const tagged = Buffer.concat([jpeg.subarray(0, 2), head, secret, jpeg.subarray(2)])
const clean = await upload(owner, tagged)
const served = Buffer.from(await (await open(clean.id ?? '', 'large')).arrayBuffer())
check('Ảnh kèm vị trí chụp: vẫn nhận', true, clean.status < 300)
check('Ảnh trả ra không còn vị trí chụp', false, served.includes('VI-TRI-NHA-TOI'))

const before = sql(`select count(*) from photo where tenant_id='${tenant}'`)
check('Tệp chữ đổi đuôi', true, (await upload(owner, Buffer.from('<script>'))).status === 400)
check('Ảnh bị cắt cụt', 400, (await upload(owner, jpeg.subarray(0, 400))).status)
const huge = Buffer.concat([jpeg, Buffer.alloc(2 * 1024 * 1024 + 1)])
check('Quá 2 MB', true, [400, 413].includes((await upload(owner, huge)).status))
check('Quản lý mọi cửa hàng tải ảnh', photo, (await upload(chiefP, jpeg)).id)
check('Quản lý một chi nhánh tải ảnh', 403, (await upload(managerP, jpeg)).status)
check('Nhân viên bán hàng tải ảnh', 403, (await upload(sellerP, jpeg)).status)
check('Thủ kho tải ảnh', 403, (await upload(keeperP, jpeg)).status)
check('Không đăng nhập', 401, (await upload(null, jpeg)).status)
check(
  'Các lần bị từ chối không để lại gì',
  before,
  sql(`select count(*) from photo where tenant_id='${tenant}'`),
)

type Item = { id: string; version: number; photoId?: string | null } & Record<string, unknown>
const menuItem = async (): Promise<Item> =>
  (await must(call(owner, tenant, 'GET', '/menu'))).items.find((i: Item) => i.id === ids.soap)
const setPhoto = async (photoId: string | null) => {
  const { id: _, ...now } = await menuItem()
  return call(owner, tenant, 'PUT', `/menu/items/${ids.soap}`, { ...now, photoId })
}
await must(setPhoto(photo))
check('Gắn ảnh vào Nước rửa chén: hàng bán chung có ảnh', photo, (await menuItem()).photoId)
const foreign = await upload(other.owner, jpeg, other.tenant)
check('Cửa hàng khác tải cùng ảnh: mã khác', true, foreign.id !== photo && !!foreign.id)
check('Gắn ảnh của cửa hàng khác', true, (await setPhoto(foreign.id ?? '')).status >= 400)
check('Món giữ ảnh cũ', photo, (await menuItem()).photoId)
check('Đọc ảnh bằng mã của cửa hàng khác', 404, (await open(photo, 'small', other.tenant)).status)
check('Mã ảnh lạ', 404, (await open(id())).status)

const beef = id()
const stock = (photoId: string | null, version?: number) =>
  call(owner, tenant, 'PUT', `/stock-items/${beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 0,
    active: true,
    photoId,
    ...(version !== undefined && { version }),
  })
await must(stock(photo))
const level = (await must(call(keeperP, tenant, 'GET', `${at}/stock`))).find(
  (i: { id: string }) => i.id === beef,
)
check('Thủ kho thấy ảnh nguyên liệu', photo, level.photoId)

await must(setPhoto(null))
check('Bỏ ảnh khỏi món', true, (await menuItem()).photoId == null)
check('Bỏ ảnh khỏi món không ảnh hưởng nguyên liệu', 200, (await open(photo)).status)
finish()
