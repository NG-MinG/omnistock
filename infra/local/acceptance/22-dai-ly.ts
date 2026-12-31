// Phần 24: cổng đại lý (PAR-1). Đại lý, cửa hàng, khách đều là người khác nhau thật trên Keycloak.
import {
  call,
  check,
  finish,
  id,
  line,
  must,
  newPerson,
  newTaxCode,
  outcome,
  signIn,
} from './lib.ts'

const [operator, an, binh, owner] = await Promise.all([
  signIn('van.hanh', 'vận hành'),
  signIn('chu.quan', 'đại lý An'),
  newPerson('dai-ly-binh'),
  newPerson('chu-moi'),
])
const none = id()
const accept = (who: typeof an, code: string) =>
  call(who, none, 'POST', '/invitations/accept', { code })
const partnerBody = (name: string, email: string) => ({
  name,
  taxCode: newTaxCode(),
  ownerEmail: email,
})
const shopBody = (email: string, taxCode = newTaxCode()) => ({
  name: 'Cửa hàng Đại Lý Mở',
  taxCode,
  ownerEmail: email,
  storeName: 'Chi nhánh 1',
})

const agencyA = id()
check(
  'Người thường tự mở đại lý',
  '403',
  outcome(
    await call(an, none, 'PUT', `/platform/partners/${agencyA}`, partnerBody('Lậu', an.email)),
  ),
)
const opened = await must(
  call(operator, none, 'PUT', `/platform/partners/${agencyA}`, partnerBody('Đại lý An', an.email)),
)
await must(accept(an, opened.code))
const mine = await must(call(an, none, 'GET', '/me/tenants'))
check(
  'An nhận lời, thấy mình ở đại lý',
  'PARTNER',
  mine.find((t: { id: string }) => t.id === agencyA)?.kind,
)
const asAn = (method: string, path: string, body?: unknown) =>
  call(an, agencyA, method, `/partner/shops${path}`, body)

const agencyB = id()
const invited = await must(
  call(
    operator,
    none,
    'PUT',
    `/platform/partners/${agencyB}`,
    partnerBody('Đại lý Bình', binh.email),
  ),
)
check(
  'Bình nhận lời khi mới qua mật khẩu',
  '403 SECOND_FACTOR_REQUIRED',
  outcome(await accept(binh, invited.code)),
)

const shop = id()
const body = shopBody('go.nham@omnistock.localhost')
const first = await must(asAn('PUT', `/${shop}`, body))
await must(asAn('PUT', `/${shop}`, body))
check('An mở cửa hàng, gửi lại lần nữa: một cửa hàng', 1, (await must(asAn('GET', ''))).length)
check(
  'Mở cửa hàng khác cùng mã số thuế',
  '409 TAX_CODE_TAKEN',
  outcome(await asAn('PUT', `/${id()}`, shopBody(an.email, body.taxCode))),
)
const right = await must(asAn('PUT', `/${shop}/owner-invitation`, { ownerEmail: an.email }))
check(
  'Lời mời gửi nhầm email đã chết',
  '404 INVITATION_INVALID',
  outcome(await accept(an, first.code)),
)
check('Người khác cầm đúng mã', '404 INVITATION_INVALID', outcome(await accept(owner, right.code)))
await must(accept(an, right.code))
check(
  'Cửa hàng có chủ rồi, đại lý mời thêm chủ',
  '409 TENANT_HAS_OWNER',
  outcome(await asAn('PUT', `/${shop}/owner-invitation`, { ownerEmail: binh.email })),
)
check(
  'Người vận hành mời thêm chủ',
  '409 TENANT_HAS_OWNER',
  outcome(
    await call(operator, none, 'PUT', `/platform/tenants/${shop}/owner-invitation`, {
      ownerEmail: binh.email,
    }),
  ),
)

// An cũng là chủ cửa hàng này; dùng mã đại lý hay mã cửa hàng thì chỉ được đúng phần của mã đó.
const reach = async (tenant: string, path: string) => outcome(await call(an, tenant, 'GET', path))
check(
  'Dùng mã đại lý gọi API của cửa hàng: cửa hàng, hàng bán, kho',
  ['403', '403', '403'],
  [
    await reach(agencyA, '/stores'),
    await reach(agencyA, '/menu'),
    await reach(agencyA, '/suppliers'),
  ],
)
check('Dùng mã cửa hàng gọi API của đại lý', '403', await reach(shop, '/partner/shops'))

const steps = async () => {
  const [row] = await must(asAn('GET', ''))
  return [row.ownerJoinedAt, row.menuAddedAt, row.shiftOpenedAt, row.firstSoldAt].map(Boolean)
}
check('Mới có chủ', [true, false, false, false], await steps())
const at = (method: string, path: string, data?: unknown) =>
  must(call(an, shop, method, path, data))
const [category, item, drawer, order] = [id(), id(), id(), id()]
await at('PUT', `/menu/categories/${category}`, { name: 'Gia dụng', position: 0, active: true })
await at('PUT', `/menu/items/${item}`, {
  categoryId: category,
  name: 'Nước rửa chén',
  price: 60_000,
  position: 0,
  active: true,
  optionGroupIds: [],
  goods: { unit: 'chai', barcodes: [] },
})
check('Có mặt hàng đầu tiên', [true, true, false, false], await steps())
const [{ id: store }] = await at('GET', '/stores')
const inStore = `/stores/${store}`
await at('PUT', `${inStore}/drawers/${drawer}`, { name: 'Quầy', active: true })
await at('PUT', `${inStore}/shifts/${id()}`, { drawerId: drawer, openingCash: 0 })
check('Mở ca đầu tiên', [true, true, true, false], await steps())
await at('PUT', `${inStore}/takeaways/${order}`, { lines: [line(item, 2)] })
await at('PUT', `${inStore}/orders/${order}/payments/${id()}`, {
  amount: 120_000,
  tendered: 120_000,
})
await at('PUT', `${inStore}/takeaways/${order}/handed-over`)
check('Bán đơn đầu tiên', [true, true, true, true], await steps())
check(
  'Đại lý không thấy số tiền 120.000 ở đâu cả',
  false,
  JSON.stringify(await must(asAn('GET', ''))).includes('120000'),
)

const suspend = (tenant: string, suspended: boolean) =>
  must(
    call(operator, none, 'PUT', `/platform/tenants/${tenant}/suspension`, {
      suspended,
      reason: 'Thử khóa đại lý',
    }),
  )
await suspend(agencyA, true)
check(
  'Khóa đại lý: cổng đại lý đóng, cửa hàng vẫn làm việc',
  ['403 TENANT_SUSPENDED', '200'],
  [outcome(await asAn('GET', '')), await reach(shop, '/stores')],
)
await suspend(agencyA, false)
check('Mở lại', '200', outcome(await asAn('GET', '')))
finish()
