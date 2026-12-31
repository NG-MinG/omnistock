// Mỗi lĩnh vực một quán mẫu, có hàng, khách, kho và bảy ngày bán, để mở ra là thử được ngay.
// Chạy: make demo (cần `make up` và `make run`). Quán đã có thì bỏ qua, nên chạy lại không sinh trùng.
// Chủ mọi quán là chu.quan, thu ngân là thu.ngan; mật khẩu ở docs/10-devops.md.
import { call, id, must, newTaxCode, type Person, signIn, sql } from './acceptance/lib.ts'
import { seatedBack } from './sql.ts'

type Goods = {
  unit: string
  barcodes?: string[]
  service?: boolean
  warrantyMonths?: number
}
type Item = [group: string, name: string, price: number, goods?: Goods]
type Way = 'table' | 'takeaway' | 'counter'
type Shop = {
  name: string
  trade: 'FOOD' | 'RETAIL' | 'BOTH'
  line: string
  address: string
  ways: Way[]
  /** Giờ khách tới trong ngày; mỗi giờ một đơn. */
  hours: number[]
  items: Item[]
  tables?: [area: string, name: string, hourlyRate?: number][]
  customers?: [name: string, phone: string, credit: number][]
  workers?: string[]
  channel?: string
  /** Quán do đại lý mở, để thử cổng đại lý. */
  byPartner?: boolean
}
const each = (unit: string, code?: string): Goods => ({ unit, ...(code && { barcodes: [code] }) })
const service: Goods = { unit: 'lần', service: true }

const SHOPS: Shop[] = [
  {
    name: 'Phở Bò Hai Lúa',
    trade: 'FOOD',
    line: 'EATERY',
    address: '12 Nguyễn Trãi, Quận 1, TP.HCM',
    ways: ['table', 'table', 'takeaway'],
    hours: [6, 7, 7, 8, 11, 12, 12, 13, 18, 19],
    items: [
      ['Món chính', 'Phở bò tái', 55_000],
      ['Món chính', 'Phở bò đặc biệt', 75_000],
      ['Món chính', 'Bún chả', 60_000],
      ['Món chính', 'Cơm tấm sườn bì', 50_000],
      ['Khai vị', 'Gỏi cuốn tôm thịt', 35_000],
      ['Đồ uống', 'Trà đá', 5_000],
      ['Đồ uống', 'Nước cam', 30_000],
      ['Đồ uống', 'Bia Hà Nội', 20_000],
    ],
    tables: [
      ...[1, 2, 3, 4, 5, 6].map((n) => ['Tầng trệt', `Bàn ${n}`] as [string, string]),
      ...[7, 8, 9].map((n) => ['Tầng 2', `Bàn ${n}`] as [string, string]),
    ],
    customers: [['Chị Mai', '0901000001', 0]],
    channel: 'GRABFOOD',
  },
  {
    name: 'Cà Phê Góc Phố',
    trade: 'FOOD',
    line: 'CAFE',
    address: '45 Lê Lợi, Hải Châu, Đà Nẵng',
    ways: ['takeaway', 'table'],
    hours: [7, 7, 8, 9, 10, 14, 15, 16, 19, 20],
    items: [
      ['Cà phê', 'Cà phê sữa đá', 29_000],
      ['Cà phê', 'Cà phê đen nóng', 25_000],
      ['Trà', 'Trà sữa trân châu', 45_000],
      ['Trà', 'Trà đào cam sả', 45_000],
      ['Sinh tố', 'Sinh tố bơ', 50_000],
      ['Bánh', 'Bánh ngọt kem dâu', 38_000],
      ['Bánh', 'Bánh mì thịt', 30_000],
    ],
    tables: [
      ...[1, 2, 3, 4].map((n) => ['Trong nhà', `Bàn ${n}`] as [string, string]),
      ...[5, 6].map((n) => ['Sân vườn', `Bàn ${n}`] as [string, string]),
    ],
    channel: 'SHOPEEFOOD',
  },
  {
    name: 'Karaoke Sao Đêm',
    trade: 'FOOD',
    line: 'KARAOKE',
    address: '88 Trần Phú, Nha Trang',
    ways: ['table'],
    hours: [18, 19, 20, 21, 22],
    items: [
      ['Đồ uống', 'Bia lon', 25_000],
      ['Đồ uống', 'Nước suối', 15_000],
      ['Đồ ăn', 'Trái cây thập cẩm', 150_000],
      ['Đồ ăn', 'Khoai tây chiên', 60_000],
      ['Đồ ăn', 'Mực nướng', 180_000],
    ],
    tables: [
      ['Phòng thường', 'Phòng 1', 120_000],
      ['Phòng thường', 'Phòng 2', 120_000],
      ['Phòng thường', 'Phòng 3', 120_000],
      ['Phòng VIP', 'VIP 1', 250_000],
    ],
  },
  {
    name: 'Tạp Hóa Cô Sáu',
    trade: 'RETAIL',
    line: 'GROCERY',
    address: '7 Phan Đình Phùng, Cần Thơ',
    ways: ['counter'],
    hours: [7, 8, 9, 10, 11, 14, 16, 17, 18, 19],
    items: [
      ['Đồ uống', 'Nước suối 500 ml', 6_000, each('chai', '8930000100016')],
      ['Đồ uống', 'Bia lon 330 ml', 15_000, each('lon', '8930000100023')],
      ['Thực phẩm', 'Mì gói tôm chua cay', 5_000, each('gói', '8930000100030')],
      ['Thực phẩm', 'Trứng gà vỉ 10', 35_000, each('vỉ', '8930000100047')],
      ['Thực phẩm', 'Đường trắng 1 kg', 28_000, each('gói', '8930000100054')],
      ['Gia dụng', 'Nước rửa chén 750 ml', 32_000, each('chai', '8930000100061')],
      ['Gia dụng', 'Bánh quy bơ', 45_000, each('hộp', '8930000100078')],
    ],
    customers: [['Cô Bảy đầu hẻm', '0901000002', 500_000]],
  },
  {
    name: 'Thời Trang An Nhiên',
    trade: 'RETAIL',
    line: 'FASHION',
    address: '210 Cầu Giấy, Hà Nội',
    ways: ['counter'],
    hours: [10, 11, 14, 15, 17, 19, 20],
    items: [
      ['Váy', 'Váy hoa nhí', 390_000, each('cái', 'VAY-HOA')],
      ['Quần', 'Quần jean ống rộng', 420_000, each('cái', 'JEAN-RONG')],
      ['Phụ kiện', 'Túi tote vải', 120_000, each('cái', 'TUI-TOTE')],
      ['Phụ kiện', 'Nón rộng vành', 90_000, each('cái', 'NON-VANH')],
    ],
    customers: [['Chị Ngọc', '0901000003', 0]],
    channel: 'SHOPEE',
  },
  {
    name: 'Mỹ Phẩm Hương Lan',
    trade: 'RETAIL',
    line: 'COSMETICS',
    address: '33 Hai Bà Trưng, Huế',
    ways: ['counter'],
    hours: [9, 10, 13, 15, 17, 19, 20],
    items: [
      ['Chăm sóc da', 'Kem chống nắng 50 ml', 285_000, each('tuýp', '8930000200013')],
      ['Chăm sóc da', 'Sữa rửa mặt 100 ml', 165_000, each('tuýp', '8930000200020')],
      ['Chăm sóc da', 'Nước tẩy trang 400 ml', 210_000, each('chai', '8930000200037')],
      ['Trang điểm', 'Son lì đỏ đất', 240_000, each('thỏi', '8930000200044')],
      ['Trang điểm', 'Phấn phủ kiềm dầu', 195_000, each('hộp', '8930000200051')],
    ],
    customers: [['Em Thảo', '0901000004', 0]],
    channel: 'TIKTOK_SHOP',
  },
  {
    name: 'Điện Máy Minh Phát',
    trade: 'RETAIL',
    line: 'ELECTRONICS',
    address: '156 Lý Thường Kiệt, Biên Hòa',
    ways: ['counter'],
    hours: [9, 11, 14, 16, 19],
    items: [
      [
        'Nhà bếp',
        'Nồi cơm điện 1,8 lít',
        890_000,
        { ...each('cái', '8930000300010'), warrantyMonths: 12 },
      ],
      [
        'Nhà bếp',
        'Ấm siêu tốc 1,7 lít',
        320_000,
        { ...each('cái', '8930000300027'), warrantyMonths: 12 },
      ],
      [
        'Làm mát',
        'Quạt đứng 5 cánh',
        650_000,
        { ...each('cái', '8930000300034'), warrantyMonths: 24 },
      ],
      [
        'Dụng cụ',
        'Máy khoan cầm tay',
        1_250_000,
        { ...each('cái', '8930000300041'), warrantyMonths: 6 },
      ],
      ['Phụ kiện', 'Ổ cắm điện 6 lỗ', 145_000, each('cái', '8930000300058')],
    ],
    customers: [['Anh Tú sửa nhà', '0901000005', 5_000_000]],
  },
  {
    name: 'Vật Liệu Tám Hưng',
    trade: 'RETAIL',
    line: 'MATERIALS',
    address: 'Quốc lộ 1A, Tân An, Long An',
    ways: ['counter'],
    hours: [7, 8, 9, 13, 15, 16],
    items: [
      ['Xây thô', 'Xi măng', 90_000, each('bao')],
      ['Xây thô', 'Gạch ống', 1_500, each('viên')],
      ['Xây thô', 'Cát xây', 380_000, each('khối')],
      ['Sắt thép', 'Thép phi 10', 125_000, each('cây')],
      ['Hoàn thiện', 'Sơn nước 18 lít', 1_450_000, each('thùng')],
    ],
    customers: [
      ['Anh Thầu Năm', '0901000006', 50_000_000],
      ['Chú Ba xây nhà', '0901000007', 20_000_000],
    ],
  },
  {
    name: 'Salon Tóc Mây',
    trade: 'RETAIL',
    line: 'SERVICES',
    address: '19 Võ Văn Tần, Quận 3, TP.HCM',
    ways: ['counter'],
    hours: [9, 10, 11, 14, 15, 16, 18],
    items: [
      ['Tóc', 'Cắt tóc nữ', 120_000, service],
      ['Tóc', 'Cắt tóc nam', 80_000, service],
      ['Tóc', 'Nhuộm phủ bạc', 450_000, service],
      ['Chăm sóc', 'Gội đầu dưỡng sinh', 150_000, service],
      ['Sản phẩm', 'Dầu gội thảo dược', 190_000, each('chai', '8930000400017')],
    ],
    customers: [['Chị Lan', '0901000008', 0]],
    workers: ['Hoa', 'Minh', 'Yến'],
  },
  {
    name: 'Nhà Gạo Cà Phê & Đặc Sản',
    trade: 'BOTH',
    line: 'MIXED',
    address: '5 Trần Hưng Đạo, Đà Lạt',
    ways: ['counter', 'table', 'takeaway'],
    hours: [8, 9, 10, 12, 15, 16, 19],
    items: [
      ['Đồ uống', 'Cà phê sữa đá', 32_000],
      ['Đồ uống', 'Trà gừng nóng', 35_000],
      ['Món ăn', 'Bánh mì thịt', 35_000],
      ['Đặc sản', 'Cà phê rang xay 500 g', 160_000, each('gói', '8930000500014')],
      ['Đặc sản', 'Gạo lứt 2 kg', 95_000, each('túi', '8930000500021')],
    ],
    tables: [1, 2, 3, 4].map((n) => ['Trong nhà', `Bàn ${n}`] as [string, string]),
    byPartner: true,
  },
]

const none = id()
const [operator, owner, cashier] = await Promise.all([
  signIn('van.hanh'),
  signIn('chu.quan'),
  signIn('thu.ngan'),
])
const mine: { id: string; name: string }[] = await must(call(owner, none, 'GET', '/me/tenants'))
const known = (name: string) => mine.find((t) => t.name === name)?.id
const accept = (who: Person, code: string) =>
  must(call(who, none, 'POST', '/invitations/accept', { code }))

const AGENCY = 'Đại lý An Phát'
async function agency() {
  const found = known(AGENCY)
  if (found) return found
  const partner = id()
  const { code } = await must(
    call(operator, none, 'PUT', `/platform/partners/${partner}`, {
      name: AGENCY,
      taxCode: newTaxCode(),
      ownerEmail: owner.email,
    }),
  )
  await accept(owner, code)
  return partner
}

/** Số giả nhưng lần nào cũng giống nhau, để hai người chạy ra cùng một bộ số. */
function dice(seed: number) {
  let state = seed
  return (below: number) => {
    state = (state * 48_271) % 2_147_483_647
    return state % below
  }
}

async function open(shop: Shop, partner: string) {
  const tenant = id()
  const body = {
    name: shop.name,
    taxCode: newTaxCode(),
    ownerEmail: owner.email,
    storeName: 'Chi nhánh 1',
  }
  const { code } = await must(
    shop.byPartner
      ? call(owner, partner, 'PUT', `/partner/shops/${tenant}`, body)
      : call(operator, tenant, 'PUT', `/platform/tenants/${tenant}`, body),
  )
  await accept(owner, code)
  const api = (method: string, path: string, data?: unknown) =>
    must(call(owner, tenant, method, path, data))
  const [store] = await api('GET', '/stores')
  await api('PUT', `/stores/${store.id}`, {
    name: store.name,
    address: shop.address,
    phone: '0901 234 567',
    receiptNote: 'Cảm ơn, hẹn gặp lại!',
    version: store.version,
  })
  await api('PUT', '/trade', { trade: shop.trade, line: shop.line })
  const invited = await api('POST', '/invitations', {
    email: cashier.email,
    role: 'CASHIER',
    storeIds: [store.id],
  })
  await accept(cashier, invited.code)
  return { tenant, at: `/stores/${store.id}`, store: store.id as string, api }
}
type Opened = Awaited<ReturnType<typeof open>>

async function stockUp(shop: Shop, { at, api }: Opened) {
  const groups = new Map<string, string>()
  for (const [group] of shop.items) {
    if (groups.has(group)) continue
    groups.set(group, id())
    const body = { name: group, position: groups.size, active: true }
    await api('PUT', `/menu/categories/${groups.get(group)}`, body)
  }
  const items: { id: string; name: string; price: number; service: boolean; goods: boolean }[] = []
  for (const [i, [group, name, price, goods]] of shop.items.entries()) {
    const item = id()
    await api('PUT', `/menu/items/${item}`, {
      categoryId: groups.get(group),
      name,
      price,
      position: i + 1,
      active: true,
      optionGroupIds: [],
      ...(goods && { goods: { barcodes: [], ...goods } }),
    })
    items.push({ id: item, name, price, service: goods?.service ?? false, goods: Boolean(goods) })
  }
  const stock: { id: string; name: string }[] = await api('GET', `${at}/stock`)
  if (stock.length > 0) {
    const supplier = id()
    await api('PUT', `/suppliers/${supplier}`, {
      name: 'Nhà cung cấp Thành Công',
      phone: '0902 345 678',
      termDays: 30,
      active: true,
    })
    const receipt = id()
    const quantity = 200
    await api('PUT', `${at}/stock-documents/${receipt}`, {
      kind: 'RECEIPT',
      supplierId: supplier,
      lines: stock.map((s) => ({ stockItemId: s.id, quantity })),
    })
    await api('PUT', `${at}/stock-documents/${receipt}/bills/${id()}`, {
      supplierId: supplier,
      lines: stock.map((s) => {
        const price = items.find((i) => i.name === s.name)?.price ?? 0
        return { stockItemId: s.id, amount: Math.round(price * 0.7) * quantity }
      }),
    })
  }
  return items
}

/** Đẩy mọi thứ vừa bán hôm nay lùi `days` ngày, mỗi đơn về đúng giờ của nó. Chỉ dùng ở máy dev. */
function moveBack(tenant: string, days: number, orders: { id: string; hour: number }[]) {
  const at = (hour: number, minute: number) =>
    `((current_day - ${days}) + time '${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}') at time zone 'Asia/Ho_Chi_Minh'`
  const mine = `tenant_id = '${tenant}'`
  const steps = orders.flatMap(({ id: order, hour }, i) => {
    const minute = (i * 17) % 50
    const own = `${mine} and order_id = '${order}'`
    return [
      `update sales_order set opened_at = ${at(hour, minute)}, closed_at = ${at(hour, minute + 9)}, business_date = current_day - ${days} where ${mine} and id = '${order}';`,
      `update order_line set sent_at = ${at(hour, minute)}, updated_at = ${at(hour, minute + 5)}, ready_at = case when ready_at is not null then ${at(hour, minute + 5)} end where ${own};`,
      `update order_round set created_at = ${at(hour, minute)} where ${own};`,
      `update payment set created_at = ${at(hour, minute + 8)} where ${own};`,
    ]
  })
  const first = Math.min(...orders.map((o) => o.hour))
  const last = Math.max(...orders.map((o) => o.hour))
  sql(`do $$ declare current_day date := (now() at time zone 'Asia/Ho_Chi_Minh' - interval '4 hours')::date;
begin
${steps.join('\n')}
update cash_shift set business_date = current_day - ${days}, opened_at = ${at(first - 1, 45)}, closed_at = ${at(last + 1, 10)} where ${mine} and business_date = current_day;
update table_session set opened_at = opened_at - interval '${days} days', closed_at = closed_at - interval '${days} days' where ${mine} and closed_at is not null and opened_at > current_day;
update stock_entry set at = at - interval '${days} days', business_date = current_day - ${days} where ${mine} and business_date = current_day and kind = 'SOLD';
update order_number set business_date = current_day - ${days} where ${mine} and business_date = current_day;
end $$`)
}

async function trade(shop: Shop, opened: Opened, items: Awaited<ReturnType<typeof stockUp>>) {
  const { tenant, at, api } = opened
  const till = (method: string, path: string, body?: unknown) =>
    must(call(cashier, tenant, method, at + path, body))
  const roll = dice(shop.name.length * 7919)
  const drawer = id()
  await api('PUT', `${at}/drawers/${drawer}`, { name: 'Quầy chính', active: true })
  const tables: string[] = []
  for (const [i, [area, name, hourlyRate]] of (shop.tables ?? []).entries()) {
    const table = id()
    const body = { area, name, position: i + 1, active: true, ...(hourlyRate && { hourlyRate }) }
    await api('PUT', `${at}/tables/${table}`, body)
    tables.push(table)
  }
  const customers: { id: string; credit: number }[] = []
  for (const [name, phone, credit] of shop.customers ?? []) {
    const customer = id()
    await api('PUT', `/customers/${customer}`, {
      name,
      phone,
      marketing: false,
      creditLimit: credit,
      creditDays: 30,
    })
    customers.push({ id: customer, credit })
  }
  const workers: string[] = []
  for (const name of shop.workers ?? []) {
    const worker = id()
    await api('PUT', `${at}/workers/${worker}`, { name, active: true })
    workers.push(worker)
  }

  const kitchen = items.filter((i) => !i.goods)
  const shelf = items.filter((i) => i.goods)
  /** Món phải qua bếp không bán được ở quầy, nên mỗi lối bán bốc trong đúng phần của nó. */
  const basket = (from = kitchen.length > 0 ? kitchen : shelf) => {
    const picked = new Set<number>()
    const wanted = Math.min(from.length, 1 + roll(3))
    while (picked.size < wanted) picked.add(roll(from.length))
    return [...picked].map((i) => {
      const item = from[i]
      if (!item) throw new Error('Bốc nhầm món')
      return {
        itemId: item.id,
        optionIds: [],
        quantity: item.price < 2_000 ? 500 : item.service ? 1 : 1 + roll(2),
        ...(item.service && workers.length > 0 && { workerId: workers[roll(workers.length)] }),
      }
    })
  }
  let received = 0
  const settle = async (order: string) => {
    const { due } = await till('GET', `/orders/${order}`)
    if (due > 0) {
      await till('PUT', `/orders/${order}/payments/${id()}`, { amount: due, tendered: due })
      received += due
    }
  }
  /** Một đơn từ lúc gọi tới lúc xong. */
  const sell = async (way: Way) => {
    const lines = basket(way === 'counter' ? shelf : undefined)
    if (way === 'table') {
      const session = id()
      const { orderId } = await till('PUT', `/sessions/${session}`, {
        tableId: tables[roll(tables.length)],
      })
      await till('PUT', `/orders/${orderId}/rounds/${id()}`, { lines })
      const { lines: sent } = await till('GET', `/orders/${orderId}`)
      for (const line of sent) await serve(line.id)
      if (shop.line === 'KARAOKE') {
        seatedBack(session, 60 + roll(90))
        const { clocks } = await till('GET', `/sessions/${session}`)
        for (const c of clocks) await till('PUT', `/sessions/${session}/clocks/${c.id}/stopped`)
      }
      await settle(orderId)
      const after = await till('GET', `/orders/${orderId}`)
      if (after.status === 'OPEN') await till('PUT', `/sessions/${session}/closed`)
      return orderId as string
    }
    const order = id()
    const path = way === 'counter' ? 'counter-sales' : 'takeaways'
    await till('PUT', `/${path}/${order}`, { lines })
    await settle(order)
    const after = await till('GET', `/orders/${order}`)
    if (after.status === 'OPEN') await till('PUT', `/${path}/${order}/handed-over`)
    return order
  }
  const serve = async (line: string) => {
    for (const status of ['COOKING', 'READY', 'SERVED']) {
      await call(owner, tenant, 'PUT', `${at}/order-lines/${line}/status`, { status })
    }
  }
  const viaChannel = async () => {
    if (!shop.channel) return undefined
    const order = id()
    const path = kitchen.length > 0 ? 'takeaways' : 'counter-sales'
    const { due } = await till('PUT', `/${path}/${order}`, {
      channel: shop.channel,
      channelCode: `${shop.channel.slice(0, 2)}${10_000 + roll(80_000)}`,
      lines: basket(),
    })
    await till('PUT', `/orders/${order}/channel-payments/${id()}`, { amount: due })
    const after = await till('GET', `/orders/${order}`)
    if (after.status === 'OPEN') await till('PUT', `/${path}/${order}/handed-over`)
    return order
  }

  const OPENING = 500_000
  for (let days = 6; days >= 1; days--) {
    const shift = id()
    received = 0
    await till('PUT', `/shifts/${shift}`, { drawerId: drawer, openingCash: OPENING })
    const orders: { id: string; hour: number }[] = []
    for (const hour of shop.hours) {
      if (roll(5) === 0) continue
      const way = shop.ways[roll(shop.ways.length)] ?? 'counter'
      orders.push({ id: await sell(way), hour })
    }
    const online = await viaChannel()
    if (online) orders.push({ id: online, hour: 13 })
    // Một ngày đếm thiếu, để màn đối chiếu ca có thứ để xem.
    await till('PUT', `/shifts/${shift}/count`, {
      countedCash: OPENING + received - (days === 3 ? 20_000 : 0),
      ...(days === 3 && { note: 'Thối nhầm cho khách' }),
    })
    moveBack(tenant, days, orders)
  }

  // Hôm nay: ca đang mở, vài đơn đã xong, vài việc còn dở.
  await till('PUT', `/shifts/${id()}`, { drawerId: drawer, openingCash: OPENING })
  for (let i = 0; i < 4; i++) await sell(shop.ways[i % shop.ways.length] ?? 'counter')
  await viaChannel()
  for (const [i, table] of tables.slice(0, 3).entries()) {
    const session = id()
    const { orderId } = await till('PUT', `/sessions/${session}`, { tableId: table })
    await till('PUT', `/orders/${orderId}/rounds/${id()}`, { lines: basket() })
    seatedBack(session, 15 + i * 25)
  }
  const later = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()
  if (shop.line === 'EATERY' || shop.line === 'KARAOKE') {
    for (const [guestName, hours, guests] of [
      ['Anh Tuấn', 20, 6],
      ['Chị Hạnh', 26, 10],
    ] as const) {
      await till('PUT', `/bookings/${id()}`, {
        guestName,
        phone: '0901234567',
        guests,
        startsAt: later(hours),
        minutes: 120,
        tableId: null,
      })
    }
  }
  const cuts = items.filter((i) => i.service)
  if (workers.length > 0) {
    for (const [i, guestName] of ['Chị Lan', 'Cô Sáu', 'Anh Tuấn'].entries()) {
      await till('PUT', `/appointments/${id()}`, {
        guestName,
        phone: '0901234567',
        startsAt: later(i + 1),
        minutes: 60,
        workerId: workers[i],
        serviceIds: [cuts[i]?.id],
      })
    }
  }
  const debtor = customers.find((c) => c.credit > 1_000_000)
  if (debtor) {
    const sale = id()
    const { due } = await till('PUT', `/counter-sales/${sale}`, {
      customerId: debtor.id,
      lines: [{ itemId: items[0]?.id, optionIds: [], quantity: 5 }],
    })
    await till('PUT', `/orders/${sale}/credits/${id()}`, { customerId: debtor.id, amount: due })
    await api('PUT', `${at}/quotes/${id()}`, {
      title: 'Báo giá đợt 2',
      customerId: debtor.id,
      validUntil: later(24 * 14).slice(0, 10),
      lines: [{ itemId: items[1]?.id, quantity: 3 }],
    })
  }
}

const partner = await agency()
const todo = SHOPS.filter((s) => !known(s.name))
for (const s of SHOPS) if (known(s.name)) console.log(`Đã có ${s.name}, bỏ qua`)
await Promise.all(
  todo.map(async (shop) => {
    const opened = await open(shop, partner)
    await trade(shop, opened, await stockUp(shop, opened))
    console.log(`Xong ${shop.name}`)
  }),
)
