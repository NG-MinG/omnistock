// Phần 1: mở cửa hàng, mời nhân viên, phân quyền, ngừng nhân viên (TEN-1, TEN-2).
import {
  call,
  check,
  finish,
  id,
  must,
  newPerson,
  newTaxCode,
  outcome,
  send,
  signIn,
  sql,
} from './lib.ts'

const [operator, owner, stranger, plainOwner] = await Promise.all([
  signIn('van.hanh'),
  signIn('chu.quan'),
  newPerson('nguoi-la'),
  newPerson('chu-chua-cai-ma'),
])
const tenant = id()
const taxCode = newTaxCode()
const shop = {
  name: 'Cửa hàng Nghiệm Thu',
  taxCode,
  ownerEmail: owner.email,
  storeName: 'Chi nhánh 1',
}
const open = (who = operator, at = tenant, body = shop) =>
  call(who, at, 'PUT', `/platform/tenants/${at}`, body)

check('Chủ cửa hàng tự mở cửa hàng', '403', outcome(await open(owner)))
const first = await open()
check('Người vận hành mở cửa hàng', '201', outcome(first))
const second = await open()
check('Gửi lại lần nữa: không tạo cửa hàng thứ hai', '200', outcome(second))
check(
  'Số cửa hàng mang mã số thuế này',
  '1',
  sql(`select count(*) from tenant where tax_code = '${taxCode}'`),
)
check('Cửa hàng khác trùng mã số thuế', '409 TAX_CODE_TAKEN', outcome(await open(operator, id())))
check(
  'Mã số thuế 9 số',
  '400 VALIDATION_FAILED',
  outcome(await open(operator, id(), { ...shop, taxCode: '123456789' })),
)

const accept = (who: typeof owner, code: string) =>
  call(who, tenant, 'POST', '/invitations/accept', { code })
check(
  'Mã mời cũ, đã bị mã mới thay',
  '404 INVITATION_INVALID',
  outcome(await accept(owner, first.body.code)),
)
check(
  'Người khác nhặt được mã mời',
  '404 INVITATION_INVALID',
  outcome(await accept(stranger, second.body.code)),
)
check('Chủ cửa hàng nhận lời mời', '200', outcome(await accept(owner, second.body.code)))
check(
  'Dùng lại mã mời lần hai',
  '404 INVITATION_INVALID',
  outcome(await accept(owner, second.body.code)),
)
check('Cửa hàng đã có chủ, vận hành mời thêm chủ', '409 TENANT_HAS_OWNER', outcome(await open()))

const other = id()
const otherShop = await must(
  open(operator, other, { ...shop, taxCode: newTaxCode(), ownerEmail: plainOwner.email }),
)
check(
  'Chủ cửa hàng chỉ có mật khẩu nhận lời mời',
  '403 SECOND_FACTOR_REQUIRED',
  outcome(await accept(plainOwner, otherShop.code)),
)

const [{ id: store1 }] = await must(call(owner, tenant, 'GET', '/stores'))
const store2 = id()
check(
  'Chủ cửa hàng thêm cửa hàng thứ hai',
  '201',
  outcome(await call(owner, tenant, 'PUT', `/stores/${store2}`, { name: 'Chi nhánh 2' })),
)

const invite = (by: typeof owner, email: string, role: string, storeIds: string[]) =>
  call(by, tenant, 'POST', '/invitations', { email, role, storeIds })
const people = await Promise.all(
  ['quan-ly', 'thu-ngan', 'ban-hang', 'thu-kho'].map((n) => newPerson(n)),
)
const [manager, cashier, seller, keeper] = people as [
  typeof owner,
  typeof owner,
  typeof owner,
  typeof owner,
]
for (const [person, role] of [
  [manager, 'MANAGER'],
  [cashier, 'CASHIER'],
  [seller, 'SELLER'],
  [keeper, 'WAREHOUSE'],
] as const) {
  const invited = await must(invite(owner, person.email, role, [store1]))
  check(
    `Mời ${person.name} và nhận lời bằng mật khẩu`,
    '200',
    outcome(await accept(person, invited.code)),
  )
}

const names = async (who: typeof owner) =>
  (await must(call(who, tenant, 'GET', '/stores'))).map((s: { name: string }) => s.name)
check('Chủ cửa hàng thấy cửa hàng', ['Chi nhánh 1', 'Chi nhánh 2'], await names(owner))
check('Thu ngân chỉ thấy cửa hàng được giao', ['Chi nhánh 1'], await names(cashier))
check(
  'Thu ngân mở cửa hàng không được giao',
  '404 NOT_FOUND',
  outcome(await call(cashier, tenant, 'GET', `/stores/${store2}`)),
)

const extra = await newPerson('nguoi-moi')
check('Thu ngân mời người', '403', outcome(await invite(cashier, extra.email, 'SELLER', [store1])))
check('Quản lý mời chủ cửa hàng', '403', outcome(await invite(manager, extra.email, 'OWNER', [])))
check(
  'Quản lý mời quản lý khác',
  '403',
  outcome(await invite(manager, extra.email, 'MANAGER', [store1])),
)
check(
  'Quản lý mời người vào cửa hàng mình không phụ trách',
  '403',
  outcome(await invite(manager, extra.email, 'SELLER', [store2])),
)
check(
  'Quản lý mời nhân viên bán hàng vào cửa hàng mình',
  '201',
  outcome(await invite(manager, extra.email, 'SELLER', [store1])),
)

const members: { userId: string; email: string }[] = await must(
  call(owner, tenant, 'GET', '/members'),
)
const userId = (p: typeof owner) => members.find((m) => m.email === p.email)?.userId
const access = (by: typeof owner, target: typeof owner, role: string, storeIds: string[]) =>
  call(by, tenant, 'PUT', `/members/${userId(target)}/access`, { role, storeIds })
check(
  'Quản lý tự nâng mình thành chủ cửa hàng',
  '404 NOT_FOUND',
  outcome(await access(manager, manager, 'OWNER', [])),
)
check(
  'Quản lý nâng nhân viên bán hàng thành quản lý',
  '403',
  outcome(await access(manager, seller, 'MANAGER', [store1])),
)
check(
  'Chủ cửa hàng đổi nhân viên bán hàng thành thu ngân',
  '204',
  outcome(await access(owner, seller, 'CASHIER', [store1])),
)
const rename = (by: typeof owner, target: typeof owner, name: string) =>
  call(by, tenant, 'PUT', `/members/${userId(target)}/name`, { name })
check('Thu ngân tự đặt tên mình', '404 NOT_FOUND', outcome(await rename(cashier, cashier, 'Sếp')))
check('Quản lý đặt tên cho thu ngân', '204', outcome(await rename(manager, cashier, ' Chị  Lan ')))
check(
  'Chủ cửa hàng thấy tên đó, đã gọn khoảng trắng',
  'Chị Lan',
  (await must(call(owner, tenant, 'GET', '/members'))).find(
    (m: { email: string }) => m.email === cashier.email,
  ).name,
)
check(
  'Chủ cửa hàng cuối cùng tự hạ quyền',
  '409 LAST_OWNER',
  outcome(await access(owner, owner, 'MANAGER', [store1])),
)
check(
  'Ngừng chủ cửa hàng cuối cùng',
  '409 LAST_OWNER',
  outcome(await call(owner, tenant, 'POST', `/members/${userId(owner)}/disable`)),
)

check(
  'Trước khi ngừng: thu ngân vào được',
  '200',
  outcome(await call(cashier, tenant, 'GET', '/stores')),
)
check(
  'Quản lý ngừng thu ngân',
  '204',
  outcome(await call(manager, tenant, 'POST', `/members/${userId(cashier)}/disable`)),
)
check(
  'Ngay sau đó, token cũ còn hạn',
  '403',
  outcome(await call(cashier, tenant, 'GET', '/stores')),
)

check('Không đăng nhập', '401', outcome(await send({ 'X-Tenant-ID': tenant }, 'GET', '/stores')))
check(
  'Người ngoài chọn cửa hàng này',
  '403',
  outcome(await call(stranger, tenant, 'GET', '/stores')),
)
check(
  'Người ngoài chọn cửa hàng không có thật',
  '403',
  outcome(await call(stranger, id(), 'GET', '/stores')),
)

const events = sql(
  `select action || ' ' || count(*) from audit_log where tenant_id = '${tenant}' group by action order by action`,
)
check(
  'Nhật ký của cửa hàng',
  'INVITATION_ACCEPTED 5, MEMBER_ACCESS_CHANGED 1, MEMBER_DISABLED 1, MEMBER_INVITED 7, MEMBER_RENAMED 1, STORE_CREATED 1, TENANT_REGISTERED 1',
  events.split('\n').join(', '),
)
const secret = second.body.code.split('.')[1]
check(
  'Mã mời xuất hiện trong nhật ký',
  '0',
  sql(`select count(*) from audit_log l where l::text like '%${secret}%'`),
)
check('Dòng nhật ký sai chuỗi băm (toàn database)', '0', sql('select count(*) from audit_verify()'))
// Tạm khóa cửa hàng (TEN-5).
const suspend = (who: typeof owner, suspended: boolean, reason: string, quan = tenant) =>
  call(who, quan, 'PUT', `/platform/tenants/${quan}/suspension`, { suspended, reason })
const find = async (q: string) =>
  (await must(call(operator, tenant, 'GET', `/platform/tenants?q=${encodeURIComponent(q)}`))).find(
    (t: { id: string }) => t.id === tenant,
  )
check('Vận hành tìm cửa hàng bằng mã số thuế', tenant, (await find(shop.taxCode))?.id)
check(
  'Chủ cửa hàng xem danh sách mọi cửa hàng',
  '403',
  outcome(await call(owner, tenant, 'GET', '/platform/tenants')),
)
check('Chủ cửa hàng tự khóa cửa hàng', '403', outcome(await suspend(owner, true, 'thử')))
check(
  'Khóa mà không ghi lý do',
  '400 VALIDATION_FAILED',
  outcome(await suspend(operator, true, ' ')),
)
check('Vận hành khóa cửa hàng', '204', outcome(await suspend(operator, true, 'Tranh chấp chủ')))
check('Bấm khóa lần nữa', '204', outcome(await suspend(operator, true, 'Bấm lại')))
check(
  'Chủ cửa hàng vào cửa hàng đang khóa',
  '403 TENANT_SUSPENDED',
  outcome(await call(owner, tenant, 'GET', '/stores')),
)
check(
  'Người ngoài hỏi cửa hàng đang khóa: không lộ',
  '403',
  outcome(await call(plainOwner, tenant, 'GET', '/stores')),
)
const mine = (await must(call(owner, tenant, 'GET', '/me/tenants'))).find(
  (t: { id: string }) => t.id === tenant,
)
check('Danh sách cửa hàng của tôi có dấu khóa', true, mine.suspended)
check('Chủ cửa hàng không thấy lý do', false, JSON.stringify(mine).includes('Tranh chấp'))
check('Vận hành xem lại lý do', 'Tranh chấp chủ', (await find(shop.taxCode))?.suspendedReason)
check('Mở lại cửa hàng', '204', outcome(await suspend(operator, false, 'Đã xác minh')))
check('Chủ cửa hàng làm việc tiếp', '200', outcome(await call(owner, tenant, 'GET', '/stores')))
check(
  'Nhật ký có đúng hai dòng kèm lý do',
  'TENANT_SUSPENDED Tranh chấp chủ, TENANT_REOPENED Đã xác minh',
  sql(
    `select string_agg(action || ' ' || (payload->>'reason'), ', ' order by seq) from audit_log where tenant_id='${tenant}' and action in ('TENANT_SUSPENDED','TENANT_REOPENED')`,
  ),
)
finish()
