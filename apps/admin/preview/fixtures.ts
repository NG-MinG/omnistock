/** Dữ liệu cố ý xấu nhưng có thể xảy ra thật. Có kiểu theo API nên API đổi là báo lỗi ngay. */

import type {
  AppointmentView,
  AuditEntry,
  AuditPage,
  BillLoyalty,
  BookingView,
  Buffet,
  BuffetPlanView,
  CancelRequestView,
  CashApproval,
  ChannelAccount,
  ChannelListingView,
  View as ChannelPriceView,
  ClockView,
  CommissionLine,
  CommissionLineState,
  ConfigCopyPreview,
  ConfigDifference,
  ConfigVersionPage,
  CourierView,
  CustomerLedger,
  CustomerMatch,
  CustomerView,
  DayView,
  DebtLedger,
  Deliverer,
  DeliveryQuote,
  DepositLineKind,
  DepositView,
  DiscountRequestView,
  FloorTable,
  FormulaResult,
  FoundOrders,
  GuestInvoice,
  InvoiceDetail,
  InvoiceSummary,
  InvoiceView,
  Item,
  KitchenLine,
  ListedSchedule,
  MarginReport,
  Member,
  MemberLedger,
  Menu,
  MissingInvoice,
  MyPlan,
  MyTenantRole,
  OrderListEntry,
  OrderReturnsView,
  OrderView,
  OrderWarranties,
  OwedOrders,
  PartnerCommissions,
  PartnerNoteView,
  PartnerShop,
  PayoutView,
  PendingInvitation,
  PilotRequestView,
  PlanTermView,
  PlatformTenant,
  PriceGroupView,
  PrintLogView,
  PrintTemplateView,
  PrintView,
  ProgramView,
  PurchaseOrderView,
  QuoteEntry,
  QuoteView,
  RecipeView,
  ReturnView,
  RevenueYear,
  RiskAlertView,
  SalesReport,
  SessionView,
  SettingView,
  ShiftView,
  ShopReasons,
  ShopRoleView,
  SiteDebt,
  StockBatchView,
  StockCard,
  StockDocumentView,
  StockLevelView,
  StockLossReport,
  StockLotView,
  StockReportRow,
  StockTransfers,
  StoreChannelPriceView,
  StoreMenu,
  StoreRules,
  Suggestion,
  SupplierDebtView,
  SupportAccessView,
  TableCode,
  TableView,
  TemplateView,
  TrainingShop,
  VoucherUseView,
  VoucherView,
  WaitingRound,
  WebOrderView,
  WebShopView,
  WorkerPaymentDraft,
  WorkerPaymentView,
  WorkerView,
  WorkRow,
} from '../src/api/generated/api'
import { businessDay, shiftDay } from '../src/lib/format'
import { hoursLabel } from '../src/lib/hours'

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const LONG_DISH = 'Lẩu thái hải sản chua cay cỡ đại (5–6 người) kèm bún, rau, đậu hũ'
const LONG_NOTE = 'ít đường, nhiều đá, thêm trân châu trắng, không ống hút, dị ứng đậu phộng'

export const tenant = (role: MyTenantRole) =>
  shops(role).map((s) => ({
    ...s,
    roles: [s.role],
    denied: [],
    // Như API: trước khi khóa mềm, chỉ chủ quán và quản lý biết chuyện gói (docs/specs/TEN-4).
    ...(s.role !== 'OWNER' && s.role !== 'MANAGER' && { planState: 'NONE', planEndsOn: undefined }),
  }))
const shops = (role: MyTenantRole) => [
  {
    id: 'q1',
    kind: 'SHOP',
    name: 'Bún bò Huế Cô Ba Nguyễn Thị Minh Khai',
    logoId: 'logo',
    role,
    suspended: false,
    planState: 'ENDING',
    planEndsOn: daysAgo(-6),
    partnerName: 'Công ty TNHH Giải pháp Bán hàng Miền Nam',
  },
  { id: 'q2', kind: 'SHOP', name: 'Cà phê Sân Ga', role, suspended: false, planState: 'NONE' },
  {
    id: 'ht1',
    kind: 'SHOP',
    name: 'Lẩu dê Bảy Hiền',
    role: 'MANAGER',
    suspended: false,
    planState: 'NONE',
    partnerName: 'Công ty TNHH Giải pháp Bán hàng Miền Nam',
    supportUntil: ago(-60),
  },
  {
    id: 'th1',
    kind: 'SHOP',
    name: 'Tập huấn: Bún bò Huế Cô Ba Nguyễn Thị Minh Khai',
    logoId: 'logo',
    role,
    suspended: false,
    planState: 'NONE',
    trainingEndsAt: ago(-60 * 24 * 20),
  },
  {
    id: 'dl1',
    kind: 'PARTNER',
    name: 'Công ty TNHH Giải pháp Bán hàng Miền Nam',
    role: 'OWNER',
    suspended: false,
  },
]
export const trainingShop: TrainingShop = {
  id: 'th1',
  name: 'Tập huấn: Bún bò Huế Cô Ba Nguyễn Thị Minh Khai',
  endsAt: ago(-60 * 24 * 20),
}
const partnerShop = (id: string, name: string, steps: number, more: Partial<PartnerShop> = {}) => {
  const at = (i: number) => (steps >= i ? ago(60 * 24 * (30 - i)) : null)
  return {
    id,
    name,
    suspended: false,
    openedAt: ago(60 * 24 * 30),
    ownerJoinedAt: at(1),
    menuAddedAt: at(2),
    shiftOpenedAt: at(3),
    firstSoldAt: at(4),
    lastSoldOn: null,
    trade: 'FOOD' as const,
    tablesAddedAt: at(2),
    staffJoinedAt: at(4),
    contact: { person: 'Bà Nguyễn Thị Lan', phone: '0905 555 666', address: '12 Nguyễn Trãi' },
    ...more,
  }
}
const daysAgo = (n: number) => ago(60 * 24 * n).slice(0, 10)
export const partnerShops: PartnerShop[] = [
  partnerShop('p1', 'Cơm tấm Sườn Que', 0),
  partnerShop('p2', 'Công ty TNHH Một Thành Viên Thương Mại Dịch Vụ Ẩm Thực Hương Vị Miền Tây', 0),
  partnerShop('p3', 'Trà sữa Nhà Mèo', 1),
  partnerShop('p4', 'Phở Thìn Bờ Hồ', 2, { followUpOn: daysAgo(0) }),
  partnerShop('p5', 'Bánh mì Cô Hoa', 3, { followUpOn: daysAgo(-4) }),
  partnerShop('p6', 'Bún bò Huế Cô Ba Nguyễn Thị Minh Khai', 4, { lastSoldOn: daysAgo(0) }),
  partnerShop('p7', 'Cà phê Sân Ga', 4, { lastSoldOn: daysAgo(12), supportUntil: ago(-60) }),
  partnerShop('p8', 'Lẩu dê Bảy Hiền', 4, { lastSoldOn: daysAgo(3), suspended: true }),
]
export const partnerNotes: PartnerNoteView[] = [
  {
    id: 'g1',
    text: 'Chị Lan nhờ qua chỉ lại cách đóng ca cho hai bạn thu ngân mới, tiện thể xem lại giá phở đặc biệt trên thực đơn.',
    followUpOn: daysAgo(0),
    writtenBy: 'nguyenthiminhkhai.kinhdoanh@giaiphapbanhangmiennam.vn',
    writtenAt: ago(60 * 24 * 2),
  },
  {
    id: 'g2',
    text: 'Đã gọi, chủ quán bận, hẹn cuối tuần.',
    followUpOn: daysAgo(3),
    writtenBy: 'anh.tuan@saomai.vn',
    writtenAt: ago(60 * 24 * 6),
  },
]
const noTables = { areas: [], levels: [] }
export const shopTemplates: TemplateView[] = [
  {
    id: 'm1',
    name: 'Cà phê vỉa hè',
    line: 'CAFE',
    active: true,
    version: 0,
    content: {
      groups: [
        {
          name: 'Cà phê',
          dishes: [
            { name: 'Cà phê đen đá', price: 20_000 },
            { name: 'Cà phê sữa đá Sài Gòn pha phin truyền thống ly lớn', price: 1_250_000 },
          ],
        },
        { name: 'Nước đóng chai', dishes: [{ name: 'Nước suối', price: 10_000, unit: 'chai' }] },
      ],
      areas: [
        { name: 'Tầng trệt', called: 'Bàn', count: 10 },
        { name: 'Sân thượng nhìn ra sông Sài Gòn', called: 'Bàn', count: 5 },
      ],
      levels: [],
    },
  },
  {
    id: 'm2',
    name: 'Tạp hóa khu dân cư đông người, bán cả hàng khô và đồ uống lạnh',
    line: 'GROCERY',
    active: true,
    version: 0,
    content: { groups: [], ...noTables },
  },
  {
    id: 'm3',
    name: 'Quán nhậu',
    line: 'EATERY',
    active: false,
    version: 2,
    content: { groups: [], ...noTables },
  },
]
export const pilotRequests: PilotRequestView[] = [
  {
    id: 'dk1',
    name: 'Nguyễn Thị Lan',
    phone: '0912345678',
    trade: 'Quán ăn, cà phê',
    shopSize: '1 cửa hàng',
    note: 'Cuối ngày tiền chuyển khoản không khớp với bill, phải ngồi dò lại từng khoản tới khuya mà vẫn không biết bàn nào thiếu',
    createdAt: '2026-12-28T03:12:00Z',
    version: 0,
  },
  {
    id: 'dk2',
    name: 'Công Tằng Tôn Nữ Hoàng Nguyễn Phương Thảo Quỳnh Trang',
    phone: '02838123456',
    trade: 'Mỹ phẩm',
    shopSize: '2 đến 5 cửa hàng',
    createdAt: '2026-12-27T09:40:00Z',
    version: 0,
  },
  {
    id: 'dk3',
    name: 'Trần Văn Bình',
    phone: '0987654321',
    trade: 'Tạp hóa',
    shopSize: '1 cửa hàng',
    createdAt: '2026-12-26T02:00:00Z',
    outcome: 'INTERESTED',
    outcomeNote: 'Hẹn ghé cửa hàng sáng thứ Hai',
    handledAt: '2026-12-26T08:00:00Z',
    version: 1,
  },
  {
    id: 'dk4',
    name: 'Lê Hoa',
    phone: '0903111222',
    trade: 'Nhà thuốc',
    shopSize: 'Hơn 5 cửa hàng',
    createdAt: '2026-12-25T02:00:00Z',
    outcome: 'DECLINED',
    outcomeNote: 'Cần liên thông dược quốc gia',
    handledAt: '2026-12-25T08:00:00Z',
    version: 1,
  },
]
export const platformTenants: PlatformTenant[] = [
  {
    id: 'q1',
    kind: 'SHOP',
    partnerName: 'Công ty TNHH Giải pháp Bán hàng Miền Nam',
    name: 'Bún bò Huế Cô Ba Nguyễn Thị Minh Khai',
    taxCode: '0312345678',
    suspended: false,
    planState: 'ACTIVE',
    planName: 'Gói năm, 3 cửa hàng',
    planEndsOn: '2027-12-24',
    createdAt: '2026-12-20T03:00:00Z',
    contact: { person: 'Bà Lan', phone: '0905 555 666', address: '12 Nguyễn Trãi, Quận 1' },
  },
  {
    id: 'q3',
    kind: 'SHOP',
    name: 'Công ty TNHH Một Thành Viên Thương Mại Dịch Vụ Ẩm Thực Hương Vị Miền Tây',
    taxCode: '0312345678-001',
    suspended: true,
    planState: 'NONE',
    suspendedReason: 'Hai người cùng nhận là chủ quán, chờ giấy đăng ký kinh doanh bản gốc',
    suspendedAt: '2026-12-22T08:00:00Z',
    createdAt: '2026-11-02T03:00:00Z',
    contact: {},
  },
  {
    id: 'q2',
    kind: 'SHOP',
    name: 'Cà phê Sân Ga',
    taxCode: '079123456789',
    suspended: false,
    planState: 'READ_ONLY',
    planName: 'Dùng thử',
    planEndsOn: '2026-11-30',
    contact: {},
  },
  {
    id: 'dl1',
    kind: 'PARTNER',
    name: 'Công ty TNHH Giải pháp Bán hàng Miền Nam',
    taxCode: '0309876543',
    suspended: false,
    planState: 'NONE',
    createdAt: '2026-10-05T03:00:00Z',
    contact: {},
  },
]
export const stores = [
  {
    id: 's1',
    name: 'Chi nhánh Nguyễn Thị Minh Khai',
    receiptNote: 'Wi-Fi: HungThinh_Khach, mật khẩu 88889999\nMở cửa 6:00 tới 22:30 mỗi ngày',
    address: 'Tầng trệt, Chung cư Cao ốc Hưng Thịnh, 217/12B Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    phone: '(028) 3822 1234',
    version: 1,
  },
  { id: 's2', name: 'Chi nhánh 2' },
]

let nextTable = 0
const table = (name: string, area: string, over: Partial<FloorTable> = {}): FloorTable => ({
  id: `t${++nextTable}`,
  area,
  name,
  surcharge: 0,
  hourlyRate: 0,
  sessionId: null,
  openedAt: null,
  joinedTo: null,
  bills: 0,
  ordered: false,
  total: 0,
  due: 0,
  waiting: 0,
  ready: 0,
  pendingCancels: 0,
  billPrinted: false,
  guests: null,
  ...over,
})
const seated = (minutes: number, total: number, over: Partial<FloorTable> = {}) => ({
  sessionId: `p${++nextTable}`,
  openedAt: ago(minutes),
  bills: 1,
  ordered: true,
  total,
  due: total,
  ...over,
})
export const floor: FloorTable[] = [
  table('Bàn 1', 'Tầng trệt', seated(48, 385_000, { ready: 2, waiting: 1, guests: 4 })),
  table('Bàn 2', 'Tầng trệt', seated(20, 0)),
  table('Bàn 3', 'Tầng trệt', seated(12, 145_000, { waiting: 3, guests: 2 })),
  table('Bàn 4', 'Tầng trệt', seated(0, 0, { ordered: false })),
  table('Bàn 5', 'Tầng trệt', {
    booking: {
      id: 'b1',
      guestName: 'Chị Nguyễn Thị Phương Lan – công ty Hoàng Gia',
      guests: 8,
      startsAt: ago(-55),
    },
  }),
  table('Bàn 6', 'Tầng trệt', seated(95, 1_240_000, { billPrinted: true })),
  table('Bàn 7', 'Tầng trệt', {
    sessionId: 'pgop',
    openedAt: ago(48),
    joinedTo: 'Phòng lạnh VIP 2 – cạnh cửa sổ',
  }),
  table('Bàn 8', 'Tầng trệt', seated(30, 90_000, { pendingCancels: 1, ready: 1, waiting: 2 })),
  table(
    'Phòng lạnh VIP 2 – cạnh cửa sổ',
    'Tầng 2',
    seated(312, 12_500_000, { due: 0, bills: 3, surcharge: 100_000, guests: 24 }),
  ),
  table('1', 'Tầng 2'),
  table('Sân thượng 12', 'Tầng 2', { surcharge: 50_000 }),
  table('Phòng hát 1', 'Tầng 3', { hourlyRate: 180_000 }),
  table(
    'Phòng hát 2 – loa JBL, 20 người, có ban công',
    'Tầng 3',
    seated(95, 385_000, { hourlyRate: 180_000, clock: { startedAt: ago(95), amount: 315_000 } }),
  ),
  table('Bida 1', 'Tầng 3', {
    ...seated(130, 130_000, { ordered: false, hourlyRate: 60_000 }),
    clock: { startedAt: ago(130), stoppedAt: ago(6), amount: 130_000 },
  }),
]

export const workers: WorkerView[] = [
  {
    id: 'w1',
    name: 'Hoa',
    active: true,
    commissionPercent: 30,
    rates: [
      { itemId: 'm31', percent: 50 },
      { itemId: 'cũ', percent: 0 },
    ],
    weeklyOff: [1, 7],
    daysOff: [shiftDay(businessDay(), 3), shiftDay(businessDay(), 9)],
    version: 0,
  },
  {
    id: 'w2',
    name: 'Nguyễn Hoàng Minh Tuấn, kỹ thuật viên chính',
    active: true,
    commissionPercent: 35,
    version: 1,
  },
  { id: 'w3', name: 'Yến', active: true, commissionPercent: 0, version: 0 },
  { id: 'w4', name: 'Bảo', active: false, commissionPercent: 25, version: 2 },
]
const workerPayment = (
  id: string,
  from: number,
  to: number,
  amount: number,
  over: Partial<WorkerPaymentView> = {},
): WorkerPaymentView => ({
  id,
  workerId: 'w1',
  from: shiftDay(businessDay(), from),
  to: shiftDay(businessDay(), to),
  paid: amount * 3,
  amount,
  createdBy: 'nguyenthiphuonganh.quanlychinhanh2',
  createdAt: ago((-to - 1) * 1440),
  latest: false,
  ...over,
})
export const workerPayments: WorkerPaymentView[] = [
  workerPayment('p3', -14, -8, 2_480_000, { latest: true, createdBy: 'lan' }),
  workerPayment('p2', -14, -8, 2_510_000, { voidedAt: ago(9000) }),
  workerPayment('p1', -21, -15, 2_105_000),
]
export const workerPaymentDraft: WorkerPaymentDraft = {
  from: shiftDay(businessDay(), -7),
  to: shiftDay(businessDay(), -1),
  continues: true,
  services: 61,
  paid: 9_120_000,
  amount: 2_712_000,
  openOrder: 'Quầy 14',
}
const appointment = (
  id: string,
  startsAt: string,
  over: Partial<AppointmentView>,
): AppointmentView => ({
  id,
  startsAt,
  guestName: 'Anh Tuấn',
  phone: '0901234567',
  minutes: 60,
  workerId: 'w1',
  workerName: 'Hoa',
  services: [{ itemId: 'm31', name: 'Cắt tóc' }],
  note: null,
  status: 'BOOKED',
  reason: null,
  version: 0,
  ...over,
})
export const appointments: AppointmentView[] = [
  appointment('l1', ago(150), { guestName: 'Cô Sáu', phone: '•••112', status: 'ARRIVED' }),
  appointment('l6', ago(95), {
    guestName: 'Chị Bích Trâm',
    phone: '•••478',
    status: 'ARRIVED',
    order: { id: 'o1', label: 'Quầy 12' },
  }),
  appointment('l2', ago(14), { guestName: 'Chị Mai', phone: null, services: [] }),
  appointment('l3', ago(-55), {
    guestName: 'Chị Nguyễn Thị Phương Lan – công ty Hoàng Gia',
    minutes: 150,
    workerId: 'w2',
    workerName: 'Nguyễn Hoàng Minh Tuấn, kỹ thuật viên chính',
    services: [
      { itemId: 'm31', name: 'Gội đầu dưỡng sinh 60 phút kèm massage vai gáy' },
      { itemId: 'm16', name: 'Nhuộm phủ bạc toàn đầu, không amoniac' },
    ],
    note: 'Da đầu nhạy cảm, tránh thuốc có amoniac, khách muốn ngồi gần cửa sổ',
  }),
  appointment('l4', ago(130), {
    workerId: 'w2',
    workerName: 'Nguyễn Hoàng Minh Tuấn, kỹ thuật viên chính',
    phone: '•••900',
    status: 'CANCELLED',
    reason: 'GUEST_CANCELLED',
  }),
  appointment('l5', ago(-200), { guestName: 'Chú Hùng', workerId: null, workerName: null }),
]

const booking = (id: string, over: Partial<BookingView>): BookingView => ({
  id,
  guestName: 'Anh Tuấn',
  phone: '0901234567',
  guests: 4,
  startsAt: ago(-120),
  minutes: 120,
  tableId: null,
  tableName: null,
  note: null,
  status: 'BOOKED',
  reason: null,
  sessionId: null,
  fromWeb: false,
  version: 0,
  ...over,
})
export const requestedBookings: BookingView[] = [
  booking('r1', {
    startsAt: ago(-1500),
    guestName: 'Chị Trần Thị Bích Ngọc – họp mặt lớp 12A',
    guests: 24,
    status: 'REQUESTED',
    fromWeb: true,
    note: 'Cần chỗ để xe hơi, có 3 bé dưới 5 tuổi, xin ngồi gần cửa ra vào',
  }),
  booking('r2', {
    startsAt: ago(-4300),
    guestName: 'Anh Phúc',
    status: 'REQUESTED',
    fromWeb: true,
  }),
]
export const myBookings = [
  {
    id: 'g1',
    state: 'CONFIRMED',
    guests: 4,
    startsAt: ago(-1500),
    note: 'Cần chỗ để xe hơi, có 3 bé dưới 5 tuổi',
    placedAt: ago(200),
  },
  { id: 'g2', state: 'REJECTED', guests: 30, startsAt: ago(3000), note: null, placedAt: ago(5000) },
]
export const bookings: BookingView[] = [
  booking('b4', {
    startsAt: ago(150),
    guestName: 'Cô Sáu',
    phone: '•••112',
    status: 'SEATED',
    sessionId: 'p1',
    tableId: 't1',
    tableName: 'Bàn 1',
  }),
  booking('b5', { startsAt: ago(130), phone: '•••900', status: 'NO_SHOW', guests: 2 }),
  booking('b2', { startsAt: ago(14), guestName: 'Chú Hùng', tableId: 't3', tableName: 'Bàn 3' }),
  booking('b1', {
    startsAt: ago(-55),
    guestName: 'Chị Nguyễn Thị Phương Lan – công ty Hoàng Gia',
    guests: 8,
    tableId: 't5',
    tableName: 'Phòng lạnh VIP 2 – cạnh cửa sổ',
    note: 'Sinh nhật bé, cần 2 ghế trẻ em, để bánh kem trong tủ mát trước 18 giờ',
  }),
  booking('b3', { startsAt: ago(-200), phone: null, guests: 120 }),
  booking('b6', {
    startsAt: ago(-60),
    guestName: 'Chị Mai',
    phone: '•••345',
    status: 'CANCELLED',
    reason: 'GUEST_CANCELLED',
  }),
]

export const waitingRounds: WaitingRound[] = [
  {
    id: 'r1',
    tableName: 'Bàn 5',
    sessionId: null,
    total: 245_000,
    createdAt: ago(2),
    lines: [
      { name: LONG_DISH, options: [], note: null, quantity: 1, amount: 200_000, inTicket: false },
      {
        name: 'Trà sữa',
        options: ['Lớn'],
        note: LONG_NOTE,
        quantity: 1,
        amount: 45_000,
        inTicket: false,
      },
    ],
  },
]

/** Ảnh quán tự chụp, đúng món đó. Món không có ở đây là món quán chưa chụp. */
const PHOTOS: Record<string, string> = {
  m2: 'bun',
  m6: 'lau',
  m8: 'goi',
  m10: 'goi',
  m14: 'caphe',
  m16: 'nuocloc',
  m28: 'bun',
  m32: 'thitbo',
}
const item = (id: string, name: string, price: number, over: Partial<Item> = {}): Item => ({
  id,
  name,
  description: null,
  price,
  usualPrice: price,
  sharedPrice: price,
  hasStorePrice: false,
  soldOut: false,
  soldOutByOptions: false,
  shortOfStock: false,
  channelPrices: [],
  notSoldOn: [],
  lacksOptionsOn: [],
  needsKitchen: !over.goods,
  service: !!over.goods?.service,
  parts: [],
  optionGroupIds: [],
  // Phải coi được cả món có ảnh lẫn món chưa có trong cùng danh sách.
  photoId: PHOTOS[id] ?? null,
  ...over,
})
const SHIRT = 'Áo thun cotton cổ tròn in logo Bún bò Huế Cô Ba phiên bản kỷ niệm'
const shirts = ['Đen', 'Trắng'].flatMap((color, c) =>
  ['M', 'L', 'XL'].map((size, s) => ({
    itemId: `m${20 + c * 3 + s}`,
    values: [color, size],
    price: size === 'XL' ? 189_000 : 169_000,
    codes: color === 'Đen' ? [`20000000000${s}${[8, 5, 2][s]}`] : [],
    soldOut: color === 'Trắng' && size === 'M',
  })),
)
const goods = (unit: string, ...barcodes: string[]) => ({ unit, barcodes })
export const menu: StoreMenu = {
  buffets: [],
  categories: [
    {
      id: 'c1',
      name: 'Món chính',
      serving: true,
      ticketOnly: false,
      tickets: false,
      items: [
        item('m1', 'Bún bò Huế', 55_000, { description: 'Bắp bò, giò heo, chả cua' }),
        item('m2', 'Bún bò đặc biệt', 60_000, {
          usualPrice: 75_000,
          schedule: 'Giờ vàng buổi chiều cho khách ngồi tại quán',
        }),
        item('m3', 'Phở bò', 50_000, { hasStorePrice: true, sharedPrice: 45_000 }),
        item('m4', 'Cơm', 10_000, { shortOfStock: true }),
        item('m5', 'Bún chả', 45_000, { soldOut: true }),
        item('m6', LONG_DISH, 1_250_000),
        item('m7', 'Bánh xèo miền Tây', 60_000),
        item('m28', 'Combo trưa', 79_000, {
          parts: [
            { itemId: 'm1', name: 'Bún bò Huế', quantity: 1 },
            { itemId: 'm9', name: 'Chả giò', quantity: 1 },
            { itemId: 'm13', name: 'Trà đá', quantity: 2 },
          ],
        }),
        item('m29', 'Combo gia đình 4 người ăn no kèm tráng miệng cuối tuần', 399_000, {
          soldOut: true,
          soldOutPart: 'Bún chả',
          parts: [
            { itemId: 'm5', name: 'Bún chả', quantity: 4 },
            { itemId: 'm6', name: LONG_DISH, quantity: 1 },
          ],
        }),
      ],
    },
    {
      id: 'c2',
      name: 'Khai vị',
      hours: { from: '06:00', to: '10:00', days: [1, 2, 3, 4, 5] },
      serving: false,
      ticketOnly: false,
      tickets: false,
      items: [
        item('m8', 'Gỏi cuốn tôm thịt', 35_000),
        item('m9', 'Chả giò', 40_000),
        item('m10', 'Nộm bò khô', 45_000),
      ],
    },
    {
      id: 'c3',
      name: 'Đồ uống',
      serving: true,
      ticketOnly: false,
      tickets: false,
      items: [
        item('m11', 'Trà sữa', 35_000, { optionGroupIds: ['g1'] }),
        item('m12', 'Bia Hà Nội', 20_000),
        item('m13', 'Trà đá', 0),
        item('m14', 'Cà phê sữa đá', 29_000),
      ],
    },
    {
      id: 'c4',
      name: 'Tráng miệng',
      serving: true,
      ticketOnly: false,
      tickets: false,
      items: [item('m15', 'Chè khúc bạch', 30_000)],
    },
    {
      id: 'c5',
      name: 'Hàng bán lẻ',
      serving: true,
      ticketOnly: false,
      tickets: false,
      items: [
        item('m16', 'Nước suối 500 ml', 10_000, {
          goods: {
            ...goods('chai', '4006381333931'),
            tiers: [
              { from: 12, price: 9_000 },
              { from: 48, price: 8_500 },
            ],
          },
        }),
        item('m31', 'Gói quà, thắt nơ theo yêu cầu', 15_000, {
          goods: { ...goods('lần'), service: true },
        }),
        item('m17', 'Nước suối, thùng 24 chai', 210_000, {
          goods: { ...goods('thùng', 'NS-THUNG'), pack: { itemId: 'm16', size: 24 } },
        }),
        ...shirts.map((v) =>
          item(v.itemId, `${SHIRT} (${v.values.join(', ')})`, v.price, {
            goods: goods('cái', ...v.codes),
            productId: 'sp1',
            photoId: null,
            soldOut: v.soldOut,
          }),
        ),
        item('m32', 'Ba chỉ bò Mỹ cắt lát', 185_000, {
          goods: goods('kg', '2000017'),
          measure: 'KILOGRAM',
        }),
        item('m27', 'Khăn lạnh', 3_000, { goods: goods('gói'), soldOut: true }),
      ],
    },
  ],
  products: [
    {
      id: 'sp1',
      name: SHIRT,
      photoId: null,
      axes: ['Màu', 'Cỡ'],
      variants: shirts.map(({ itemId, values }) => ({ itemId, values })),
    },
  ],
  optionGroups: [
    {
      id: 'g1',
      name: 'Cỡ ly',
      minSelect: 1,
      maxSelect: 1,
      options: [
        {
          id: 'o1',
          name: 'Vừa',
          price: 0,
          notSoldOn: [],
          withheld: false,
          soldOut: false,
          shortOfStock: false,
        },
        {
          id: 'o2',
          name: 'Lớn',
          price: 10_000,
          notSoldOn: ['QR', 'GRABFOOD'],
          withheld: false,
          soldOut: false,
          shortOfStock: false,
        },
        {
          id: 'o2b',
          name: 'Ly mang về cỡ đại có quai xách',
          price: 25_000,
          notSoldOn: ['DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'QR', 'GRABFOOD'],
          withheld: true,
          soldOut: false,
          shortOfStock: false,
        },
      ],
    },
  ],
}

const line = {
  roundId: 'r',
  options: [],
  note: null,
  goods: false,
  wasted: false,
  service: false,
  ticket: false,
  replaced: false,
  sentAt: ago(20),
} satisfies Partial<OrderView['lines'][number]>
export const order: OrderView = {
  id: 'd1',
  number: 41,
  kind: 'DINE_IN',
  channel: 'DIRECT',
  label: 'Bàn 1',
  status: 'OPEN',
  businessDate: '2026-12-23',
  openedAt: ago(48),
  subtotal: 1_535_000,
  servicePercent: 5,
  serviceFee: 67_050,
  timeCharge: 0,
  surcharge: 50_000,
  total: 1_458_050,
  paid: 200_000,
  refunded: 0,
  due: 1_258_050,
  billPrints: 1,
  mergedInto: null,
  awaitingReturn: false,
  bills: [{ id: 'd1', label: 'Bàn 1', main: true, total: 1_458_050, due: 1_258_050 }],
  discounts: [
    {
      id: 'g1',
      kind: 'MANUAL',
      lineId: 'l3',
      percent: null,
      value: 45_000,
      reason: 'APOLOGY',
      note: null,
      pending: false,
    },
    {
      id: 'g2',
      kind: 'MANUAL',
      lineId: null,
      percent: 10,
      value: 149_000,
      reason: 'REGULAR_CUSTOMER',
      note: null,
      pending: false,
    },
    {
      id: 'g3',
      kind: 'MANUAL',
      lineId: 'l2',
      percent: null,
      value: 1_125_000,
      reason: 'OTHER',
      note: 'Khách đặt tiệc 40 người tuần sau, chị Lan đã hứa tặng',
      pending: true,
    },
  ],
  lines: [
    {
      ...line,
      id: 'l1',
      name: 'Bún bò Huế',
      unitPrice: 55_000,
      quantity: 3,
      amount: 165_000,
      status: 'SERVED',
    },
    {
      ...line,
      id: 'l2',
      name: LONG_DISH,
      unitPrice: 1_250_000,
      quantity: 1,
      amount: 1_250_000,
      status: 'PREPARING',
    },
    {
      ...line,
      id: 'l3',
      name: 'Trà sữa',
      options: ['Lớn'],
      note: LONG_NOTE,
      unitPrice: 45_000,
      quantity: 1,
      amount: 45_000,
      giftId: 'g1',
      status: 'READY',
    },
    {
      ...line,
      id: 'l4',
      name: 'Bún bò đặc biệt',
      unitPrice: 75_000,
      quantity: 1,
      amount: 75_000,
      status: 'SENT',
      pendingCancel: { id: 'x', reason: 'TOO_SLOW', requestedBy: 'u1', appliesFrom: ago(1) },
    },
    {
      ...line,
      id: 'l5',
      name: 'Bia Hà Nội',
      unitPrice: 20_000,
      quantity: 2,
      amount: 40_000,
      status: 'VOIDED',
      wasted: true,
    },
  ],
}
export const payments = [
  {
    id: 'pm1',
    method: 'CASH',
    amount: 200_000,
    roundedOff: 0,
    tendered: 200_000,
    change: 0,
    createdAt: ago(10),
    refunds: [],
  },
  {
    id: 'pm2',
    method: 'CREDIT',
    amount: 50_000,
    roundedOff: 0,
    tendered: 50_000,
    change: 0,
    customer: 'Chị Nguyễn Thị Ngọc Phương Thảo, công ty bên cạnh',
    createdAt: ago(6),
    refunds: [],
  },
]

const cook = (
  id: string,
  orderLabel: string,
  name: string,
  quantity: number,
  status: KitchenLine['status'],
  minutes: number,
  over: Partial<KitchenLine> = {},
): KitchenLine => ({
  id,
  orderId: orderLabel,
  roundId: `r-${orderLabel}`,
  orderLabel,
  station: 'Bếp nóng',
  name,
  options: [],
  quantity,
  note: null,
  status,
  sentAt: ago(minutes),
  readyAt: null,
  canUndoReady: false,
  cancelRequestId: null,
  ...over,
})
export const kitchen: KitchenLine[] = [
  cook('k1', 'Bàn 3', 'Bún bò Huế', 2, 'SENT', 24),
  cook('k2', 'Bàn 8', 'Trà sữa', 1, 'SENT', 13, {
    station: 'Bar',
    options: ['Lớn'],
    note: LONG_NOTE,
  }),
  cook('k3', 'Bàn 8', 'Bún chả', 1, 'SENT', 4, { cancelRequestId: 'x1' }),
  cook('k8', 'Bàn 8', LONG_DISH, 2, 'SENT', 4),
  cook('k4', 'Phòng lạnh VIP 2 – cạnh cửa sổ', LONG_DISH, 12, 'PREPARING', 18),
  cook('k5', 'Bàn 1', 'Chả giò', 1, 'PREPARING', 6, { note: 'không hành' }),
  cook('k9', 'Bàn 1', 'Phở bò', 2, 'PREPARING', 6),
  cook('k6', 'Bàn 1', 'Bún bò đặc biệt', 2, 'READY', 15, { readyAt: ago(3) }),
  cook('k7', 'Phòng lạnh VIP 2 – cạnh cửa sổ', LONG_DISH, 1, 'READY', 16, {
    readyAt: ago(1),
    canUndoReady: true,
  }),
]

const shift = (over: Partial<ShiftView>): ShiftView => ({
  id: 'ca1',
  drawerName: 'Quầy chính',
  cashier: 'nguyenthiphuonganh.quanlychinhanh2',
  businessDate: '2026-12-23',
  openingCash: 500_000,
  openedAt: ago(500),
  closedAt: null,
  closeNote: null,
  movements: [],
  ...over,
})
export const openShift = shift({
  movements: [
    {
      id: 'mv1',
      kind: 'PAY_OUT',
      amount: 80_000,
      reason: 'Mua đá và gas mini',
      status: 'PENDING',
      createdAt: ago(60),
    } as never,
    {
      id: 'mv3',
      kind: 'PAY_OUT',
      amount: 35_000,
      reason: 'Mua chanh, ớt ngoài chợ',
      status: 'APPROVED',
      allowed: true,
      createdAt: ago(48),
    } as never,
    {
      id: 'mv2',
      kind: 'DEBT_PAID',
      amount: 300_000,
      reason: '',
      customer: 'Chú Hùng sửa xe đầu ngõ',
      status: 'APPROVED',
      createdAt: ago(35),
    } as never,
  ],
})
export const day: DayView = {
  date: '2026-12-23',
  pendingApprovals: 2,
  sales: {
    completedOrders: 64,
    openOrders: 5,
    sales: 12_485_000,
    discounted: 1_034_500,
    serviceFees: 412_300,
    surcharges: 150_000,
    timeCharges: 0,
    refunded: 50_000,
    cancelledItems: 7,
    cancelledAmount: 340_000,
    wastedAmount: 120_000,
    refusedCancels: 45_000,
    hours: [
      [6, 9, 620_000],
      [7, 14, 1_130_000],
      [8, 7, 540_000],
      [10, 2, 165_000],
      [11, 13, 3_480_000],
      [12, 15, 4_950_000],
      [13, 4, 1_600_000],
    ].map(([hour = 0, orders = 0, sales = 0]) => ({ hour, orders, sales })),
  },
  shifts: [
    shift({
      closedAt: ago(5),
      result: {
        sales: 6_150_000,
        payIns: 0,
        payOuts: 80_000,
        refunds: 50_000,
        safeDrops: 5_000_000,
        expected: 1_520_000,
        counted: 1_490_000,
        difference: -30_000,
        roundedOff: 1_750,
      } as never,
    }),
    shift({ id: 'ca2', drawerName: 'Quầy tầng 2', cashier: 'minh' }),
  ],
}
/** Tổng khớp nhau theo ngày, giờ, loại và người, như máy chủ trả. */
export function salesReport(from: string, to: string): SalesReport {
  const days = Array.from(
    { length: (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 },
    (_, i) => ({
      date: new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10),
      orders: 40 + ((i * 17) % 31),
      sales: 8_000_000 + ((i * 2_370_000) % 9_100_000),
    }),
  ).filter((_, i) => i % 7 !== 3)
  const orders = days.reduce((n, d) => n + d.orders, 0)
  const sales = days.reduce((n, d) => n + d.sales, 0)
  const split = (parts: number[]) =>
    parts.map((part, i) =>
      i > 0
        ? { orders: Math.round(orders * part), sales: Math.round(sales * part) }
        : {
            orders: orders - parts.slice(1).reduce((n, p) => n + Math.round(orders * p), 0),
            sales: sales - parts.slice(1).reduce((n, p) => n + Math.round(sales * p), 0),
          },
    )
  const at = <T>(rows: T[], i: number) => rows[i] as T
  const hours = split([0.05, 0.04, 0.06, 0.02, 0.21, 0.24, 0.05, 0.02, 0.03, 0.11, 0.13, 0.04])
  const kinds = split([0.78, 0.22])
  const sources = split([0.71, 0.24, 0.05])
  const staff = split([0.55, 0.3, 0.147, 0.003])
  return {
    buffets: [],
    totals: {
      orders,
      sales,
      services: 24_640_000,
      goods: sales - 24_640_000 - 2_318_000,
      discounted: 4_120_000,
      serviceFees: 2_318_000,
      surcharges: 850_000,
      timeCharges: 0,
      refunded: 350_000,
      cancelledItems: 31,
      cancelledAmount: 1_640_000,
      wastedAmount: 420_000,
    },
    previous: {
      from: new Date(2 * Date.parse(from) - Date.parse(to) - 86_400_000).toISOString().slice(0, 10),
      to: new Date(Date.parse(from) - 86_400_000).toISOString().slice(0, 10),
      partial: true,
      orders: Math.round(orders * 0.9),
      sales: Math.round(sales * 0.89),
    },
    guests: { tables: 318, counted: 276, guests: 912, sales: 112_440_000 },
    days,
    hours: [6, 7, 8, 10, 11, 12, 13, 16, 17, 18, 19, 1].map((hour, i) => ({
      hour,
      ...at(hours, i),
    })),
    kinds: [
      { kind: 'DINE_IN', ...at(kinds, 0) },
      { kind: 'TAKEAWAY', ...at(kinds, 1) },
    ],
    channels: [
      { channel: 'DIRECT', ...at(sources, 0) },
      { channel: 'SHOPEE', ...at(sources, 1) },
      { channel: 'ZALO', ...at(sources, 2) },
    ],
    staff: ['lan', 'nguyenthiphuonganh.quanlychinhanh2', 'minh', 'Trần Đức'].map((name, i) => ({
      userId: `u${i}`,
      name,
      ...at(staff, i),
    })),
    items: (
      [
        ['m6', LONG_DISH, 31, 38_750_000, 0],
        ['m1', 'Bún bò Huế', 412, 22_660_000, 3],
        ['m3', 'Phở bò', 205, 10_250_000, 0],
        ['cu1', 'Set trưa văn phòng', 44, 3_960_000, 0],
        ['m12', 'Bia Hà Nội', 168, 3_360_000, 12],
        ['m32', 'Ba chỉ bò Mỹ cắt lát', 9, 2_312_500, 0],
        ['m8', 'Gỏi cuốn tôm thịt', 61, 2_135_000, 0],
        ['m4', 'Cơm', 97, 970_000, 0],
        ['m15', 'Chè khúc bạch', 2, 60_000, 1],
        ['m13', 'Trà đá', 530, 0, 0],
      ] as const
    ).map(([itemId, name, quantity, amount, gifts]) => ({
      itemId,
      name,
      quantity,
      amount,
      gifts,
      giftAmount: gifts * 20_000,
      measured: itemId === 'm32' ? 12_500 : 0,
      giftMeasured: 0,
      ...(itemId === 'm32' && { measure: 'KILOGRAM' as const }),
    })),
    priceGroups: [
      { group: 'Thợ', userId: 'u0', name: 'lan', orders: 38, saved: 4_215_000 },
      {
        group: 'Đại lý cấp một khu vực miền Tây',
        userId: 'u1',
        name: 'nguyenthiphuonganh.quanlychinhanh2',
        orders: 6,
        saved: 1_980_000,
      },
    ],
    workers: [
      {
        workerId: 'w1',
        name: 'Hoa',
        services: 61,
        paid: 9_120_000,
        refunded: 80_000,
        commission: 2_712_000,
      },
      {
        workerId: 'w2',
        name: 'Nguyễn Hoàng Minh Tuấn, kỹ thuật viên chính',
        services: 48,
        paid: 8_400_000,
        refunded: 0,
        commission: 2_940_000,
      },
      { workerId: null, name: null, services: 3, paid: 240_000, refunded: 0, commission: 0 },
    ],
  }
}
export const nothingSold = ({ previous }: SalesReport): SalesReport => ({
  buffets: [],
  totals: {
    orders: 0,
    sales: 0,
    services: 0,
    goods: 0,
    discounted: 0,
    serviceFees: 0,
    surcharges: 0,
    timeCharges: 0,
    refunded: 0,
    cancelledItems: 0,
    cancelledAmount: 0,
    wastedAmount: 0,
  },
  previous: { ...previous, orders: 0, sales: 0 },
  guests: { tables: 0, counted: 0, guests: 0, sales: 0 },
  days: [],
  hours: [],
  kinds: [],
  channels: [],
  staff: [],
  items: [],
  priceGroups: [],
  workers: [],
})
const counted = (id: string, businessDate: string, difference: number, over = {}) =>
  shift({
    id,
    businessDate,
    openedAt: `${businessDate}T00:00:00Z`,
    closedAt: `${businessDate}T07:30:00Z`,
    result: {
      sales: 6_150_000,
      payIns: 0,
      payOuts: 80_000,
      refunds: 50_000,
      safeDrops: 5_000_000,
      expected: 1_820_000,
      counted: 1_820_000 + difference,
      difference,
      roundedOff: 2_250,
      onCredit: 850_000,
      byChannel: 412_000,
      debtPaid: 300_000,
      depositsIn: 500_000,
      depositsOut: 0,
      byDeposit: 2_000_000,
    },
    ...over,
  })
export const closedShifts = [
  counted('c5', '2026-12-23', -30_000),
  counted('c4', '2026-12-22', 0, { cashier: 'minh', drawerName: 'Quầy tầng 2' }),
  counted('c3', '2026-12-22', 0),
  counted('c2', '2026-12-21', 2_000, { cashier: 'minh' }),
  counted('c1', '2026-12-20', -1_250_000),
]
/** Cùng thứ, tuần trước. */
export const dayBefore: DayView = {
  ...day,
  date: '2026-12-16',
  sales: {
    ...day.sales,
    hours: day.sales.hours.map((h, i) => ({
      ...h,
      sales: h.sales - (i % 3) * 90_000 + (i % 2) * 150_000,
    })),
  },
}
const listed = (over: Partial<OrderListEntry>): OrderListEntry => ({
  id: 'd1',
  number: 41,
  kind: 'DINE_IN',
  channel: 'DIRECT',
  label: 'Bàn 1',
  status: 'OPEN',
  businessDate: '2026-12-23',
  openedAt: ago(20),
  closedAt: null,
  openedBy: 'lan',
  items: 4,
  waiting: 0,
  ready: 0,
  pendingCancels: 0,
  awaitingReturn: false,
  billPrinted: false,
  total: 385_000,
  discount: 0,
  paid: 0,
  refunded: 0,
  due: 385_000,
  ...over,
})
const takeaway = (number: number, guest: string, over: Partial<OrderListEntry>) =>
  listed({
    id: `m${number}`,
    number,
    kind: 'TAKEAWAY',
    label: `Mang đi ${number}${guest && ` – ${guest}`}`,
    openedBy: 'minh',
    items: 2,
    total: 125_000,
    due: 125_000,
    ...over,
  })
export const openOrders: OrderListEntry[] = [
  takeaway(44, 'Chị Hạnh chung cư Hoàng Anh tầng 12', { ready: 2, due: 0, paid: 125_000 }),
  listed({ number: 38, label: 'Phòng lạnh VIP 2 – cạnh cửa sổ', id: 'd3', openedAt: ago(95) }),
  listed({ ready: 1, waiting: 2, openedAt: ago(48) }),
  takeaway(45, '', { openedAt: ago(6) }),
  takeaway(46, 'Lan', { waiting: 2, openedAt: ago(4) }),
  takeaway(47, '', {
    channel: 'SHOPEE',
    channelCode: '241223KTPQ8M2X',
    label: 'Shopee 47 – 241223KTPQ8M2X',
    openedAt: ago(3),
  }),
  listed({ number: 43, label: 'Bàn 6', id: 'd2', waiting: 5, total: 1_240_000, due: 1_240_000 }),
  listed({ number: 40, label: 'Bàn 3', id: 'd4', waiting: 1, pendingCancels: 1 }),
  listed({ number: 39, label: 'Bàn 2', id: 'd5', due: 0, paid: 385_000, openedAt: ago(70) }),
]
const SITE = 'Nhà xưởng Nguyễn Hoàng Bình Chánh lô B12'
const BUILDER = 'Công ty TNHH Xây dựng Thương mại Nguyễn Hoàng Minh'
const quoted = (id: string, number: number, over: Partial<QuoteEntry>): QuoteEntry => ({
  id,
  number,
  title: 'Nhà anh Tư',
  customerName: null,
  validUntil: '2026-12-30',
  state: 'WAITING',
  createdAt: ago(3000),
  total: 18_400_000,
  delivered: 0,
  ...over,
})
export const quotes: QuoteEntry[] = [
  quoted('b4', 14, {}),
  quoted('b1', 13, {
    title: SITE,
    customerName: BUILDER,
    state: 'PARTLY',
    total: 1_285_400_000,
    delivered: 612_700_000,
  }),
  quoted('b3', 12, { title: 'Quán cà phê chị Hạnh', state: 'EXPIRED', validUntil: '2026-12-18' }),
  quoted('b5', 11, { title: 'Sửa bếp cô Sáu', state: 'DONE', delivered: 18_400_000 }),
  quoted('b6', 10, { title: 'Nhà trọ Phú Lâm', state: 'CLOSED', delivered: 4_200_000 }),
]
export const quote: QuoteView = {
  id: 'b1',
  number: 13,
  title: SITE,
  customerId: 'k1',
  customerName: BUILDER,
  priceGroupId: null,
  note: 'Giao từng đợt, gọi trước một ngày. Xe tải lớn không vào được hẻm sau 16 giờ.',
  validUntil: '2026-12-30',
  state: 'PARTLY',
  createdBy: 'Nguyễn Thị Minh Khai',
  createdAt: ago(3000),
  total: 23_099_996,
  delivered: 12_699_996,
  lines: [
    {
      itemId: 'm17',
      name: 'Nước suối, thùng 24 chai',
      quantity: 100,
      delivered: 60,
      listPrice: 210_000,
      price: 200_000,
    },
    {
      itemId: 'm31',
      name: 'Gói quà, thắt nơ theo yêu cầu',
      quantity: 200,
      delivered: 40,
      listPrice: 15_000,
      price: 15_000,
    },
    {
      itemId: 'm16',
      name: 'Nước suối 500 ml',
      quantity: 12,
      delivered: 12,
      listPrice: 9_000,
      price: 8_333,
    },
  ],
  orders: [
    listed({ id: 'd2', kind: 'COUNTER', label: SITE, total: 8_699_996, due: 8_699_996 }),
    listed({
      id: 'c1',
      kind: 'COUNTER',
      label: SITE,
      status: 'COMPLETED',
      openedAt: ago(1500),
      total: 4_000_000,
      paid: 4_000_000,
      due: 0,
    }),
  ],
}
export const expiredQuote: QuoteView = {
  ...quote,
  id: 'b3',
  number: 12,
  title: 'Quán cà phê chị Hạnh',
  customerId: null,
  customerName: null,
  note: null,
  validUntil: '2026-12-18',
  state: 'EXPIRED',
  delivered: 0,
  lines: quote.lines.map((l) => ({ ...l, delivered: 0 })),
  orders: [],
}
export const orders: OrderListEntry[] = [
  ...openOrders.slice(0, 3),
  listed({
    id: 'c1',
    number: 37,
    label: 'Phòng lạnh VIP 2 – cạnh cửa sổ',
    status: 'COMPLETED',
    openedAt: ago(180),
    items: 42,
    total: 12_500_000,
    discount: 1_250_000,
    paid: 12_500_000,
    due: 0,
  }),
  takeaway(36, 'Hoa', { status: 'COMPLETED', openedAt: ago(200), paid: 125_000, due: 0 }),
  listed({
    id: 'c2',
    number: 35,
    label: 'Bàn 3',
    status: 'COMPLETED',
    openedAt: ago(220),
    total: 145_000,
    paid: 195_000,
    refunded: 50_000,
    due: 0,
  }),
  takeaway(34, '', { status: 'CANCELLED', openedAt: ago(240), items: 0, total: 0, due: 0 }),
]
const boughtToGo = order.lines.slice(0, 2)
export const takeawayOrder: OrderView = {
  ...order,
  id: 'm44',
  number: 44,
  kind: 'TAKEAWAY',
  label: 'Mang đi 44 – Chị Hạnh chung cư Hoàng Anh tầng 12',
  subtotal: 125_000,
  servicePercent: 0,
  serviceFee: 0,
  timeCharge: 0,
  surcharge: 0,
  total: 125_000,
  paid: 125_000,
  due: 0,
  billPrints: 0,
  bills: [],
  discounts: [],
  lines: boughtToGo.map(({ pendingCancel: _, ...l }) => ({ ...l, status: 'READY' as const })),
}

const wish = {
  kind: 'MANUAL',
  orderId: 'd1',
  itemName: null,
  quantity: null,
  percent: null,
  note: null,
  billPrinted: false,
  requestedBy: 'lan',
  requestedAt: ago(2),
  needsOwner: false,
  canDecide: true,
} satisfies Partial<DiscountRequestView>
export const discounts: DiscountRequestView[] = [
  {
    ...wish,
    id: 'g3',
    orderLabel: 'Phòng lạnh VIP 2 – cạnh cửa sổ',
    itemName: LONG_DISH,
    quantity: 1,
    value: 1_250_000,
    totalAfter: 285_000,
    reason: 'OTHER',
    note: 'Khách đặt tiệc 40 người tuần sau, chị Lan đã hứa tặng',
    billPrinted: true,
    needsOwner: true,
    canDecide: false,
  },
  {
    ...wish,
    id: 'g4',
    orderLabel: 'Bàn 3',
    percent: 15,
    value: 36_750,
    totalAfter: 208_250,
    reason: 'REGULAR_CUSTOMER',
  },
  {
    ...wish,
    id: 'g5',
    kind: 'VOUCHER',
    orderLabel: 'Bàn 11',
    value: 50_000,
    totalAfter: 410_000,
    reason: 'PROMOTION',
    note: 'TETDOANVIEN2027',
    billPrinted: true,
  },
  {
    ...wish,
    id: 'g6',
    kind: 'POINTS',
    orderLabel: 'Mang đi 12',
    value: 24_000,
    totalAfter: 96_000,
    reason: 'REGULAR_CUSTOMER',
    billPrinted: true,
  },
]

export const cancels: CancelRequestView[] = [
  {
    id: 'x1',
    orderId: 'd1',
    orderLabel: 'Bàn 8',
    itemName: LONG_DISH,
    options: [],
    quantity: 1,
    amount: 1_250_000,
    lineStatus: 'PREPARING',
    goods: false,
    reason: 'OTHER',
    note: 'Khách nhận điện thoại phải về gấp, đã xin lỗi quán',
    requestedBy: 'lan',
    requestedAt: ago(3),
    needsManager: true,
    canDecide: true,
  },
  {
    id: 'x2',
    orderId: 'd1',
    orderLabel: 'Bàn 3',
    itemName: 'Phở bò',
    options: [],
    quantity: 1,
    amount: 50_000,
    lineStatus: 'SENT',
    goods: false,
    reason: 'CUSTOMER_CHANGED',
    note: null,
    requestedBy: 'bạn',
    requestedAt: ago(1),
    needsManager: false,
    canDecide: false,
    appliedAt: ago(1),
  },
  {
    id: 'x3',
    orderId: 'd1',
    orderLabel: 'Quầy 52',
    itemName: 'Nước suối 500 ml',
    options: [],
    quantity: 2,
    amount: 20_000,
    lineStatus: 'READY',
    goods: true,
    reason: 'WRONG_ORDER',
    note: null,
    requestedBy: 'lan',
    requestedAt: ago(1),
    needsManager: true,
    canDecide: true,
  },
]
/** Đơn quầy đã bán hai hôm trước, nay khách mang hàng tới. */
const SHIRT_XL = `${SHIRT} (Đen, XL)`
const returnBase: ReturnView = {
  id: 'e1',
  orderId: 'q52',
  orderLabel: 'Quầy 52',
  soldAt: ago(60 * 52),
  status: 'PENDING',
  amount: 378_000,
  toCustomer: 0,
  toDebt: 0,
  reason: 'NOT_SUITABLE',
  note: null,
  requestedBy: 'nguyenthiphuonganh.quanlychinhanh2',
  requestedAt: ago(6),
  decidedBy: null,
  lines: [
    { name: SHIRT_XL, options: [], quantity: 1, amount: 189_000, condition: 'RESELLABLE' },
    { name: SHIRT_XL, options: [], quantity: 1, amount: 189_000, condition: 'DAMAGED' },
  ],
  exchange: {
    orderId: 'e1',
    label: 'Quầy 58',
    open: true,
    total: 588_000,
    due: 588_000,
    lines: [
      { name: `${SHIRT} (Trắng, L)`, options: [], quantity: 2 },
      { name: 'Nước suối, thùng 24 chai', options: [], quantity: 1 },
    ],
  },
  canDecide: true,
}
const { exchange: _, ...withoutExchange } = returnBase
const plainReturn: ReturnView = {
  ...withoutExchange,
  id: 'e2',
  status: 'APPROVED',
  amount: 10_000,
  toCustomer: 10_000,
  reason: 'OTHER',
  note: 'Chai bị rò nước từ lúc mua, khách chụp ảnh gửi trước',
  requestedAt: ago(60 * 30),
  decidedBy: 'lan',
  lines: [
    {
      name: 'Nước suối 500 ml',
      options: [],
      quantity: 1,
      amount: 10_000,
      condition: 'NOT_RETURNED',
    },
  ],
  canDecide: false,
}
const bought = { options: [], goods: true, returned: 0, refunded: 0 }
export const returnDesk: OrderReturnsView = {
  available: 1_210_000,
  needsManager: false,
  lines: [
    { ...bought, lineId: 'b1', itemId: 'm18', name: SHIRT_XL, quantity: 4, paid: 756_000 },
    {
      ...bought,
      lineId: 'b2',
      itemId: 'm16',
      name: 'Nước suối 500 ml',
      quantity: 3,
      paid: 30_000,
      returned: 1,
      refunded: 10_000,
    },
    {
      ...bought,
      lineId: 'b3',
      itemId: 'm2',
      name: LONG_DISH,
      options: ['Lớn', 'Ít cay'],
      goods: false,
      quantity: 1,
      paid: 434_000,
    },
    {
      ...bought,
      lineId: 'b4',
      itemId: 'm27',
      name: 'Khăn lạnh',
      quantity: 2,
      paid: 6_000,
      returned: 2,
      refunded: 6_000,
    },
  ],
  returns: [],
}
export const returnHistory: OrderReturnsView = {
  ...returnDesk,
  returns: [plainReturn, returnBase],
}
export const exchangeReturns: OrderReturnsView = {
  available: 0,
  needsManager: false,
  lines: [],
  returns: [{ ...returnBase, canDecide: false }],
}
const depositLine = (kind: DepositLineKind, amount: number, minutes: number, over = {}) => ({
  kind,
  amount,
  actor: 'Nguyễn Thị Thanh Hương',
  at: ago(minutes),
  ...over,
})
const deposit = (id: string, amount: number, left: number, over: Partial<DepositView> = {}) => ({
  id,
  guestName: 'Cô Sáu',
  phone: '0901234567',
  note: 'Tiệc 20 người, tầng 2',
  amount,
  left,
  waiting: 0,
  takenBy: 'huong',
  takenAt: ago(1500),
  lines: [depositLine('TAKEN', amount, 1500)],
  ...over,
})
export const deposits: DepositView[] = [
  deposit('k1', 12_000_000, 8_500_000, {
    guestName: 'Công ty TNHH Một thành viên Thương mại Dịch vụ Hoàng Gia',
    note: 'Tiệc tất niên 120 người, đặt trước 15 phần cho trẻ em, có 3 người ăn chay',
    lines: [
      depositLine('TAKEN', 12_000_000, 4000),
      depositLine('USED', 3_500_000, 300, { orderLabel: 'Phòng lạnh VIP 2 – tầng 3' }),
    ],
  }),
  deposit('k2', 500_000, 0, { guestName: 'Anh Tuấn', waiting: 500_000, note: null }),
  deposit('k3', 300_000, 300_000, { phone: null }),
  deposit('k4', 400_000, 0, {
    guestName: 'Chị Hoa',
    note: null,
    lines: [
      depositLine('TAKEN', 400_000, 9000),
      depositLine('KEPT', 400_000, 100, { note: 'Khách không tới, đã báo trước điều kiện' }),
    ],
  }),
  deposit('k5', 200_000, 0, {
    guestName: 'Bác Năm',
    lines: [
      depositLine('TAKEN', 200_000, 6000),
      depositLine('USED', 200_000, 90, { orderLabel: 'Bàn 6' }),
    ],
  }),
]
export const approvals: CashApproval[] = [
  {
    id: 'a0',
    kind: 'DEPOSIT_OUT',
    amount: 500_000,
    reason: 'Khách báo hủy trước 2 ngày',
    depositor: 'Anh Tuấn',
    requestedBy: 'huong',
    requestedAt: ago(12),
    canDecide: true,
    toDebt: 0,
  },
  {
    id: 'e1',
    kind: 'RETURN',
    orderLabel: 'Quầy 52',
    amount: 378_000,
    reason: returnBase.reason,
    requestedBy: returnBase.requestedBy,
    requestedAt: returnBase.requestedAt,
    canDecide: true,
    toDebt: 0,
    returned: returnBase,
  },
  {
    id: 'a1',
    kind: 'REFUND',
    orderLabel: 'Bàn 6',
    amount: 50_000,
    reason: 'Món nguội',
    requestedBy: 'minh',
    requestedAt: ago(8),
    canDecide: true,
    toDebt: 30_000,
  },
  {
    id: 'a2',
    kind: 'REFUND',
    orderLabel: 'Shopee 47 – 241223KTPQ8M2X',
    amount: 0,
    reason: 'Khách báo thiếu hàng',
    requestedBy: 'lan',
    requestedAt: ago(5),
    canDecide: true,
    toDebt: 125_000,
    channel: 'SHOPEE',
  },
]
const alert = (over: Partial<RiskAlertView>): RiskAlertView => ({
  id: 'n1',
  rule: 'CANCEL_AFTER_BILL',
  orderId: 'd1',
  orderLabel: 'Bàn 6',
  people: ['nguyenthiphuonganh.quanlychinhanh2', 'lan'],
  amount: 1_250_000,
  hits: 1,
  sample: 1,
  usual: 0,
  raisedAt: ago(25),
  ...over,
})
export const alerts: RiskAlertView[] = [
  alert({}),
  alert({
    id: 'n2',
    rule: 'CANCEL_RATE',
    orderId: null,
    orderLabel: null,
    people: ['minh'],
    hits: 9,
    sample: 40,
    usual: 3,
  }),
  alert({
    id: 'n9',
    rule: 'POINTS_OFTEN',
    orderId: null,
    orderLabel: null,
    customer: 'Chị Nguyễn Thị Ngọc Phương Thảo, công ty bên cạnh, phòng kế toán',
    people: ['minh'],
    amount: 1_840_000,
    hits: 4,
    sample: 4,
  }),
  alert({
    id: 'n4',
    rule: 'CASH_DIFFERENCE',
    orderId: null,
    orderLabel: null,
    people: ['minh'],
    amount: 210_000,
    hits: 3,
    sample: 5,
    usual: 0,
  }),
  alert({
    id: 'n15',
    rule: 'TICKETS_SHORT',
    orderLabel: 'Bàn 9',
    people: ['lan', 'minh'],
    amount: 298_000,
    hits: 2,
    sample: 6,
  }),
  alert({
    id: 'n16',
    rule: 'CHANNEL_PRICE_LOW',
    orderId: null,
    orderLabel: null,
    people: ['minh'],
    amount: 12_450_000,
    hits: 38,
    sample: 38,
    usual: 625,
  }),
  alert({
    id: 'n14',
    rule: 'GROUP_PRICE_OFTEN',
    orderId: null,
    orderLabel: null,
    customer: 'Đại lý Hoàng Gia Phát, chợ đầu mối Bình Điền',
    people: ['minh'],
    amount: 460_000,
    hits: 5,
    sample: 5,
  }),
  alert({
    id: 'n10',
    rule: 'CLOCK_STOPPED_EARLY',
    orderId: null,
    orderLabel: null,
    people: ['Nguyễn Thị Phương Anh (phuonganh@congtytnhhthuongmai.com.vn)'],
    amount: 1_250_000,
    hits: 4,
    sample: 12,
  }),
  alert({
    id: 'n11',
    rule: 'DEPOSIT_ELSEWHERE',
    orderLabel: 'Phòng VIP Hoa Hồng tầng 3',
    amount: 2_000_000,
    people: ['minh'],
  }),
  alert({ id: 'n5', rule: 'DISCOUNT_AFTER_BILL', amount: 180_000, people: ['Nguyễn Thị Lan'] }),
  alert({
    id: 'n6',
    rule: 'STOCK_LOSS',
    orderId: null,
    orderLabel: null,
    people: ['Hùng kho', 'Nguyễn Thị Phương Anh (phuonganh@congtytnhhthuongmai.com.vn)'],
    amount: 3_450,
    usual: 186,
    stockItem: { name: 'Thăn nội bò Úc nhập khẩu loại đặc biệt cắt lát sẵn', unit: 'g' },
  }),
  alert({
    id: 'n8',
    rule: 'GUEST_REPORT',
    orderLabel: 'Bàn 12',
    amount: 480_000,
    guestReport: { problem: 'WRONG_TOTAL', asked: 1_180_000 },
    message:
      'Bill giấy có thêm khăn lạnh và hai lon bia bàn tôi không gọi, hỏi thì bảo tính vậy. '.repeat(
        3,
      ),
  }),
  alert({
    id: 'n15',
    rule: 'GUEST_REPORT',
    orderLabel: 'Bàn 3',
    amount: 0,
    people: ['lan'],
    guestReport: { problem: 'ODD_ACCOUNT', asked: null },
  }),
  alert({
    id: 'n3',
    rule: 'STAFF_TIP',
    orderId: null,
    orderLabel: null,
    people: [],
    amount: 0,
    message: 'Ca tối qua có người lấy tiền khách rồi mới hủy món. '.repeat(4),
  }),
]

export const invitations: PendingInvitation[] = [
  {
    id: 'lm1',
    email: 'tranthibichngoc.thungancatoi@congtytnhhthuongmai.com.vn',
    name: 'Trần Thị Bích Ngọc (thu ngân ca tối, chi nhánh 2)',
    role: 'CASHIER',
    storeIds: ['s1'],
    invitedBy: 'Nguyễn Hoàng Thị Phương Anh (quản lý chi nhánh 2)',
    expiresAt: new Date(Date.now() + 50 * 3_600_000).toISOString(),
    expired: false,
  },
  {
    id: 'lm2',
    email: 'bep.moi@gmail.com',
    role: 'KITCHEN',
    storeIds: ['s1', 's2'],
    expiresAt: ago(60 * 5),
    expired: true,
  },
]

const entry = (
  seq: number,
  minutes: number,
  action: AuditEntry['action'],
  more: Partial<AuditEntry> = {},
): AuditEntry => ({ seq, at: ago(minutes), actorName: 'Lan', action, changes: [], ...more })

export const auditPage: AuditPage = {
  next: 12,
  entries: [
    entry(24, 3, 'MENU_ITEM_CHANGED', {
      subject: 'Phở bò',
      changes: [{ field: 'PRICE', from: '45000', to: '50000' }],
    }),
    entry(23, 9, 'ITEM_CANCELLED', {
      actorName: 'Nguyễn Hoàng Thị Phương Anh (quản lý chi nhánh 2)',
      subject: 'Lẩu thái hải sản đặc biệt nồi lớn cho 6 tới 8 người ăn kèm bún tươi và rau',
      storeName: 'Chi nhánh Nguyễn Thị Minh Khai',
      order: { id: 'd1', storeId: 's1' },
      changes: [
        { field: 'AMOUNT', to: '1250000' },
        { field: 'BILL_PRINTED', to: 'true' },
        { field: 'QUANTITY', to: '1' },
        { field: 'REASON', to: 'CUSTOMER_CHANGED' },
        { field: 'REQUESTED_BY', to: 'Lê Quốc Bảo' },
      ],
    }),
    entry(22, 14, 'SHIFT_CLOSED', {
      storeName: 'Chi nhánh 1',
      changes: [
        { field: 'CASHIER', to: 'Lan' },
        { field: 'COUNTED', to: '2320000' },
        { field: 'DIFFERENCE', to: '-180000' },
        { field: 'EXPECTED', to: '2500000' },
      ],
    }),
    entry(21, 30, 'MEMBER_ACCESS_CHANGED', {
      subject: 'Lê Quốc Bảo',
      changes: [
        { field: 'ROLE', from: 'WAITER', to: 'MANAGER' },
        { field: 'STORES', from: 'Chi nhánh 1', to: 'Chi nhánh 1, Chi nhánh 2' },
      ],
    }),
    entry(20, 45, 'SHOP_ROLE_CHANGED', {
      subject: 'Thu ngân kiêm kho',
      changes: [{ field: 'DENIED', to: 'DISCOUNT, RETURN' }],
    }),
    entry(19, 60, 'SUPPORT_VIEWED', {
      actorName: null,
      changes: [{ field: 'SECTION', to: 'MENU' }],
    }),
    entry(18, 60 * 26, 'PRINT_TEMPLATE_CHANGED', {
      storeName: 'Chi nhánh 1',
      changes: [
        { field: 'KIND', to: 'BILL' },
        { field: 'LAYOUT', from: 'STK 0123 456 789', to: 'STK 0987 654 321\nHẹn gặp lại' },
      ],
    }),
    entry(17, 60 * 27, 'SETTING_CHANGED', {
      subject: 'SERVE_FIRST',
      changes: [{ field: 'VALUE', from: 'STANDARD', to: '1' }],
    }),
    entry(16, 60 * 28, 'CUSTOMER_DEBT_PAID', { changes: [{ field: 'AMOUNT', to: '-150000' }] }),
    entry(15, 60 * 29, 'WORKER_PAID', {
      changes: [
        { field: 'PERIOD', from: '2026-12-01', to: '2026-12-15' },
        { field: 'AMOUNT', to: '1240000' },
      ],
    }),
    entry(14, 60 * 50, 'TABLES_JOINED', {
      changes: [{ field: 'VALUE', from: 'Bàn 1', to: 'Bàn 2' }],
      order: { id: 'd1', storeId: 's1' },
    }),
    entry(12, 60 * 51, 'OTHER'),
  ],
}

export const members: Member[] = [
  {
    userId: 'u1',
    email: 'chu.quan@gmail.com',
    role: 'OWNER',
    active: true,
    storeIds: [],
    profile: {},
  },
  {
    userId: 'u2',
    name: 'Nguyễn Hoàng Thị Phương Anh (quản lý chi nhánh 2)',
    email: 'nguyenthiphuonganh.quanlychinhanh2@congtytnhhthuongmai.com.vn',
    role: 'MANAGER',
    active: true,
    storeIds: ['s1', 's2'],
    profile: {},
  },
  {
    userId: 'u3',
    name: 'Lan',
    email: 'lan@gmail.com',
    role: 'WAITER',
    shopRoleId: 'vt1',
    active: true,
    storeIds: ['s1'],
    profile: {},
  },
  {
    userId: 'u4',
    email: 'hung@gmail.com',
    role: 'CASHIER',
    active: false,
    storeIds: ['s1'],
    profile: {},
  },
  // Quán đông người: đủ hai trang.
  ...[
    'Trần Minh Đức',
    'Phạm Thu Hà',
    'Lê Quốc Bảo',
    'Vũ Thị Mai',
    'Đỗ Văn Sơn',
    'Hồ Ngọc Ánh',
  ].flatMap((name, i): Member[] =>
    (['WAITER', 'KITCHEN', 'CASHIER', 'WAREHOUSE'] as const).map((role, j) => ({
      userId: `n${i}${j}`,
      name: j === 0 ? name : `${name} ${j + 1}`,
      email: `nhan.vien${i}${j}@gmail.com`,
      role,
      active: true,
      storeIds: ['s1'],
      profile: {
        phone: '0903 333 444',
        startedOn: '2026-01-05',
        note: 'Làm được ca tối, thứ Bảy. Xin nghỉ sáng Chủ nhật.',
      },
      ...(j === 0 && i < 3 && { photoId: `anh${i}` }),
    })),
  ),
]
export const session = {
  id: 'p1',
  tableId: 't1',
  tableName: 'Bàn 1',
  orderId: 'd1',
  openedAt: ago(48),
  closedAt: null,
  guests: 4,
  joined: [],
  closedBills: [],
  clocks: [] as ClockView[],
}

const clock = (id: string, tableName: string, over: Partial<ClockView>): ClockView => ({
  id,
  sessionId: 'pgio',
  tableName,
  hourlyRate: 180_000,
  minuteStep: 15,
  startedAt: ago(95),
  stoppedAt: null,
  minutes: 105,
  amount: 315_000,
  parts: [{ minutes: 105, hourlyRate: 180_000 }],
  resumable: false,
  ...over,
})
/** Đổi từ bida sang phòng hát, gộp thêm một phòng đã dừng giờ. */
export const timedSession = {
  ...session,
  id: 'pgio',
  tableName: 'Phòng hát 2 – loa JBL, 20 người, có ban công',
  orderId: 'dgio',
  clocks: [
    clock('g1', 'Bida 1', { startedAt: ago(135), stoppedAt: ago(95), minutes: 40, amount: 40_000 }),
    clock('g2', 'Phòng hát 2 – loa JBL, 20 người, có ban công', {
      amount: 382_500,
      parts: [
        { minutes: 60, hourlyRate: 180_000 },
        { minutes: 45, hourlyRate: 270_000 },
      ],
    }),
    clock('g3', 'Phòng hát 3', {
      startedAt: ago(80),
      stoppedAt: ago(20),
      minutes: 60,
      amount: 180_000,
      resumable: true,
    }),
  ],
}

/** Bàn gộp hai bàn khác, có ba bill, đang xem bill không giảm giá. */
export const joinedSession = {
  ...session,
  id: 'pgop',
  orderId: 'dgop',
  joined: [
    { sessionId: 'p7', tableId: 't7', tableName: 'Bàn 7', orderId: 'dgop3' },
    { sessionId: 'p9', tableId: 't9', tableName: 'Phòng lạnh VIP 2 – cạnh cửa sổ', orderId: null },
  ],
}
/** Khách của bill chính đã về; bill 2 vừa thu đủ, bill 3 chưa. */
export const partedSession = {
  ...session,
  id: 'pdong',
  orderId: 'ddong',
  closedBills: [{ id: 'd1', label: 'Bàn 1', main: true, total: 1_408_050 }],
}
export const timedOrder: OrderView = {
  ...order,
  id: 'dgio',
  label: 'Phòng hát 2 – loa JBL, 20 người, có ban công',
  timeCharge: 220_000,
  total: order.total + 220_000,
  due: order.due + 220_000,
}
export const partedOrder: OrderView = {
  ...order,
  id: 'ddong',
  label: 'Bàn 1, bill 2',
  paid: order.subtotal,
  servicePercent: 0,
  serviceFee: 0,
  timeCharge: 0,
  surcharge: 0,
  total: order.subtotal,
  due: 0,
  discounts: [
    {
      id: 'u1',
      kind: 'VOUCHER',
      lineId: null,
      percent: null,
      value: 50_000,
      reason: 'PROMOTION',
      note: 'TETDOANVIEN2027',
      pending: false,
    },
    {
      id: 'u2',
      kind: 'POINTS',
      lineId: null,
      percent: null,
      value: 24_000,
      reason: 'REGULAR_CUSTOMER',
      note: null,
      pending: true,
    },
  ],
  lines: order.lines
    .filter((l) => l.status !== 'VOIDED' && !l.pendingCancel)
    .map((l) => ({
      ...l,
      giftId: null,
      from: null,
      status: 'SERVED' as const,
    })),
  bills: [
    { id: 'ddong', label: 'Bàn 1, bill 2', main: false, total: order.subtotal, due: 0 },
    { id: 'ddong3', label: 'Bàn 1, bill 3', main: false, total: 145_000, due: 145_000 },
  ],
}

export const joinedOrder: OrderView = {
  ...order,
  id: 'dgop',
  servicePercent: 0,
  serviceFee: 0,
  surcharge: 0,
  timeCharge: 0,
  paid: 0,
  total: order.subtotal,
  due: order.subtotal,
  discounts: [],
  lines: order.lines.map((l, i) => ({
    ...l,
    giftId: null,
    from: i === 1 ? 'Phòng lạnh VIP 2 – cạnh cửa sổ' : null,
  })),
  bills: [
    { id: 'dgop', label: 'Bàn 1', main: true, total: order.subtotal, due: order.subtotal },
    { id: 'dgop2', label: 'Bàn 1, bill 2', main: false, total: 145_000, due: 0 },
    { id: 'dgop3', label: 'Bàn 7', main: false, total: 12_500_000, due: 12_500_000 },
  ],
}

const partLabel = (p: { name: string; quantity: number }) =>
  p.quantity === 1 ? p.name : `${p.quantity} × ${p.name}`
export const guestMenu = {
  tenantId: 'q1',
  categories: menu.categories.map((c) => ({
    id: c.id,
    name: c.name,
    hours: c.hours ? hoursLabel(c.hours) : null,
    serving: c.serving,
    ticketOnly: c.ticketOnly,
    items: c.items.map(
      ({
        id,
        name,
        description,
        price,
        usualPrice,
        schedule,
        soldOut,
        optionGroupIds,
        photoId,
        parts,
      }) => ({
        usualPrice: schedule ? usualPrice : null,
        schedule: schedule ?? null,
        parts: parts.map(partLabel),
        photoId: photoId ?? null,
        id,
        name,
        description: description ?? null,
        price,
        soldOut,
        optionGroupIds,
        goods: false,
      }),
    ),
  })),
  optionGroups: menu.optionGroups,
  buffets: [],
}
export const guestTable = {
  storeName: 'Bún bò Huế Cô Ba, Chi nhánh Nguyễn Thị Minh Khai',
  logoId: 'logo',
  address: stores[0]?.address,
  phone: stores[0]?.phone,
  tableName: 'Bàn 1',
  servicePercent: 5,
  surcharge: 50_000,
  hourlyRate: 60_000,
  nextRate: { at: '2026-12-24T11:00:00Z', hourlyRate: 90_000 },
  minuteStep: 15,
  clocks: [],
  open: true,
  confirmed: true,
  ordering: true,
  direct: true,
  bill: { total: order.total, closedAt: null, reported: false },
  calls: ['STAFF'],
  latestRound: null,
  order: {
    total: order.total,
    discount: order.subtotal + order.serviceFee + order.surcharge - order.total,
    serviceFee: order.serviceFee,
    surcharge: order.surcharge,
    timeCharge: 0,
    due: order.due,
    lines: order.lines.map(({ id, name, options, note, quantity, amount, giftId, status }) => ({
      gift: giftId != null,
      inTicket: false,
      id,
      name,
      options,
      note,
      quantity,
      amount,
      status,
    })),
  },
}

export const sharedMenu: Menu = {
  categories: menu.categories.map(({ id, name, hours }, position) => ({
    ...(hours && { hours }),
    id,
    name,
    position,
    active: id !== 'c4',
    ...(id === 'c1' && { station: 'Bếp nóng' }),
    version: 1,
  })),
  optionGroups: menu.optionGroups.map((g) => ({ ...g, version: 1 })),
  items: menu.categories.flatMap((c) =>
    c.items.map((i, position) => ({
      photoId: i.photoId ?? null,
      id: i.id,
      name: i.name,
      description: i.description ?? null,
      price: i.sharedPrice,
      optionGroupIds: i.optionGroupIds,
      ...(i.goods && { goods: i.goods }),
      ...(i.measure && { measure: i.measure }),
      parts: i.parts.map(({ itemId, quantity }) => ({ itemId, quantity })),
      productId: i.productId ?? null,
      position,
      categoryId: c.id,
      active: i.id !== 'm7',
      version: 1,
    })),
  ),
  products: [
    {
      id: 'sp1',
      categoryId: 'c5',
      name: SHIRT,
      description: null,
      photoId: null,
      position: 2,
      active: true,
      unit: 'cái',
      tiers: [{ from: 6, price: 149_000 }],
      warrantyMonths: 24,
      axes: ['Màu', 'Cỡ'],
      variants: shirts.map(({ itemId, values, price, codes }, i) => ({
        id: itemId,
        values,
        price,
        barcodes: codes,
        active: i !== 5,
      })),
      version: 1,
    },
  ],
}
export const stockBarcodes = [
  { code: '4006381333931', stockItemId: 'k2', quantity: 1 },
  { code: 'NS-THUNG', stockItemId: 'k2', quantity: 24 },
]
export const tables: TableView[] = floor.map(
  ({ id, area, name, surcharge, hourlyRate }, position) => ({
    id,
    area,
    name,
    surcharge,
    hourlyRate,
    minuteStep: 15,
    position,
    active: position !== 3,
    version: 1,
  }),
)
export const tableCodes: TableCode[] = floor.map(({ id, area, name }, i) => ({
  tableId: id,
  area,
  name,
  code: i === 2 ? null : String(i % 10).repeat(43),
}))

const stockItem = (
  id: string,
  name: string,
  unit: string,
  onHand: number,
  state: StockLevelView['state'],
  active = true,
): StockLevelView => ({
  id,
  name,
  unit,
  onHand,
  state,
  active,
  tracksExpiry: id === 'k2' || id === 'k3',
  packs:
    id === 'k2'
      ? [
          { unit: 'thùng', size: 24 },
          { unit: 'lốc', size: 6 },
        ]
      : [],
  lowAt: unit === 'lon' ? 480 : 5_000,
  unitCost: unit === 'lon' ? 11_000_000 : id === 'k4' ? null : 245_000,
  photoId: id === 'k1' ? 'thitbo' : null,
  version: 1,
})
export const stock: StockLevelView[] = [
  stockItem(
    'k1',
    'Bắp bò Mỹ nhập khẩu cắt lát mỏng để nhúng lẩu và nấu bún bò Huế',
    'g',
    12_350,
    'OK',
  ),
  stockItem('k2', 'Bia Hà Nội', 'lon', 1_248, 'OK'),
  stockItem('k3', 'Nước cốt dừa', 'ml', 1_500, 'LOW'),
  stockItem('k4', 'Tôm sú', 'g', -850, 'OUT'),
  stockItem('k5', 'Chả cua', 'g', 0, 'OUT'),
  stockItem('k6', 'Rau muống', 'g', 0, 'OUT', false),
]
const batch = (n: number, item: number, days: number, left: number): StockBatchView => ({
  id: `dot${n}`,
  stockItemId: `k${item}`,
  name: stock[item - 1]?.name ?? '',
  unit: stock[item - 1]?.unit ?? '',
  photoId: stock[item - 1]?.photoId ?? null,
  expiresOn: shiftDay(businessDay(), days),
  lot: n === 1 ? null : `HN${n}2607-0${n}B`,
  left,
})
export const stockBatches = [
  batch(1, 1, -3, 1_350),
  batch(2, 2, 0, 24),
  batch(3, 3, 5, 1_500),
  batch(4, 2, 21, 240),
  batch(5, 2, 190, 984),
]
const lot = (n: number, left: number, from: string | null, more = {}): StockLotView => ({
  id: `lo${n}`,
  storeId: `s${n}`,
  storeName: n === 2 ? 'Chi nhánh Nguyễn Thị Minh Khai, tầng trệt' : 'Quận 1',
  stockItemId: 'k2',
  name: n === 3 ? 'Nước cốt dừa đóng hộp giấy 1 lít loại dùng cho pha chế' : 'Bia Hà Nội',
  unit: n === 3 ? 'ml' : 'lon',
  photoId: null,
  lot: 'HN22607-02B',
  expiresOn: shiftDay(businessDay(), 21),
  quantity: 240,
  left,
  removed: false,
  source: 'RECEIVED',
  from,
  notedAt: ago(60 * 24 * n),
  ...more,
})
export const stockLots = [
  lot(1, 144, 'Nhà phân phối bia rượu nước giải khát Hoàng Gia'),
  lot(2, 48, 'Quận 1', { source: 'TRANSFERRED' }),
  lot(3, 0, null),
  lot(4, 0, null, { source: 'NOTED', removed: true }),
]
/** Người giữ kho không được biết số. */
export const blindBatches = stockBatches.map((b) => ({ ...b, left: null }))
export const blindStock = stock.map(({ onHand: _, unitCost: __, ...i }) => ({ ...i, onHand: null }))
const stockLine = (i: number, quantity: number, book: number | null = null) => ({
  stockItemId: `k${i + 1}`,
  name: stock[i]?.name ?? '',
  unit: stock[i]?.unit ?? '',
  quantity,
  book,
  photoId: stock[i]?.photoId ?? null,
})
export const suppliers: SupplierDebtView[] = [
  {
    id: 'ncc1',
    name: 'Công ty TNHH Thực phẩm nhập khẩu Thảo nguyên xanh chi nhánh Hà Nội',
    phone: '0912 345 678',
    active: true,
    version: 1,
    debt: 28_450_000,
    termDays: 7,
    details: {
      contactName: 'Anh Tài giao hàng buổi sáng',
      email: 'donhang.lobo.cohoa.cholon@example.com',
      address: 'Sạp 112–114, khu thực phẩm tươi, chợ đầu mối Bình Điền, Quận 8, TP.HCM',
      taxCode: '0312345678-001',
      note: 'Giao trước 6 giờ sáng. Chủ nhật nghỉ.',
    },
    due: { on: '2026-12-20', overdue: 12_650_000, soon: false },
  },
  {
    id: 'ncc2',
    name: 'Đại lý bia Tư Béo',
    phone: '0903 111 222',
    active: true,
    debt: 1_285_000_000,
    termDays: 30,
    due: { on: '2026-12-27', overdue: 0, soon: true },
  },
  { id: 'ncc3', name: 'Rau sạch cô Hoa', active: true, debt: 0 },
  { id: 'ncc4', name: 'Vựa hải sản Cần Giờ', phone: '028 3888 9999', active: true, debt: -500_000 },
  { id: 'ncc5', name: 'Gà ta chợ Hôm', active: false, debt: 0 },
]
export const debtLedger: DebtLedger = {
  debt: 28_450_000,
  entries: [
    ['PAYMENT', -10_000_000, 28_450_000, 'DRAWER', null, 60],
    ['BILL', 5_800_000, 38_450_000, null, null, 300],
    ['BILL', -450_000, 32_650_000, null, 'Sửa giá đã ghi', 1500],
    ['BILL', 8_100_000, 33_100_000, null, null, 1600],
    ['PAYMENT', -5_000_000, 25_000_000, 'TRANSFER', 'Chuyển từ tài khoản riêng', 4000],
    ['ADJUSTMENT', 30_000_000, 30_000_000, null, 'Nợ đầu kỳ theo sổ của họ', 9000],
  ].map(([kind, amount, balance, method, note, minutes], i) => ({
    id: 10 - i,
    kind: kind as DebtLedger['entries'][number]['kind'],
    amount: amount as number,
    balance: balance as number,
    method: method as 'DRAWER' | 'TRANSFER' | null,
    note: note as string | null,
    by: 'nguyen.thi.thanh.huong',
    at: ago(minutes as number),
  })),
}
export const purchaseOrders: PurchaseOrderView[] = [
  {
    id: 'dat1',
    supplierId: 'ncc1',
    supplier: suppliers[0]?.name ?? '',
    note: 'Giao trước 7 giờ sáng, gọi cổng sau',
    status: 'OPEN',
    lines: [
      { ...stockLine(0, 25_000), amount: 7_250_000 },
      { ...stockLine(3, 6_000), amount: 2_100_000 },
      { ...stockLine(4, 2_000), amount: null },
    ],
    total: null,
    createdBy: 'quan.ly',
    createdAt: ago(200),
  },
  {
    id: 'dat2',
    supplierId: 'ncc2',
    supplier: suppliers[1]?.name ?? '',
    status: 'RECEIVED',
    lines: [{ ...stockLine(1, 11_520), amount: 128_450_000 }],
    total: 128_450_000,
    createdBy: 'chu.quan',
    createdAt: ago(1700),
  },
  {
    id: 'dat3',
    supplierId: 'ncc3',
    supplier: 'Rau sạch cô Hoa',
    status: 'CANCELLED',
    lines: [{ ...stockLine(5, 3_000), amount: null }],
    total: null,
    createdBy: 'quan.ly',
    createdAt: ago(4000),
  },
]
export const stockDocuments: StockDocumentView[] = [
  {
    id: 'pk1',
    needsBill: false,
    kind: 'COUNT',
    reason: null,
    note: 'Đếm sau giờ trưa',
    status: 'PENDING',
    lines: [stockLine(0, 11_200, 12_350), stockLine(1, 1_248, 1_248), stockLine(4, 300, 0)],
    createdBy: 'thu.kho',
    createdAt: ago(12),
    decidedBy: null,
    canDecide: true,
  },
  {
    id: 'pk2',
    needsBill: false,
    kind: 'ISSUE',
    reason: 'SPOILED',
    photoId: 'anh',
    note: 'Tủ mát mất điện từ đêm qua, thịt có mùi',
    status: 'PENDING',
    lines: [stockLine(0, 2_400)],
    createdBy: 'bep.truong',
    createdAt: ago(40),
    decidedBy: null,
    canDecide: false,
  },
  {
    id: 'pk3',
    needsBill: true,
    kind: 'RECEIPT',
    reason: null,
    note: null,
    supplierId: 'ncc1',
    supplier: suppliers[0]?.name ?? '',
    status: 'APPROVED',
    lines: [
      {
        ...stockLine(0, 20_000),
        orderedQuantity: 25_000,
        expectedAmount: 5_800_000,
        usualAmount: 4_900_000,
      },
      { ...stockLine(1, 480), orderedQuantity: 480, usualAmount: 5_280_000 },
    ],
    createdBy: 'thu.kho',
    createdAt: ago(300),
    decidedBy: 'thu.kho',
    canDecide: false,
  },
  {
    id: 'pk4',
    needsBill: false,
    kind: 'ISSUE',
    reason: 'LOST',
    note: null,
    status: 'REJECTED',
    lines: [stockLine(1, 24)],
    createdBy: 'thu.kho',
    createdAt: ago(1500),
    decidedBy: 'chu.quan',
    canDecide: false,
  },
  {
    id: 'pk5',
    needsBill: false,
    kind: 'RECEIPT',
    supplierId: 'ncc2',
    supplier: suppliers[1]?.name ?? '',
    billId: 'b5',
    total: 128_450_000,
    status: 'APPROVED',
    lines: [{ ...stockLine(1, 11_520), amount: 128_450_000 }],
    createdBy: 'thu.kho',
    createdAt: ago(1600),
    decidedBy: 'thu.kho',
    canDecide: false,
  },
  {
    id: 'pk6',
    needsBill: false,
    kind: 'ISSUE',
    reason: 'RETURNED',
    supplierId: 'ncc2',
    supplier: suppliers[1]?.name ?? '',
    billId: 'b6',
    total: 264_000,
    status: 'APPROVED',
    lines: [{ ...stockLine(1, 24), amount: 264_000 }],
    createdBy: 'thu.kho',
    createdAt: ago(3000),
    decidedBy: 'chu.quan',
    canDecide: false,
  },
  {
    id: 'pk7',
    needsBill: false,
    kind: 'RECEIPT',
    billId: 'b7',
    total: 340_000,
    status: 'APPROVED',
    lines: [{ ...stockLine(2, 5_000), amount: 340_000 }],
    createdBy: 'quan.ly',
    createdAt: ago(3100),
    decidedBy: 'quan.ly',
    canDecide: false,
  },
]
export const stockReport: StockReportRow[] = stock.slice(0, 4).map((i, n) => ({
  id: i.id,
  photoId: i.photoId ?? null,
  name: i.name,
  unit: i.unit,
  sold: [8_450, 312, 900, 1_250][n] ?? 0,
  writtenOff: [2_400, 0, 0, 200][n] ?? 0,
  used: [0, 6, 0, 0][n] ?? 0,
  lostCost: [869_750, null, null, 49_000][n] ?? null,
  received: [20_000, 480, 0, 0][n] ?? 0,
  counted: [-1_150, 0, 50, 0][n] ?? 0,
  transferred: [-6_000, 48, 0, 0][n] ?? 0,
}))
const move = (n: number, sent: number | null, received: number | null = null) => {
  const line = stockLine(n, 0)
  return {
    stockItemId: line.stockItemId,
    name: line.name,
    unit: line.unit,
    photoId: line.photoId,
    sent,
    received,
  }
}
const here = { id: stores[0]?.id ?? '', name: stores[0]?.name ?? '' }
const there = { id: stores[1]?.id ?? '', name: stores[1]?.name ?? '' }
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString()
/** `blind`: thủ kho nơi nhận chưa đếm thì không thấy số đã gửi. */
export const stockTransfers = (blind: boolean): StockTransfers => ({
  destinations: [there],
  transfers: [
    {
      id: 'ck1',
      fromStoreId: there.id,
      fromStore: there.name,
      toStoreId: here.id,
      toStore: here.name,
      note: 'Xe anh Tư chở, giao cửa sau',
      status: 'SENT',
      lines: [
        move(0, blind ? null : 12_500),
        move(1, blind ? null : 240),
        move(3, blind ? null : 3_000),
      ],
      sentBy: 'Nguyễn Hoàng Phương Thảo Vy',
      sentAt: minutesAgo(35),
      closedBy: null,
      closedAt: null,
      canReceive: true,
      canCancel: false,
    },
    {
      id: 'ck2',
      fromStoreId: here.id,
      fromStore: here.name,
      toStoreId: there.id,
      toStore: there.name,
      note: null,
      status: 'SENT',
      lines: [move(1, 48)],
      sentBy: 'thu.kho',
      sentAt: minutesAgo(1_900),
      closedBy: null,
      closedAt: null,
      canReceive: false,
      canCancel: !blind,
    },
    {
      id: 'ck3',
      fromStoreId: here.id,
      fromStore: here.name,
      toStoreId: there.id,
      toStore: there.name,
      note: 'Bù hàng cuối tuần',
      status: 'RECEIVED',
      lines: [move(0, 6_000, 5_650), move(2, 1_500, 1_500)],
      sentBy: 'thu.kho',
      sentAt: minutesAgo(3_000),
      closedBy: 'quan.ly',
      closedAt: minutesAgo(2_950),
      canReceive: false,
      canCancel: false,
    },
    {
      id: 'ck4',
      fromStoreId: here.id,
      fromStore: here.name,
      toStoreId: there.id,
      toStore: there.name,
      note: null,
      status: 'CANCELLED',
      lines: [move(3, 2_000)],
      sentBy: 'thu.kho',
      sentAt: minutesAgo(4_500),
      closedBy: 'quan.ly',
      closedAt: minutesAgo(4_400),
      canReceive: false,
      canCancel: false,
    },
  ],
})
const lost = (n: number, quantity: number, amount: number | null) => ({
  stockItemId: `k${n + 1}`,
  name: stock[n]?.name ?? '',
  unit: stock[n]?.unit ?? '',
  photoId: stock[n]?.photoId ?? null,
  quantity,
  cost: { amount, unpriced: amount === null },
})
export const stockLosses: StockLossReport = {
  declared: { amount: 3_412_500, unpriced: true },
  shortage: { amount: 1_287_000, unpriced: false },
  returned: { amount: 145_000, unpriced: false },
  people: [
    {
      userId: 'n1',
      name: 'Nguyễn Hoàng Phương Thảo Vy bếp trưởng ca tối',
      slips: 9,
      withoutPhoto: 6,
      cost: { amount: 2_640_000, unpriced: true },
      before: { amount: 410_000, unpriced: false },
      standout: { reason: 'ABOVE_OTHERS', usual: 386_250, times: 6 },
      items: [lost(0, 9_600, 2_352_000), lost(1, 24, 288_000), lost(2, 1_500, null)],
    },
    {
      userId: 'n2',
      name: 'thu.kho',
      slips: 7,
      withoutPhoto: 0,
      cost: { amount: 512_500, unpriced: false },
      before: { amount: 498_000, unpriced: false },
      items: [lost(0, 2_100, 512_500)],
    },
    {
      userId: 'n3',
      name: 'Trần Minh',
      slips: 1,
      withoutPhoto: 1,
      cost: { amount: 260_000, unpriced: false },
      before: { amount: 0, unpriced: false },
      items: [lost(0, 1_060, 260_000)],
    },
  ],
}
export const lossDocuments: StockDocumentView[] = [1, 2, 3].map((n) => ({
  id: `hh${n}`,
  needsBill: false,
  kind: 'ISSUE',
  reason: n === 1 ? 'SPOILED' : n === 2 ? 'BROKEN' : 'LOST',
  photoId: n === 1 ? 'anh' : null,
  note: n === 1 ? 'Tủ mát mất điện từ đêm qua, thịt có mùi' : null,
  status: 'APPROVED',
  lines: n === 1 ? [stockLine(0, 2_400), stockLine(2, 500)] : [stockLine(n - 1, 24)],
  createdBy: 'bep.truong',
  createdAt: ago(n * 1500),
  decidedBy: 'chu.quan',
  canDecide: false,
}))
export const stockCard: StockCard = {
  onHand: 12_350,
  entries: [
    {
      id: 5,
      kind: 'SOLD',
      quantity: -300,
      balance: 12_350,
      reason: null,
      note: null,
      by: null,
      at: ago(3),
    },
    {
      id: 4,
      kind: 'SALE_CANCELLED',
      quantity: 150,
      balance: 12_650,
      reason: null,
      note: null,
      by: 'bep.truong',
      at: ago(9),
    },
    {
      id: 3,
      kind: 'WRITTEN_OFF',
      quantity: -2_400,
      balance: 12_500,
      reason: 'SPOILED',
      note: 'Tủ mát mất điện từ đêm qua',
      by: 'bep.truong',
      at: ago(40),
    },
    {
      id: 2,
      kind: 'COUNTED',
      quantity: -1_150,
      balance: 14_900,
      reason: null,
      note: null,
      by: 'thu.kho',
      at: ago(90),
    },
    {
      id: 1,
      kind: 'RECEIVED',
      quantity: 16_050,
      balance: 16_050,
      reason: null,
      note: null,
      by: 'thu.kho',
      at: ago(300),
    },
  ],
}
export const recipes: RecipeView[] = [
  {
    id: sharedMenu.items[0]?.id ?? '',
    target: 'ITEM',
    otherCost: 3_000,
    version: 1,
    lines: [
      { stockItemId: 'k1', quantity: 120 },
      { stockItemId: 'k5', quantity: 60 },
    ],
  },
]

export function marginReport(from: string, to: string): MarginReport {
  const { items, totals } = salesReport(from, to)
  const costs: Record<string, [number, number]> = {
    m6: [742_000, 655_000],
    m1: [24_300, 24_100],
    m3: [31_500, 22_000],
    m12: [11_000, 11_000],
    m8: [37_200, 40_800],
    m32: [121_000, 0],
    m4: [2_100, 0],
  }
  const rows = items.map((i) => {
    const [portionCost, earlierCost] = costs[i.itemId] ?? [null, null]
    const cost =
      portionCost === null
        ? null
        : portionCost * (i.measure ? i.measured / 1000 : i.quantity + i.gifts)
    return {
      itemId: i.itemId,
      name: i.name,
      quantity: i.quantity,
      gifts: i.gifts,
      measured: i.measured,
      ...(i.measure && { measure: i.measure }),
      amount: i.amount,
      portionCost,
      earlierCost: earlierCost || null,
      costNow: portionCost,
      cost,
      profit: cost === null ? null : i.amount - cost,
    }
  })
  const cost = rows.reduce((n, r) => n + (r.cost ?? 0), 0)
  const unknownSales = rows.reduce((n, r) => n + (r.cost === null ? r.amount : 0), 0)
  return {
    sales: totals.sales,
    refunded: totals.refunded,
    unknownSales,
    cost,
    returnedCost: 0,
    profit: totals.sales - totals.refunded - unknownSales - cost,
    items: [
      ...rows,
      { itemId: 'm2', quantity: 0, gifts: 0, measured: 0, amount: 0, costNow: 27_000 },
    ],
  }
}

const LONG_MACHINE =
  'Điện thoại thông minh hai SIM 256 GB, kèm củ sạc nhanh (Xanh đen, bản quốc tế)'
export const counterSale: OrderView = {
  ...order,
  id: 'q52',
  number: 52,
  kind: 'COUNTER',
  label: 'Quầy 52',
  status: 'COMPLETED',
  subtotal: 619_000,
  servicePercent: 0,
  serviceFee: 0,
  timeCharge: 0,
  surcharge: 0,
  total: 619_000,
  paid: 619_000,
  due: 0,
  billPrints: 0,
  bills: [],
  discounts: [],
  lines: [],
}

const sold = (id: string, itemName: string, unitPrice: number, quantity: number) => ({
  ...line,
  id,
  name: itemName,
  goods: true,
  unitPrice,
  quantity,
  amount: unitPrice * quantity,
  status: 'SERVED' as const,
})
/** Đơn đã đóng, có phiếu trả đã duyệt và phiếu đổi đang chờ. */
export const returnedOrder: OrderView = {
  ...counterSale,
  subtotal: 1_226_000,
  total: 1_226_000,
  paid: 1_226_000,
  refunded: 10_000,
  lines: [
    sold('b1', SHIRT_XL, 189_000, 4),
    sold('b2', 'Nước suối 500 ml', 10_000, 3),
    { ...sold('b3', LONG_DISH, 434_000, 1), options: ['Lớn', 'Ít cay'], goods: false },
    sold('b4', 'Khăn lạnh', 3_000, 2),
  ],
}
/** Đơn nhập từ file sàn: bán rẻ hơn giá kênh, tên và mã dài. */
export const importedOrder: OrderView = {
  ...counterSale,
  id: 'q62',
  number: 62,
  channel: 'TIKTOK_SHOP',
  label: 'TikTok Shop 62 – 576123456789012345',
  channelOrderedAt: ago(9000),
  lines: [
    { ...sold('i1', SHIRT_XL, 129_000, 4), channelListPrice: 189_000 },
    { ...sold('i2', 'Nước suối 500 ml', 10_000, 3), channelListPrice: 10_000 },
  ],
}
/** Bán máy: một máy đã ghi đủ serial, một máy còn thiếu. */
export const machineOrder: OrderView = {
  ...counterSale,
  id: 'q60',
  number: 60,
  label: 'Quầy 60',
  lines: [
    { ...sold('mb1', LONG_MACHINE, 7_990_000, 3), warrantyMonths: 12 },
    { ...sold('mb2', 'Tai nghe chụp tai', 890_000, 1), warrantyMonths: 0 },
  ],
}
/** Dịch vụ đã làm: một dòng đã ghi người, một dòng chưa. */
export const serviceOrder: OrderView = {
  ...counterSale,
  id: 'q61',
  number: 61,
  label: 'Quầy 61',
  lines: [
    {
      ...sold('sv1', 'Gói quà, thắt nơ theo yêu cầu', 15_000, 2),
      service: true,
      workerId: 'w2',
      workerName: 'Nguyễn Hoàng Minh Tuấn, kỹ thuật viên chính',
    },
    { ...sold('sv2', 'Giao và lắp tại nhà', 150_000, 1), service: true },
  ],
}
export const serviceWork: WorkRow[] = [
  {
    orderId: 'q61',
    orderLabel: 'Quầy 61',
    date: '2026-12-23',
    lineId: 'sv1',
    name: 'Gội đầu dưỡng sinh thảo dược kèm massage cổ vai gáy 60 phút',
    quantity: 2,
    refund: false,
    paid: 360_000,
    percent: 35,
    commission: 126_000,
  },
  {
    orderId: 'q61',
    orderLabel: 'Quầy 61',
    date: '2026-12-23',
    lineId: 'sv1',
    name: 'Gội đầu dưỡng sinh thảo dược kèm massage cổ vai gáy 60 phút',
    quantity: 1,
    refund: true,
    paid: -180_000,
    percent: 35,
    commission: -63_000,
  },
]
export const machineSerials: OrderWarranties = {
  items: [
    {
      itemId: 'mb1',
      name: LONG_MACHINE,
      months: 12,
      quantity: 3,
      serials: [
        {
          id: 'w1',
          serial: '356938035643809',
          validUntil: '2027-12-23',
          removable: true,
          returning: false,
        },
        {
          id: 'w2',
          serial: 'SN-KXR7731902-VN-2026-LOT-0000000000000000000471',
          validUntil: '2025-12-23',
          removable: false,
          returning: false,
        },
      ],
    },
    {
      itemId: 'mb2',
      name: 'Tai nghe chụp tai',
      months: 0,
      quantity: 1,
      serials: [
        { id: 'w3', serial: 'TN-00917', validUntil: null, removable: true, returning: false },
      ],
    },
  ],
}
/** Đơn mới của lần đổi hàng, khóa tới khi quản lý duyệt. */
export const exchangeOrder: OrderView = {
  ...counterSale,
  id: 'e1',
  number: 58,
  label: 'Quầy 58',
  status: 'OPEN',
  awaitingReturn: true,
  subtotal: 588_000,
  total: 588_000,
  paid: 0,
  due: 588_000,
  bills: [{ id: 'e1', label: 'Quầy 58', main: true, total: 588_000, due: 588_000 }],
  lines: [
    { ...sold('k1', `${SHIRT} (Trắng, L)`, 189_000, 2), status: 'READY' },
    { ...sold('k2', 'Nước suối, thùng 24 chai', 210_000, 1), status: 'READY' },
  ],
}

const soldBefore = (id: string, number: number, daysAgo: number, over: Partial<OrderListEntry>) =>
  listed({
    id,
    number,
    kind: 'COUNTER',
    label: `Quầy ${number}`,
    status: 'COMPLETED',
    openedAt: ago(daysAgo * 1440 + number * 7),
    due: 0,
    ...over,
  })
export const foundOrders: FoundOrders = {
  more: true,
  orders: [
    {
      order: listed({ number: 43, label: 'Phòng lạnh VIP 2 – cạnh cửa sổ', id: 'd3' }),
      matched: [{ name: 'Nước suối 500 ml', quantity: 12 }],
    },
    {
      order: soldBefore('q52', 52, 2, { total: 1_226_000, refunded: 10_000 }),
      matched: [{ name: `${SHIRT} (Đen, XL)`, quantity: 4 }],
    },
    {
      order: soldBefore('q17', 17, 9, { total: 189_000 }),
      matched: [
        { name: `${SHIRT} (Đen, M)`, quantity: 1 },
        { name: `${SHIRT} (Trắng, L)`, quantity: 1 },
        { name: 'Nước suối, thùng 24 chai', quantity: 2 },
      ],
    },
    {
      order: soldBefore('q8', 8, 21, { total: 12_500_000 }),
      matched: [{ name: 'Nước suối 500 ml', quantity: 120 }],
    },
  ],
}

const customer = (over: Partial<CustomerView>): CustomerView => ({
  id: 'kh1',
  name: 'Chú Hùng sửa xe đầu ngõ',
  phone: '0901234567',
  marketing: false,
  creditLimit: 2_000_000,
  creditDays: 30,
  debt: 0,
  owingSince: null,
  overdue: false,
  details: {},
  version: 1,
  ...over,
})
export const owingCustomers: CustomerView[] = [
  customer({
    debt: 1_650_000,
    owingSince: '2026-10-28',
    overdue: true,
    details: {
      email: 'ketoan.congtyhungphatdat@example.com',
      birthday: '1968-02-28',
      address: 'Hẻm 217/12B Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, TP.HCM',
      note: 'Hay lấy hàng sáng thứ Hai.\nGọi trước khi giao.',
      companyName: 'Công ty TNHH Một Thành Viên Dịch Vụ Sửa Chữa Ô Tô Xe Máy Hùng Phát Đạt',
      taxCode: '0312345678-001',
      billingAddress: '9 Hai Bà Trưng, Quận 1, TP.HCM',
    },
  }),
  customer({
    id: 'kh2',
    name: 'Chị Nguyễn Thị Ngọc Phương Thảo, công ty bên cạnh, phòng kế toán',
    phone: '0987654321',
    creditLimit: 1_000_000_000,
    debt: 128_450_000,
    owingSince: '2026-12-10',
  }),
  customer({ id: 'kh3', name: 'Anh Tư', phone: null, debt: 45_000, owingSince: '2026-12-22' }),
]
export const priceGroups: PriceGroupView[] = [
  {
    id: 'pg1',
    name: 'Thợ',
    percent: 10,
    prices: [
      { itemId: 'm1', price: 48_000 },
      { itemId: 'm6', price: 1_100_000 },
    ],
    active: true,
    version: 1,
  },
  {
    id: 'pg2',
    name: 'Đại lý cấp một khu vực miền Tây',
    percent: 25,
    prices: [],
    active: true,
    version: 1,
  },
  { id: 'pg3', name: 'Nhân viên', percent: 0, prices: [], active: false, version: 3 },
]
export const customers: CustomerView[] = [
  customer({ id: 'kh4', name: 'Bà Ba bán hoa', phone: null, creditLimit: 0 }),
  ...owingCustomers,
  customer({
    id: 'kh5',
    name: 'Cô Lan',
    phone: '0912000111',
    marketing: true,
    priceGroupId: 'pg1',
  }),
]
export const siteDebts: SiteDebt[] = [
  { site: 'Nhà anh Tư, hẻm 217/12B Nguyễn Thị Minh Khai, Quận 1', debt: 1_100_000, orders: 3 },
  { site: 'Kho Bình Tân', debt: 400_000, orders: 1 },
  { site: null, debt: 150_000, orders: 0 },
]
export const customerMatches: CustomerMatch[] = owingCustomers.map((c) => ({
  id: c.id,
  name: c.name,
  phone: c.phone ? `•••${c.phone.slice(-3)}` : null,
  debt: c.debt,
  creditLeft: c.creditLimit - c.debt,
  overdue: c.overdue,
  priceGroupId: c.id === 'kh2' ? 'pg2' : 'pg1',
}))
export const customerLedger: CustomerLedger = {
  customer: owingCustomers[0] as CustomerView,
  entries: (
    [
      ['PAID', -300_000, 1_650_000, null, null, 35],
      ['RETURNED', -50_000, 1_950_000, 'Mang đi 44', null, 2_000],
      ['CHARGE', 1_200_000, 2_000_000, 'Bàn 3', null, 3_000],
      ['CHARGE', 300_000, 800_000, 'Mang đi 44', null, 60_000],
      ['ADJUSTED', 500_000, 500_000, null, 'Nợ cũ trong sổ tay', 80_000],
    ] as const
  ).map(([kind, amount, balance, orderLabel, note, minutes], i) => ({
    id: 9 - i,
    kind,
    amount,
    balance,
    orderId: orderLabel ? 'd1' : null,
    orderLabel,
    store: 'Chi nhánh Nguyễn Thị Minh Khai',
    note,
    actor: 'nguyen.thi.thanh.huong',
    at: ago(minutes),
  })),
}

const TIERS = [
  { name: 'Thành viên', minSpent: 0, permille: 10 },
  { name: 'Bạc', minSpent: 3_000_000, permille: 15 },
  { name: 'Khách quý lâu năm của quán', minSpent: 10_000_000, permille: 50 },
] as const
export const program: ProgramView = {
  enabled: true,
  months: 12,
  windowDays: 365,
  tiers: [...TIERS],
  rates: [
    { itemId: null, categoryId: 'c3', name: 'Đồ uống', permille: 50 },
    { itemId: 'm12', categoryId: null, name: 'Bia Hà Nội', permille: 5 },
    {
      itemId: 'm17',
      categoryId: null,
      name: 'Nước suối, thùng 24 chai, giao tận nơi trong bán kính năm cây số',
      permille: 0,
    },
  ],
  boosts: [
    {
      state: 'RUNNING',
      boost: {
        name: 'Tuần khai trương chi nhánh Nguyễn Thị Minh Khai',
        tenths: 30,
        startsOn: '2026-12-22',
        endsOn: '2027-01-10',
        from: null,
        to: null,
        days: [1, 2, 3, 4, 5, 6, 7],
        storeIds: ['s1'],
      },
    },
    {
      state: 'WAITING',
      boost: {
        name: 'Giờ vắng khách',
        tenths: 15,
        startsOn: '2026-12-01',
        endsOn: '2027-02-20',
        from: '14:00',
        to: '17:00',
        days: [1, 2, 3, 4, 5],
        storeIds: [],
      },
    },
  ],
  limits: { minBill: 50_000, maxPoints: 100_000, minUse: 10_000, maxUsePercent: 50 },
  outstanding: 12_845_000,
  members: 1_204,
  version: 3,
}
export const formulaResult: FormulaResult = {
  lines: [
    {
      itemId: 'm12',
      name: 'Bia Hà Nội',
      paid: 200_000,
      permille: 5,
      basis: 'ITEM',
      tenths: 30,
      boostName: 'Tuần khai trương chi nhánh Nguyễn Thị Minh Khai',
      points: 3_000,
    },
    {
      itemId: 'm13',
      name: 'Phở bò tái nạm gầu gân sách đặc biệt tô lớn thêm trứng chần',
      paid: 12_450_000,
      permille: 15,
      basis: 'TIER',
      tenths: 30,
      boostName: 'Tuần khai trương chi nhánh Nguyễn Thị Minh Khai',
      points: 560_250,
    },
    {
      itemId: 'm17',
      name: 'Nước suối, thùng 24 chai',
      paid: 210_000,
      permille: 0,
      basis: 'ITEM',
      tenths: 10,
      boostName: null,
      points: 0,
    },
  ],
  spent: 12_860_000,
  minBill: 50_000,
  belowMinimum: false,
  capped: true,
  points: 100_000,
}
export const programOff: ProgramView = {
  ...program,
  rates: [],
  boosts: [],
  enabled: false,
  outstanding: 0,
  members: 0,
  version: null,
}
const standing = {
  points: 245_500,
  expiring: 18_000,
  spent: 7_250_000,
  tier: TIERS[1],
  next: TIERS[2],
}
export const billMember: BillLoyalty = {
  enabled: true,
  member: {
    customerId: 'kh2',
    name: 'Chị Nguyễn Thị Ngọc Phương Thảo, công ty bên cạnh, phòng kế toán',
    phone: '•••321',
    overdue: false,
    standing,
    earning: 40_230,
    leastUse: 10_000,
    mostUse: 180_000,
    earned: null,
  },
}
export const billMemberLate: BillLoyalty = {
  enabled: true,
  member: {
    customerId: 'kh1',
    name: 'Chú Hùng sửa xe đầu ngõ',
    phone: '•••567',
    overdue: true,
    standing,
    earning: 0,
    leastUse: 10_000,
    mostUse: 180_000,
    earned: null,
  },
}
export const memberLedger: MemberLedger = {
  enabled: true,
  standing,
  entries: (
    [
      ['EARNED', 100_000, 'Bàn 3', null, 45],
      ['USED', -50_000, 'Bàn 3', null, 50],
      ['TAKEN_BACK', -4_500, 'Mang đi 44', null, 1_500],
      ['GIVEN_BACK', 20_000, 'Mang đi 44', null, 1_500],
      ['EXPIRED', -6_000, null, null, 20_000],
      ['ADJUSTED', 250_000, null, 'Chuyển từ thẻ giấy cũ, chị Lan đã đếm lại từng dấu', 90_000],
    ] as const
  ).map(([kind, points, orderLabel, note, minutes], i) => ({
    id: 9 - i,
    kind,
    points,
    expiresOn: points > 0 ? '2027-12-24' : null,
    orderId: orderLabel ? 'd1' : null,
    orderLabel,
    store: 'Chi nhánh Nguyễn Thị Minh Khai',
    note,
    actor: 'nguyen.thi.thanh.huong',
    explained: kind === 'EARNED',
    at: ago(minutes),
  })),
}
const voucher = (over: Partial<VoucherView>, spec: Partial<VoucherView['spec']>): VoucherView => ({
  id: 'v1',
  state: 'RUNNING',
  uses: 0,
  discounted: 0,
  ...over,
  spec: {
    code: 'TET10',
    name: 'Mừng xuân',
    percent: null,
    amount: 20_000,
    minSubtotal: 0,
    startsOn: '2026-12-20',
    endsOn: '2027-01-20',
    maxUses: 100,
    oncePerCustomer: true,
    storeIds: [],
    from: null,
    to: null,
    days: [1, 2, 3, 4, 5, 6, 7],
    itemIds: [],
    categoryIds: [],
    channels: [],
    ...spec,
  },
})
const WEEK = [1, 2, 3, 4, 5, 6, 7]
const schedule = (
  id: string,
  name: string,
  percent: number,
  state: ListedSchedule['state'],
  over: Partial<ListedSchedule['schedule']> = {},
): ListedSchedule => ({
  state,
  schedule: {
    id,
    name,
    percent,
    categoryIds: [],
    days: WEEK,
    online: false,
    active: state !== 'OFF',
    version: 0,
    ...over,
  },
})
export const priceSchedules: ListedSchedule[] = [
  schedule('l1', 'Giờ vàng buổi chiều cho khách ngồi tại quán', -20, 'RUNNING', {
    from: '14:00',
    to: '17:00',
    days: [1, 2, 3, 4, 5],
    categoryIds: ['c1'],
    storeId: 's1',
  }),
  schedule('l2', 'Phụ thu Tết Đinh Mùi', 15, 'UPCOMING', {
    startsOn: '2027-02-05',
    endsOn: '2027-02-10',
    online: true,
  }),
  schedule('l3', 'Đêm cuối tuần', 10, 'WAITING', { from: '22:00', to: '02:00', days: [6, 7] }),
  schedule('l6', 'Giờ đông phòng hát', 50, 'WAITING', {
    from: '18:00',
    to: '02:00',
    tableTime: true,
  }),
  schedule('l7', 'Đồng giá thứ Tư', 0, 'WAITING', {
    percent: null,
    fixedPrice: 29_000,
    days: [3],
  }),
  schedule('l8', 'Bớt tiền cho khách ăn khuya', 0, 'WAITING', {
    percent: null,
    amount: -10_000,
    from: '22:00',
    to: '23:30',
  }),
  schedule('l4', 'Khai trương', -30, 'ENDED', { startsOn: '2026-10-01', endsOn: '2026-10-07' }),
  schedule('l5', 'Thứ Hai vui vẻ', -10, 'OFF', { days: [1] }),
]
export const vouchers: VoucherView[] = [
  voucher(
    { uses: 1_248, discounted: 58_430_000 },
    {
      code: 'TETDOANVIEN2027',
      name: 'Tết đoàn viên cho nhóm từ 6 người, áp dụng cả tuần ở mọi chi nhánh',
      percent: 10,
      amount: 50_000,
      minSubtotal: 500_000,
      maxUses: 5_000,
      storeIds: ['s1'],
      from: '11:00',
      to: '14:00',
      days: [1, 2, 3, 4, 5],
      itemIds: sharedMenu.items.slice(0, 4).map((i) => i.id),
      channels: ['DIRECT', 'ZALO', 'FACEBOOK'],
    },
  ),
  voucher({ id: 'v2', state: 'UPCOMING' }, { code: 'XUAN20', startsOn: '2027-01-02' }),
  voucher(
    { id: 'v6', state: 'WAITING', uses: 12, discounted: 240_000 },
    { code: 'TRUA20', name: 'Trưa văn phòng', from: '11:00', to: '14:00' },
  ),
  voucher({ id: 'v3', state: 'USED_UP', uses: 100, discounted: 2_000_000 }, { code: 'NOEL' }),
  voucher(
    { id: 'v4', state: 'STOPPED', uses: 3, discounted: 60_000 },
    { code: 'KHAITRUONG', name: 'Khai trương chi nhánh 2' },
  ),
  voucher(
    { id: 'v5', state: 'ENDED', uses: 61, discounted: 1_220_000 },
    { code: 'THANG11', name: 'Trưa văn phòng', endsOn: '2026-11-30' },
  ),
]
export const voucherUses: VoucherUseView[] = [
  { id: 'u1', customer: 'Chị Nguyễn Thị Ngọc Phương Thảo, công ty bên cạnh', value: 50_000 },
  { id: 'u2', customer: null, value: 12_500 },
  { id: 'u3', customer: 'Anh Tư', value: null, released: true },
].map((u, i) => ({
  orderId: 'd1',
  orderLabel: `Bàn ${i + 3}`,
  store: i === 1 ? 'Kho sỉ Bình Chánh' : 'Chi nhánh Nguyễn Thị Minh Khai',
  usedBy: 'nguyen.thi.thanh.huong',
  usedAt: ago(40 + i * 300),
  released: false,
  ...u,
}))

export const channelAccounts: ChannelAccount[] = [
  {
    account: 'SHOPEE',
    channel: 'SHOPEE',
    orders: 37,
    owed: 12_480_000,
    oldest: ago(60 * 24 * 19),
    late: true,
  },
  {
    account: 'TIKTOK_SHOP',
    channel: 'TIKTOK_SHOP',
    orders: 12,
    owed: 3_150_000,
    oldest: ago(60 * 24 * 6),
    late: false,
  },
  {
    account: 'GRABFOOD',
    channel: 'GRABFOOD',
    orders: 5,
    owed: 640_000,
    oldest: ago(60 * 26),
    late: false,
  },
  {
    account: 'c1',
    courier: 'Giao Nhanh',
    orders: 21,
    owed: 5_730_000,
    oldest: ago(60 * 24 * 17),
    late: true,
  },
]
export const couriers: CourierView[] = [
  { id: 'c1', name: 'Giao Nhanh', phone: '1900 0001', active: true, version: 0 },
  {
    id: 'c2',
    name: 'Hợp tác xã vận tải hàng hóa liên tỉnh Hoàng Gia Phát – kho Bình Tân',
    phone: '0912 345 678',
    active: true,
    version: 1,
  },
  { id: 'c3', name: 'Xe ôm anh Tư', phone: null, active: true, version: 0 },
  { id: 'c4', name: 'Chành xe cũ', phone: null, active: false, version: 2 },
]
export const parcelsOwed: OwedOrders = {
  orders: Array.from({ length: 21 }, (_, i) => ({
    orderId: `v${i}`,
    label: i % 3 === 0 ? `Web ${i + 4} – Chị Hoa` : `Facebook ${i + 4} – Nguyễn Thị Phương Lan`,
    code: i === 2 ? null : `GN${String(7919 * (i + 13)).padStart(9, '0')}`,
    at: ago(60 * 24 * 17 - i * 900),
    owed: i === 6 ? -90_000 : 215_000 + (i % 4) * 40_000,
    late: i !== 6 && i < 4,
  })),
  more: false,
}
export const owedOrders: OwedOrders = {
  orders: Array.from({ length: 37 }, (_, i) => ({
    orderId: `o${i}`,
    label: `Shopee ${i + 3} – 2412${String(7919 * (i + 11)).padStart(8, '0')}`,
    at: ago(60 * 24 * 19 - i * 700),
    owed: i === 4 ? -125_000 : 189_000 + (i % 5) * 45_000,
    late: i !== 4 && i < 9,
  })),
  more: false,
}
const payout = (over: Partial<PayoutView>): PayoutView => ({
  id: 'p1',
  ...(!over.courier && { channel: 'SHOPEE' }),
  paidOn: '2026-12-22',
  orders: 42,
  owed: 15_300_000,
  received: 13_617_000,
  fee: 1_683_000,
  note: 'Kỳ 08–14/12',
  createdBy: 'lan',
  createdAt: ago(60 * 24),
  ...over,
})
export const channelPayouts: PayoutView[] = [
  payout({}),
  payout({
    id: 'p4',
    courier: 'Hợp tác xã vận tải hàng hóa liên tỉnh Hoàng Gia Phát – kho Bình Tân',
    paidOn: '2026-12-20',
    orders: 14,
    owed: 3_900_000,
    received: 3_482_000,
    fee: 418_000,
    note: null,
  }),
  payout({
    id: 'p2',
    channel: 'TIKTOK_SHOP',
    paidOn: '2026-12-18',
    orders: 9,
    owed: 2_250_000,
    received: 2_070_000,
    fee: 180_000,
    note: null,
  }),
  payout({
    id: 'p3',
    paidOn: '2026-12-15',
    note: null,
    createdBy: 'nguyenthiphuonganh.quanlychinhanh2',
    reversedBy: 'lan',
    reversedFor: 'Chọn nhầm đơn của cửa hàng Quận 3, đã đối soát lại ở bên đó',
  }),
]
export const storeChannelPrices: StoreChannelPriceView[] = [
  { itemId: 'm1', channel: 'GRABFOOD', price: 71_000, sharedPrice: 66_000 },
  { itemId: 'm3', channel: 'GRABFOOD', price: null, sharedPrice: 60_000 },
]
export const channelListings: ChannelListingView[] = [
  { itemId: 'm2', channel: 'GRABFOOD', listed: false, differing: 1 },
  { itemId: 'm3', channel: 'GRABFOOD', listed: true, differing: 2 },
]
export const channelPrices: ChannelPriceView[] = [
  { itemId: 'm1', channel: 'GRABFOOD', price: 66_000 },
  { itemId: 'm3', channel: 'GRABFOOD', price: 60_000 },
  { itemId: 'm1', channel: 'SHOPEE', price: 63_000 },
]

const webOrder = (id: string, over: Partial<WebOrderView>): WebOrderView => ({
  id,
  state: 'WAITING',
  delivery: true,
  guestName: 'Chị Hoa',
  phone: '0912345678',
  address: '12 Nguyễn Trãi, Quận 1',
  zone: 'Dưới 3 km',
  lines: [
    { name: 'Nước suối', options: [], quantity: 2, amount: 20_000 },
    { name: 'Áo thun', options: ['Đen', 'XL'], quantity: 1, amount: 189_000 },
  ],
  deliveryFee: 15_000,
  total: 224_000,
  placedAt: ago(6),
  expiresAt: ago(-24),
  ...over,
})
export const webOrders: WebOrderView[] = [
  webOrder('w1', {
    guestName: 'Chị Nguyễn Thị Phương Lan – công ty Hoàng Gia',
    address: 'Tòa nhà văn phòng Hoàng Gia, tầng 12, 215/7B đường Nguyễn Thị Minh Khai, Quận 3',
    zone: 'Từ 3 tới 6 km, kể cả khu công nghiệp bên kia cầu',
    note: 'Gọi trước 10 phút, để ở quầy lễ tân, không giao giờ nghỉ trưa',
    lines: [
      {
        name: 'Hộp quà Tết lớn gồm bánh, mứt, trà và rượu vang đỏ kèm thiệp viết tay',
        options: ['Giấy đỏ', 'Nơ vàng'],
        note: 'Ghi thiệp: Chúc mừng năm mới gia đình bác Tư',
        quantity: 12,
        amount: 12_600_000,
      },
      { name: 'Nước suối', options: [], quantity: 48, amount: 480_000 },
    ],
    deliveryFee: 25_000,
    total: 13_105_000,
  }),
  webOrder('w2', {
    guestName: 'Anh Nam',
    delivery: false,
    address: null,
    zone: null,
    total: 209_000,
    deliveryFee: 0,
  }),
  webOrder('w3', { state: 'ACCEPTED', guestName: 'Cô Sáu', dueAt: ago(-1500) }),
  webOrder('w4', {
    state: 'PREPARING',
    guestName: 'Chú Hùng',
    due: 224_000,
    cooking: 2,
    placedAt: ago(18),
  }),
  webOrder('w5', {
    state: 'PREPARING',
    guestName: 'Chị Mai',
    due: 209_000,
    cooking: 0,
    delivery: false,
    address: null,
    zone: null,
    placedAt: ago(31),
  }),
  webOrder('w6', {
    state: 'RETURNED',
    guestName: 'Anh Tuấn',
    due: 224_000,
    cooking: 0,
    reason: 'Không gọi được khách',
    driverId: 'u8',
    driverName: 'Trần Văn Hậu',
    placedAt: ago(75),
  }),
  webOrder('w7', {
    state: 'DELIVERING',
    guestName: 'Bác Tư',
    due: 224_000,
    cooking: 0,
    driverId: 'u8',
    driverName: 'Trần Văn Hậu',
    dispatchedAt: ago(12),
    placedAt: ago(40),
  }),
  webOrder('w13', {
    state: 'DELIVERING',
    guestName: 'Cô Bảy',
    due: 224_000,
    cooking: 0,
    courierId: 'c2',
    courier: 'Hợp tác xã vận tải hàng hóa liên tỉnh Hoàng Gia Phát – kho Bình Tân',
    courierCode: 'HGP-2412-000381-HCM',
    placedAt: ago(170),
    dispatchedAt: ago(80),
  }),
  webOrder('w8', {
    state: 'DELIVERED',
    guestName: 'Chị Trang',
    due: 1_250_000,
    total: 1_250_000,
    cooking: 0,
    driverId: 'u8',
    driverName: 'Trần Văn Hậu',
    deliveredAt: ago(35),
    placedAt: ago(90),
  }),
  webOrder('w9', {
    state: 'DELIVERED',
    guestName: 'Anh Phúc',
    due: 224_000,
    cooking: 0,
    driverId: 'u9',
    driverName: 'Nguyễn Hoàng Thiên Bảo Long',
    deliveredAt: ago(5),
    placedAt: ago(60),
  }),
  webOrder('w10', { state: 'DONE', phone: '•••678', endedAt: ago(100), placedAt: ago(160) }),
  webOrder('w11', {
    state: 'REJECTED',
    phone: '•••111',
    guestName: 'Anh Kiên',
    reason: 'Ngoài khu vực giao',
    endedAt: ago(130),
    placedAt: ago(140),
  }),
  webOrder('w12', {
    state: 'EXPIRED',
    phone: '•••222',
    guestName: 'Chị Vy',
    placedAt: ago(200),
    expiresAt: ago(170),
  }),
]
export const drivenOrders = webOrders.filter((o) => ['w7', 'w8'].includes(o.id))
export const deliverers: Deliverer[] = [
  { userId: 'u8', name: 'Trần Văn Hậu', driver: true },
  { userId: 'u9', name: 'Nguyễn Hoàng Thiên Bảo Long', driver: true },
  { userId: 'u2', name: 'Lê Quốc Bảo', driver: false },
]
export const webShop: WebShopView = {
  settings: {
    accepting: true,
    opensAt: 480,
    closesAt: 1290,
    pickup: true,
    delivery: true,
    leadMinutes: 30,
    minTotal: 50_000,
    freeShipFrom: 500_000,
    checkStock: true,
    booking: true,
    zones: [
      { id: 'z1', name: 'Dưới 3 km', fee: 15_000 },
      { id: 'z2', name: 'Từ 3 tới 6 km, kể cả khu công nghiệp bên kia cầu', fee: 25_000 },
    ],
    feeBy: 'ZONE',
    distanceFees: [],
  },
  code: 'S'.repeat(43),
  version: 1,
  mapProvider: 'TrackAsia',
}
export const webShopByKm: WebShopView = {
  ...webShop,
  settings: {
    ...webShop.settings,
    feeBy: 'DISTANCE',
    place: {
      label:
        '1238/15 Đường Nguyễn Thị Minh Khai, Phường Tân Định Mới Sáp Nhập, Thành phố Hồ Chí Minh',
      region: 'Thành phố Hồ Chí Minh',
      latitude: 10_776_900,
      longitude: 106_700_900,
    },
    distanceFees: [
      { km: 3, fee: 15_000 },
      { km: 5, fee: 25_000 },
      { km: 12, fee: 1_000_000 },
    ],
    freeShipWithinKm: 5,
  },
}
export const places: Suggestion[] = [
  {
    id: 'p1',
    label: '227 Đường Nguyễn Văn Cừ, Phường Chợ Quán, Thành phố Hồ Chí Minh',
  },
  {
    id: 'p2',
    label:
      'Chung cư Him Lam Chợ Lớn, lô E3, 491 Đường Hậu Giang, Phường Bình Phú, Thành phố Hồ Chí Minh',
  },
]
export const deliveryQuote: DeliveryQuote = {
  address: places[1]?.label ?? '',
  metres: 4_312,
  fee: 25_000,
  freeShipFrom: 500_000,
  quote: 'phieu.ky',
  expiresAt: ago(-30),
}
export const webShopUnset: WebShopView = {
  settings: { ...webShop.settings, accepting: false, delivery: false, zones: [] },
}
export const shopFrontByKm = () => ({
  ...shopFront,
  ...webShopByKm.settings,
  mapProvider: 'TrackAsia',
})
export const shopFront = {
  name: 'Bún bò Huế Cô Ba, Chi nhánh Nguyễn Thị Minh Khai',
  logoId: 'logo',
  address: stores[0]?.address,
  phone: stores[0]?.phone,
  ...webShop.settings,
  openNow: true,
  daysAhead: 7,
  bookingNoticeMinutes: 60,
  bookingDaysAhead: 30,
  guestDetailsKeptDays: 30,
}
export const myWebOrders = (['w1', 'w4', 'w7', 'w10', 'w11'] as const).flatMap((id) =>
  webOrders.filter((o) => o.id === id),
)

export const plan: MyPlan = {
  state: 'ENDING',
  name: 'Gói năm, 3 cửa hàng',
  endsOn: daysAgo(-6),
  lastDay: daysAgo(-13),
  stores: 2,
  maxStores: 3,
  staff: 8,
  maxStaff: 20,
  payments: [
    {
      at: ago(60 * 24 * 359),
      planName: 'Gói năm, 3 cửa hàng',
      endsOn: daysAgo(-6),
      amount: 4_800_000,
    },
    { at: ago(60 * 24 * 380), planName: 'Dùng thử', endsOn: daysAgo(366), amount: 0 },
  ],
}
export const planTerms: PlanTermView[] = [
  {
    id: 'g1',
    planName: 'Gói năm, 3 cửa hàng',
    endsOn: '2027-12-24',
    maxStores: 3,
    maxStaff: 20,
    paidAmount: 4_800_000,
    note: 'Chuyển khoản ngày 24/12, người chuyển là em gái chủ quán',
    createdAt: ago(300),
  },
  {
    id: 'g2',
    planName: 'Gói năm, 3 cửa hàng',
    endsOn: '2027-12-24',
    paidAmount: 48_000_000,
    createdAt: ago(320),
    voidedAt: ago(310),
    voidReason: 'Gõ thừa một số 0',
  },
]
export const supportAccess: SupportAccessView = {
  partnerName: 'Công ty TNHH Giải pháp Bán hàng Miền Nam',
  grants: [
    {
      id: 'h1',
      open: true,
      grantedAt: ago(20),
      grantedBy: 'Cô Ba',
      expiresAt: ago(-40),
      visits: [
        {
          email: 'nguyen.thi.minh.khai.ho.tro@giaiphapbanhangmiennam.vn',
          section: 'STORES',
          firstAt: ago(15),
        },
        {
          email: 'nguyen.thi.minh.khai.ho.tro@giaiphapbanhangmiennam.vn',
          section: 'MENU',
          firstAt: ago(14),
        },
      ],
    },
    {
      id: 'h2',
      open: false,
      grantedAt: ago(9000),
      grantedBy: 'Cô Ba',
      expiresAt: ago(8940),
      visits: [],
    },
  ],
}

const commission = (
  id: string,
  shopName: string,
  paidAmount: number,
  state: CommissionLineState,
): CommissionLine => ({
  id,
  shopName,
  percent: 20,
  paidAmount,
  amount: paidAmount / 5,
  state,
  earnedOn: daysAgo(state === 'HELD' ? 10 : 60),
  releasesOn: daysAgo(state === 'HELD' ? -35 : 15),
})
export const commissions: PartnerCommissions = {
  percent: 20,
  waiting: 3_360_000,
  clawBack: 480_000,
  payable: 1_240_000,
  paid: 128_640_000,
  lines: [
    commission('c1', 'Bún bò Huế Cô Ba Nguyễn Thị Minh Khai', 4_800_000, 'HELD'),
    commission(
      'c2',
      'Công ty TNHH Một Thành Viên Thương Mại Dịch Vụ Ẩm Thực Hương Vị Miền Tây',
      8_600_000,
      'READY',
    ),
    commission('c3', 'Cà phê Sân Ga', 2_400_000, 'NOT_SELLING'),
    commission('c4', 'Lẩu dê Bảy Hiền', 9_600_000, 'SHOP_SUSPENDED'),
    commission('c5', 'Phở Thìn Bờ Hồ', 2_400_000, 'TO_CLAW_BACK'),
    commission('c6', 'Trà sữa Nhà Mèo', 4_800_000, 'PAID'),
    commission('c7', 'Bánh mì Cô Hoa', 1_200_000, 'VOIDED'),
    commission('c8', 'Cơm tấm Sườn Que', 1_200_000, 'CLAWED_BACK'),
  ],
  payouts: [
    { id: 'o1', amount: 126_240_000, reference: 'FT26330887125', createdAt: ago(60 * 24 * 28) },
    {
      id: 'o2',
      amount: 2_400_000,
      reference: 'FT2630011223344556677889900 chuyển khoản hoa hồng tháng 10 cho đại lý',
      createdAt: ago(60 * 24 * 58),
    },
  ],
}
export const noCommissions: PartnerCommissions = {
  percent: 0,
  waiting: 0,
  clawBack: 0,
  payable: 0,
  paid: 0,
  lines: [],
  payouts: [],
}

const YEAR = new Date().getFullYear()
export const revenueYear: RevenueYear = {
  year: YEAR,
  mark: 3_000_000_000,
  soldBefore: 420_000_000,
  version: 2,
  sales: 2_113_450_000,
  refunded: 6_240_000,
  counted: 2_533_450_000,
  state: 'NEAR',
  months: [151, 98, 172, 181, 190, 204, 199, 187, 176, 188, 193, 174.45].map((m, i) => ({
    month: i + 1,
    orders: Math.round(m * 9),
    sales: m * 1_000_000,
  })),
  stores: [
    {
      storeId: 's1',
      name: 'Chi nhánh Nguyễn Thị Minh Khai, góc Cách Mạng Tháng Tám',
      orders: 12_034,
      sales: 1_402_300_000,
    },
    { storeId: 's2', name: 'Gò Vấp', orders: 6_987, sales: 711_150_000 },
  ],
}
export const revenueUnset: RevenueYear = {
  ...revenueYear,
  mark: null,
  soldBefore: 0,
  version: null,
  sales: 0,
  refunded: 0,
  counted: 0,
  state: 'NOT_SET',
  months: [],
  stores: [],
}

/** Đủ mọi mức như máy chủ trả; vài mức đã đổi cho thấy đường trả về. */
const level = (
  name: SettingView['name'],
  group: SettingView['group'],
  unit: SettingView['unit'],
  standard: number,
  min: number,
  max: number,
  shopWide = false,
): SettingView => ({
  name,
  group,
  unit,
  standard,
  min,
  max,
  shopWide,
  shop: CHANGED[name]?.shop ?? null,
  stores: CHANGED[name]?.stores ?? [],
})
const CHANGED: Partial<Record<SettingView['name'], Pick<SettingView, 'shop' | 'stores'>>> = {
  WEB_ORDER_WAITS: { shop: 20, stores: [{ storeId: 's1', value: 45 }] },
  QR_ROUND_TOTAL: { shop: 2_000_000, stores: [] },
  INVOICE_BY_GUEST: { shop: 1, stores: [] },
  KITCHEN_UNDO: { shop: null, stores: [{ storeId: 's1', value: 5 }] },
  LATE_CANCEL: { shop: 1, stores: [] },
}
export const reasons: ShopReasons[] = [
  {
    usedFor: 'CANCEL',
    labels: ['Khách về sớm', 'Đổ khi bưng', 'Món ra sai bàn vì phiếu in mờ quá'],
  },
  { usedFor: 'SPENDING', labels: ['Mua đá', 'Tiền giữ xe'] },
]

export const settings: SettingView[] = [
  level('SHOW_TABLES', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_KITCHEN', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_COUNTER', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_BOOKINGS', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_APPOINTMENTS', 'FEATURE', 'SWITCH', 0, 0, 1),
  level('SHOW_QUOTES', 'FEATURE', 'SWITCH', 0, 0, 1),
  level('SHOW_BUFFET', 'FEATURE', 'SWITCH', 0, 0, 1),
  level('SHOW_WEB_ORDERS', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_CHANNELS', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_STOCK', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_PURCHASING', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_CUSTOMERS', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_OFFERS', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SHOW_INVOICES', 'FEATURE', 'SWITCH', 1, 0, 1),
  level('SERVE_FIRST', 'KITCHEN', 'SWITCH', 0, 0, 1),
  level('COOK_START', 'KITCHEN', 'SWITCH', 1, 0, 1),
  level('CLOSE_WHEN_PAID', 'TABLES', 'SWITCH', 1, 0, 1),
  level('KITCHEN_UNDO', 'KITCHEN', 'MINUTES', 2, 0, 15),
  level('CLOCK_FREE', 'TABLES', 'MINUTES', 5, 0, 30),
  level('BOOKING_SHOWN', 'TABLES', 'HOURS', 3, 1, 12),
  level('BOOKING_AHEAD', 'TABLES', 'DAYS', 180, 7, 365),
  level('QR_ORDER', 'QR', 'SWITCH', 1, 0, 1),
  level('QR_DIRECT', 'QR', 'SWITCH', 1, 0, 1),
  level('QR_ITEM_QUANTITY', 'QR', 'COUNT', 10, 1, 50),
  level('QR_ROUND_TOTAL', 'QR', 'DONG', 1_000_000, 100_000, 20_000_000),
  level('QR_ROUNDS', 'QR', 'COUNT', 5, 1, 20),
  level('QR_TABLE_WAITING', 'QR', 'COUNT', 5, 1, 20),
  level('QR_ROUND_WAITS', 'QR', 'MINUTES', 30, 5, 120),
  level('QR_BILL_KEPT', 'QR', 'HOURS', 2, 1, 24),
  level('GUEST_BOOKING_NOTICE', 'GUEST_BOOKING', 'MINUTES', 60, 0, 1_440),
  level('GUEST_BOOKING_AHEAD', 'GUEST_BOOKING', 'DAYS', 30, 1, 180),
  level('GUEST_BOOKING_LENGTH', 'GUEST_BOOKING', 'MINUTES', 120, 30, 360),
  level('GUEST_BOOKING_OPEN', 'GUEST_BOOKING', 'COUNT', 2, 1, 10),
  level('GUEST_BOOKING_WAITING', 'GUEST_BOOKING', 'COUNT', 50, 5, 200),
  level('INVOICE_BY_GUEST', 'INVOICE', 'SWITCH', 0, 0, 1),
  level('INVOICE_GUEST_HOURS', 'INVOICE', 'HOURS', 24, 1, 72),
  level('WEB_ORDER_WAITS', 'WEB_ORDER', 'MINUTES', 30, 5, 120),
  level('WEB_SCHEDULED_WAITS', 'WEB_ORDER', 'HOURS', 12, 1, 48),
  level('WEB_ORDER_AHEAD', 'WEB_ORDER', 'DAYS', 7, 1, 30),
  level('WEB_GUEST_WAITING', 'WEB_ORDER', 'COUNT', 3, 1, 10),
  level('WEB_STORE_WAITING', 'WEB_ORDER', 'COUNT', 50, 5, 200),
  level('WEB_MAP_CALLS', 'WEB_ORDER', 'COUNT', 1_000, 100, 5_000),
  level('LATE_CANCEL', 'APPROVAL', 'SWITCH', 0, 0, 1),
  level('LATE_CANCEL_WAIT', 'APPROVAL', 'MINUTES', 2, 1, 30),
  level('LATE_CANCEL_AMOUNT', 'APPROVAL', 'DONG', 100_000, 10_000, 2_000_000),
  level('LATE_CANCEL_COUNT', 'APPROVAL', 'COUNT', 2, 1, 20),
  level('PETTY_CASH', 'STAFF', 'DONG', 0, 0, 2_000_000),
  level('PETTY_CASH_SHIFT', 'STAFF', 'DONG', 300_000, 10_000, 10_000_000),
  level('RETURN_BY_CASHIER', 'STAFF', 'DAYS', 30, 0, 365),
  level('KITCHEN_CANCELS', 'STAFF', 'SWITCH', 1, 0, 1),
  level('MANAGER_PRICES', 'STAFF', 'SWITCH', 1, 0, 1, true),
  level('CREDIT_TERM', 'CUSTOMER', 'DAYS', 30, 1, 365, true),
  level('TIER_WINDOW', 'CUSTOMER', 'DAYS', 365, 30, 730, true),
  level('POINTS_SOON', 'CUSTOMER', 'DAYS', 30, 1, 90, true),
  level('GUEST_DETAILS_KEPT', 'CUSTOMER', 'DAYS', 30, 7, 30),
  level('SOLD_OUT_BY_STOCK', 'STOCK', 'SWITCH', 0, 0, 1),
  level('EXPIRY_SOON', 'STOCK', 'DAYS', 7, 1, 90),
  level('SUPPLIER_DUE_SOON', 'STOCK', 'DAYS', 3, 1, 30),
  level('LOSS_SLIPS', 'STOCK', 'COUNT', 3, 1, 20),
  level('LOSS_AMOUNT', 'STOCK', 'DONG', 100_000, 10_000, 10_000_000),
  level('LOSS_TIMES', 'STOCK', 'TIMES', 3, 2, 10),
  level('ALERT_CANCEL_AFTER_BILL', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_CANCEL_AFTER_BILL_AMOUNT', 'ALERT', 'DONG', 100_000, 10_000, 10_000_000),
  level('ALERT_DISCOUNT_AFTER_BILL', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_DISCOUNT_AFTER_BILL_AMOUNT', 'ALERT', 'DONG', 100_000, 10_000, 10_000_000),
  level('ALERT_REFUND_WITHOUT_GOODS', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_REFUND_WITHOUT_GOODS_AMOUNT', 'ALERT', 'DONG', 100_000, 10_000, 10_000_000),
  level('ALERT_DEPOSIT_ELSEWHERE', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_DEPOSIT_ELSEWHERE_AMOUNT', 'ALERT', 'DONG', 100_000, 10_000, 10_000_000),
  level('ALERT_CASH_DIFFERENCE', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_CASH_DIFFERENCE_AMOUNT', 'ALERT', 'DONG', 50_000, 5_000, 5_000_000),
  level('ALERT_CASH_DIFFERENCE_SHIFTS', 'ALERT', 'COUNT', 3, 1, 5),
  level('ALERT_CASH_DIFFERENCE_OF', 'ALERT', 'COUNT', 5, 5, 30),
  level('ALERT_CANCEL_RATE', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_CANCEL_RATE_DAYS', 'ALERT', 'DAYS', 7, 1, 30),
  level('ALERT_CANCEL_RATE_ORDERS', 'ALERT', 'COUNT', 20, 5, 500),
  level('ALERT_CANCEL_RATE_CANCELLED', 'ALERT', 'COUNT', 5, 2, 100),
  level('ALERT_CANCEL_RATE_TIMES', 'ALERT', 'TIMES', 3, 2, 10),
  level('ALERT_STOCK_LOSS', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_STOCK_LOSS_DAYS', 'ALERT', 'DAYS', 30, 7, 90),
  level('ALERT_STOCK_LOSS_PORTIONS', 'ALERT', 'COUNT', 50, 5, 1_000),
  level('ALERT_STOCK_LOSS_PERCENT', 'ALERT', 'PERCENT', 10, 1, 50),
  level('ALERT_CLOCK_STOPPED', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_CLOCK_STOPPED_AFTER', 'ALERT', 'MINUTES', 30, 10, 180),
  level('ALERT_CLOCK_STOPPED_DAYS', 'ALERT', 'DAYS', 7, 1, 30),
  level('ALERT_CLOCK_STOPPED_COUNT', 'ALERT', 'COUNT', 3, 1, 50),
  level('ALERT_CLOCK_STOPPED_PERCENT', 'ALERT', 'PERCENT', 10, 1, 100),
  level('ALERT_POINTS_OFTEN', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_POINTS_OFTEN_BILLS', 'ALERT', 'COUNT', 3, 2, 20),
  level('ALERT_GROUP_PRICE_OFTEN', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_TICKETS_SHORT', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_TICKETS_SHORT_AMOUNT', 'ALERT', 'DONG', 100_000, 10_000, 10_000_000),
  level('ALERT_GROUP_PRICE_BILLS', 'ALERT', 'COUNT', 3, 2, 50),
  level('ALERT_CHANNEL_PRICE_LOW', 'ALERT', 'SWITCH', 1, 0, 1),
  level('ALERT_CHANNEL_PRICE_LOW_PERCENT', 'ALERT', 'PERCENT', 30, 1, 100),
  level('ALERT_QUIET', 'ALERT', 'DAYS', 7, 1, 30),
  level('CHANNEL_LATE', 'ALERT', 'DAYS', 15, 1, 90),
  level('COURIER_LATE', 'ALERT', 'DAYS', 15, 1, 90),
]
export const storeRules: StoreRules = {
  kitchenUndoMinutes: 2,
  bookingShownHours: 3,
  returnDays: 30,
  expirySoonDays: 7,
  webOrderWaitsMinutes: 30,
  guestDetailsKeptDays: 30,
  pettyCash: 50_000,
  cookStart: true,
  serveFirst: false,
  closeWhenPaid: true,
  guestInvoiceHours: 24,
  hidden: [],
}

export const shopRoles: ShopRoleView[] = [
  {
    id: 'vt1',
    name: 'Phục vụ kiêm bếp và giao hàng buổi tối cuối tuần',
    roles: ['WAITER', 'KITCHEN', 'DRIVER'],
    denied: [],
    active: true,
    people: 3,
    version: 0,
  },
  {
    id: 'vt2',
    name: 'Thu ngân kiêm kho',
    roles: ['CASHIER', 'WAREHOUSE'],
    denied: ['DISCOUNT', 'CREDIT', 'CASH_MOVE'],
    active: true,
    people: 1,
    version: 0,
  },
  {
    id: 'vt3',
    name: 'Trưởng ca',
    roles: ['MANAGER'],
    denied: ['MENU', 'REPORTS', 'STAFF'],
    active: false,
    people: 0,
    version: 2,
  },
]

const PAPER_PARTS = ['LOGO', 'ADDRESS', 'PHONE', 'CASHIER'] as const
const template = (
  kind: PrintTemplateView['kind'],
  over: Partial<PrintTemplateView> = {},
): PrintTemplateView => ({
  kind,
  paper: 'MM80',
  parts: [...PAPER_PARTS, 'CUSTOMER', 'FOOTER'],
  hidden: [],
  layout: [],
  standard: [],
  required: [],
  variables: [],
  version: 0,
  ...over,
})
type Blocks = PrintTemplateView['standard']
const HEAD: Blocks = ['LOGO', 'SHOP', 'ADDRESS', 'PHONE', 'TITLE']
const TAIL: Blocks = ['PRINTED_AT', 'CASHIER', 'FOOTER']
const laidOut = (
  middle: Blocks,
  variables: string[],
  own: PrintTemplateView['layout'] = [],
): Partial<PrintTemplateView> => {
  const standard = [...HEAD, ...middle, ...TAIL]
  return {
    standard,
    required: standard.filter(
      (b) => !['LOGO', 'ADDRESS', 'PHONE', 'CUSTOMER', 'CASHIER', 'FOOTER'].includes(b),
    ),
    layout: [...standard.map((type) => ({ type })), ...own],
    variables: [...variables, 'shop.name', 'store.phone', 'print.by', 'print.at'],
  }
}
const ORDER_VARIABLES = ['order.number', 'order.label', 'order.total', 'order.due']
const BILL_BLOCKS: Blocks = ['GOODS', 'SUMS', 'PAID', 'CUSTOMER', 'INVOICE_QR']
const SOLD = laidOut(BILL_BLOCKS, [...ORDER_VARIABLES, 'customer.name', 'customer.points'])
/** Dòng chữ dài nhất cho phép, không có dấu cách: thứ dễ làm vỡ giấy 58 mm nhất. */
export const ownBlocks: PrintTemplateView['layout'] = [
  { type: 'LINE' },
  {
    type: 'TEXT',
    text: 'Cảm ơn {{customer.name}}, hẹn gặp lại!',
    align: 'CENTER',
    size: 'LARGE',
    bold: true,
  },
  { type: 'TEXT', text: 'Khongdaucach'.repeat(16), align: 'RIGHT', size: 'LARGE', bold: false },
  { type: 'SPACE' },
  { type: 'TEXT', text: 'Tổng {{order.total}}', align: 'LEFT', size: 'SMALL', bold: false },
]
export const printTemplates: PrintTemplateView[] = [
  template('BILL', SOLD),
  template('RECEIPT', {
    ...SOLD,
    layout: (SOLD.layout ?? []).filter((b) => b.type !== 'CUSTOMER'),
    hidden: ['CUSTOMER'],
    version: 2,
  }),
  template('KITCHEN', { parts: ['CASHIER'] }),
  template('DELIVERY', {
    ...laidOut(['RECIPIENT', 'GOODS', 'SUMS', 'PAID', 'SIGNS'], ORDER_VARIABLES),
    parts: [...PAPER_PARTS, 'FOOTER'],
  }),
  template('RETURN', { parts: [...PAPER_PARTS, 'FOOTER'] }),
  template('CASH_MOVE', { parts: [...PAPER_PARTS] }),
  template('SHIFT', { parts: [...PAPER_PARTS] }),
  template('STOCK', { parts: [...PAPER_PARTS], paper: 'A5' }),
  template('QUOTE', {
    ...laidOut(['CUSTOMER', 'GOODS', 'SUMS', 'VALID_UNTIL'], ['quote.number', 'quote.total']),
    paper: 'A4',
  }),
]
const printed = (id: string, over: Partial<PrintView>): PrintView => ({
  id,
  kind: 'BILL',
  documentId: 'd1',
  orderId: 'd1',
  part: null,
  title: 'Bàn 1',
  day: null,
  number: 1,
  printedBy: 'nguyenthiphuonganh.quanlychinhanh2',
  printedAt: ago(12),
  ...over,
})
export const printLog: PrintLogView = {
  people: [
    { userId: '6f9619ff-8b86-4d01-b42d-00c04fc964ff', name: 'nguyenthiphuonganh.quanlychinhanh2' },
    { userId: '7f9619ff-8b86-4d01-b42d-00c04fc964ff', name: 'Lan' },
  ],
  prints: [
    printed('in1', { number: 3 }),
    printed('in2', { number: 2, printedAt: ago(20), printedBy: 'Lan' }),
    printed('in3', { kind: 'KITCHEN', part: 'Bếp nóng', title: 'Phòng lạnh VIP 2 – cạnh cửa sổ' }),
    printed('in4', { kind: 'RECEIPT', title: 'Mang đi 44', orderId: 'm44', printedAt: ago(41) }),
    printed('in5', { kind: 'CASH_MOVE', orderId: null, title: LONG_NOTE, day: '2026-12-23' }),
    printed('in6', { kind: 'STOCK', orderId: null, title: 'Chuyển kho', printedAt: ago(90) }),
    printed('in7', {
      kind: 'SHIFT',
      orderId: null,
      title: 'Quầy chính',
      day: '2026-12-22',
      printedAt: ago(1500),
    }),
    printed('in8', { kind: 'QUOTE', orderId: null, title: SITE, printedAt: ago(1510) }),
  ],
}

const invoice = (id: string, over: Partial<InvoiceView>): InvoiceView => ({
  id,
  orderId: 'q52',
  orderTitle: 'Bàn 1',
  orderNumber: 41,
  day: '2026-12-23',
  status: 'WAITING',
  buyer: {
    kind: 'COMPANY',
    name: 'Công ty TNHH Một thành viên Thương mại Dịch vụ Xuất nhập khẩu Hoa Sen Phương Nam',
    taxCode: '0312345678-001',
    address: '214/12 Nguyễn Thị Minh Khai, Phường Xuân Hòa, Thành phố Hồ Chí Minh',
    email: 'phongketoan.hoadon@hoasenphuongnam.com.vn',
  },
  amount: 1_535_000,
  changed: false,
  askedBy: 'nguyenthiphuonganh.quanlychinhanh2',
  askedAt: ago(40),
  version: 0,
  ...over,
})
export const invoiceWaiting = invoice('hd1', {})
const recordedInvoice = invoice('hd4', {
  status: 'RECORDED',
  orderTitle: 'Mang đi 44',
  invoice: { symbol: '1C26TAA', number: 126, issuedOn: '2026-12-23' },
})
export const invoices: InvoiceView[] = [
  invoiceWaiting,
  invoice('hd2', {
    orderTitle: 'Phòng lạnh VIP 2 – cạnh cửa sổ',
    buyer: { kind: 'PERSON', name: 'Nguyễn Thị Lan' },
    askedBy: null,
    amount: 125_000,
  }),
  invoice('hd3', { orderTitle: 'Đơn 52', changed: true, amount: 112_345_000 }),
  recordedInvoice,
]
export const invoiceDetail: InvoiceDetail = {
  request: recordedInvoice,
  records: [
    {
      id: 'g2',
      invoice: { symbol: '1C26TAA', number: 126, issuedOn: '2026-12-23' },
      reason: 'Gõ nhầm số, xem lại trên phần mềm hóa đơn',
      recordedBy: 'Lan',
      recordedAt: ago(10),
    },
    {
      id: 'g1',
      invoice: { symbol: '1C26TAA', number: 162, issuedOn: '2026-12-23' },
      recordedBy: 'nguyenthiphuonganh.quanlychinhanh2',
      recordedAt: ago(20),
    },
  ],
}
export const invoiceSummary: InvoiceSummary = {
  sold: { orders: 64, total: 112_485_000 },
  asked: { orders: 4, total: 15_320_000 },
  missing: { orders: 60, total: 97_165_000 },
  waiting: 3,
  recorded: 1,
}
export const noInvoices: InvoiceSummary = {
  sold: { orders: 0, total: 0 },
  asked: { orders: 0, total: 0 },
  missing: { orders: 0, total: 0 },
  waiting: 0,
  recorded: 0,
}
export const missingInvoices: MissingInvoice[] = [
  {
    id: 'q52',
    orderTitle: 'Phòng lạnh VIP 2 – cạnh cửa sổ',
    orderNumber: 52,
    day: '2026-12-23',
    total: 1_226_000,
  },
  { id: 'm44', orderTitle: 'Mang đi 44', orderNumber: 44, day: '2026-12-23', total: 95_000 },
  { id: 'q60', orderTitle: 'Đơn 60', orderNumber: 60, day: '2026-12-22', total: 112_345_000 },
]
export const guestInvoice: GuestInvoice = {
  state: 'READY',
  shop: 'Quán Cơm Tấm Sườn Bì Chả Cô Ba Sài Gòn, Nguyễn Thị Minh Khai',
  number: 41,
  day: '2026-12-23',
  total: 1_535_000,
  until: ago(-1300),
  training: false,
}

const LONG_FOOT =
  'Cảm ơn quý khách, hẹn gặp lại.\nMật khẩu wifi: bunbohue2026\nChuyển khoản: 0123 456 789 Ngân hàng Ngoại thương'
export const configVersions: ConfigVersionPage = {
  versions: [
    {
      id: 'v1',
      part: 'LEVELS',
      cause: 'EDIT',
      actorName: 'Nguyễn Hoàng Phương Thảo Vy',
      changedAt: '2026-12-23T03:10:00Z',
      changes: [
        { field: 'LATE_CANCEL', from: null, to: '1' },
        { field: 'QR_ROUND_TOTAL', from: '1000000', to: '2000000' },
        { field: 'SHOW_CHANNELS', from: '0', to: null },
      ],
    },
    {
      id: 'v2',
      part: 'PRINT_BILL',
      storeId: 's1',
      storeName: 'Chi nhánh Nguyễn Thị Minh Khai',
      cause: 'COPY',
      actorName: 'Lan',
      changedAt: '2026-12-22T14:40:00Z',
      changes: [
        { field: 'PAPER', from: 'K80', to: 'K58' },
        { field: 'TEXT', from: 'Cảm ơn quý khách', to: LONG_FOOT },
      ],
    },
    {
      id: 'v3',
      part: 'WEB_SHOP',
      storeId: 's2',
      storeName: 'Chi nhánh 2',
      cause: 'RESTORE',
      actorName: 'Lan',
      changedAt: '2026-12-22T02:05:00Z',
      changes: [
        { field: 'OPENS_AT', from: '420', to: '480' },
        { field: 'ZONE', of: 'Khu dân cư Trung Sơn, Bình Hưng', from: '15000', to: '25000' },
        { field: 'FREE_SHIP_FROM', from: '300000', to: null },
      ],
    },
    {
      id: 'v4',
      part: 'REASONS',
      cause: 'EDIT',
      actorName: null,
      changedAt: '2026-12-20T09:00:00Z',
      changes: [{ field: 'CANCEL', from: null, to: 'Khách về sớm\nĐổ khi bưng' }],
    },
  ],
  next: null,
}
export const configDifference: ConfigDifference = {
  part: 'LEVELS',
  changes: [
    { field: 'LATE_CANCEL', from: '1', to: null },
    { field: 'QR_ROUND_TOTAL', from: '2000000', to: '1000000' },
    { field: 'KITCHEN_UNDO', from: '5', to: '2' },
  ],
  skipped: ['WEB_MAP_CALLS'],
  problem: null,
  stamp: 'x',
}
export const configCopyPreview: ConfigCopyPreview = {
  stamp: 'x',
  stores: [
    {
      storeId: 's2',
      parts: [
        {
          part: 'LEVELS',
          changes: [
            { field: 'KITCHEN_UNDO', from: null, to: '5' },
            { field: 'WEB_ORDER_WAITS', from: '20', to: '45' },
          ],
        },
        { part: 'SERVICE_CHARGE', changes: [] },
        { part: 'DISCOUNT_LIMITS', changes: [] },
        {
          part: 'PRINT_BILL',
          changes: [
            { field: 'PART', of: 'LOGO', from: null, to: 'SHOWN' },
            { field: 'TEXT', from: null, to: LONG_FOOT },
          ],
        },
        { part: 'WEB_SHOP', changes: [], problem: 'STORE_PLACE_MISSING' },
        { part: 'TABLES', changes: [], problem: 'TABLES_EXIST' },
      ],
    },
  ],
}

/** Quán lẩu nướng: món trong hai nhóm đầu đi theo vé. */
export const buffetPlans: BuffetPlanView[] = [
  {
    id: 'v1',
    name: 'Buffet lẩu nướng 299',
    minutes: 120,
    lastOrderMinutes: 15,
    categoryIds: ['c1', 'c2'],
    tickets: [
      { itemId: 'vl', name: 'Người lớn', price: 299_000, version: 0 },
      {
        itemId: 'vt',
        name: 'Trẻ em từ 1 m tới 1 m 3, có người lớn đi kèm',
        price: 149_000,
        version: 0,
      },
      { itemId: 'vn', name: 'Trẻ dưới 1 m', price: 0, version: 0 },
    ],
    active: true,
    version: 1,
  },
  {
    id: 'v2',
    name: 'Buffet hải sản cao cấp cuối tuần, gồm tôm hùm và hàu sữa',
    minutes: null,
    lastOrderMinutes: 0,
    categoryIds: ['c1', 'c2', 'c4'],
    tickets: [{ itemId: 'vh', name: 'Mỗi khách', price: 599_000, version: 0 }],
    active: true,
    version: 0,
  },
  {
    id: 'v3',
    name: 'Buffet trưa văn phòng',
    minutes: 60,
    lastOrderMinutes: 10,
    categoryIds: ['c1'],
    tickets: [{ itemId: 'vv', name: 'Mỗi khách', price: 159_000, version: 0 }],
    active: false,
    version: 2,
  },
]
export const buffetMenu: StoreMenu = {
  ...menu,
  buffets: buffetPlans
    .filter((p) => p.active)
    .map((p) => ({ ...p, ticketIds: p.tickets.map((t) => t.itemId) })),
  categories: [
    ...menu.categories.map((c) => ({ ...c, ticketOnly: c.id === 'c4' })),
    ...buffetPlans
      .filter((p) => p.active)
      .map((p) => ({
        id: p.id,
        name: p.name,
        serving: true,
        ticketOnly: false,
        tickets: true,
        items: p.tickets.map((t) =>
          item(t.itemId, t.name, t.price, { goods: { unit: 'vé', barcodes: [], service: true } }),
        ),
      })),
  ],
}
export const buffetAt = (minutesLeft: number): Buffet => ({
  planId: 'v1',
  plan: 'Buffet lẩu nướng 299',
  tickets: 4,
  categoryIds: ['c1', 'c2'],
  startedAt: ago(120 - minutesLeft),
  soonAt: ago(15 - minutesLeft),
  lastOrderAt: ago(15 - minutesLeft),
  endsAt: ago(-minutesLeft),
  extendedMinutes: 0,
  now: ago(0),
})
export const buffetSession: SessionView = {
  ...session,
  id: 'pvet',
  tableName: 'Bàn 9',
  orderId: 'dvet',
  guests: 6,
  buffet: buffetAt(75),
}
export const buffetOrder: OrderView = {
  ...order,
  id: 'dvet',
  label: 'Bàn 9',
  subtotal: 1_091_000,
  servicePercent: 0,
  serviceFee: 0,
  surcharge: 0,
  total: 1_091_000,
  paid: 0,
  due: 1_091_000,
  billPrints: 0,
  bills: [{ id: 'dvet', label: 'Bàn 9', main: true, total: 1_091_000, due: 1_091_000 }],
  discounts: [],
  lines: [
    {
      ...line,
      id: 'x1',
      name: 'Người lớn',
      unitPrice: 299_000,
      quantity: 3,
      amount: 897_000,
      status: 'SERVED',
      goods: true,
      ticket: true,
    },
    {
      ...line,
      id: 'x2',
      name: 'Trẻ em từ 1 m tới 1 m 3, có người lớn đi kèm',
      unitPrice: 149_000,
      quantity: 1,
      amount: 149_000,
      status: 'SERVED',
      goods: true,
      ticket: true,
    },
    {
      ...line,
      id: 'x3',
      name: 'Bún bò Huế',
      unitPrice: 0,
      quantity: 3,
      amount: 0,
      status: 'PREPARING',
      listPrice: 55_000,
    },
    {
      ...line,
      id: 'x4',
      name: 'Gỏi cuốn tôm thịt',
      options: ['Thêm nước chấm'],
      unitPrice: 5_000,
      quantity: 1,
      amount: 5_000,
      status: 'SERVED',
      listPrice: 35_000,
    },
    {
      ...line,
      id: 'x5',
      name: 'Chả giò',
      unitPrice: 0,
      quantity: 2,
      amount: 0,
      status: 'SERVED',
      listPrice: 40_000,
    },
    {
      ...line,
      id: 'x6',
      name: 'Bia Hà Nội',
      unitPrice: 20_000,
      quantity: 2,
      amount: 40_000,
      status: 'SERVED',
    },
  ],
}
export const buffetFloor: FloorTable[] = [
  table(
    'Bàn 9',
    'Khu nướng',
    seated(45, 1_091_000, { guests: 6, buffet: buffetAt(75), waiting: 1 }),
  ),
  table('Bàn 10', 'Khu nướng', seated(110, 1_196_000, { guests: 4, buffet: buffetAt(10) })),
  table('Bàn 11', 'Khu nướng', seated(125, 897_000, { guests: 3, buffet: buffetAt(0), ready: 1 })),
  ...floor.slice(0, 6),
]
export const buffetGuestMenu = {
  ...guestMenu,
  categories: guestMenu.categories.map((c) => ({
    ...c,
    ticketOnly: c.id === 'c4' || c.id === 'c1',
  })),
  buffets: buffetMenu.buffets.map((b) => ({
    id: b.id,
    name: b.name,
    minutes: b.minutes ?? null,
    tickets: (buffetPlans.find((p) => p.id === b.id)?.tickets ?? []).map(({ name, price }) => ({
      name,
      price,
    })),
  })),
}
