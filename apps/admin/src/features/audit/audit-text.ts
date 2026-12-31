import type {
  AuditEntry,
  AuditEntryAction,
  Change,
  ChangeField,
  ListAuditEntriesGroup,
  SettingView,
} from '@/api/generated/api'
import { CASH_KIND } from '@/features/cash/approvals-page'
import { duties } from '@/features/people/rights'
import { LINE_OPTIONS } from '@/features/people/trade-choice'
import { KIND_NAMES, PAPER_NAMES, PART_NAMES } from '@/features/printing/labels'
import { RETURN_REASONS } from '@/features/returns/labels'
import { RULE_TITLES } from '@/features/risk/alert-text'
import { OUTCOMES } from '@/features/risk/alerts-page'
import { CANCEL_REASONS, DISCOUNT_REASONS } from '@/features/selling/labels'
import { CONFIG_NAMES } from '@/features/settings/config-text'
import { sayValue } from '@/features/settings/setting-row'
import { labelOf } from '@/features/settings/setting-text'
import { DOCUMENT_KIND, ISSUE_REASONS } from '@/features/stock/labels'
import { formatDateTime, formatDay, formatDigits, formatHour, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { ROLE_NAMES } from '@/session/tenant'

export type AuditGroup = NonNullable<ListAuditEntriesGroup>

export const GROUP_NAMES: Record<AuditGroup, string> = {
  MONEY: 'Tiền và ca',
  ORDERS: 'Đơn và giảm giá',
  get MENU() {
    return say('Thực đơn và giá')
  },
  STOCK: 'Kho và nhập hàng',
  CUSTOMERS: 'Khách và ưu đãi',
  PEOPLE: 'Nhân viên và quyền',
  SETTINGS: 'Thiết lập',
  SUPPORT: 'Hỗ trợ và gói cước',
}

/** Tên việc, viết theo lời quán ăn. Máy chủ thêm loại việc mà quên ở đây thì không biên dịch được. */
const TITLES: Record<AuditEntryAction, string> = {
  SHIFT_OPENED: 'Mở ca',
  SHIFT_CLOSED: 'Đóng ca',
  CASH_DRAWER_SAVED: 'Lưu két',
  CASH_SPENT_WITHIN_LIMIT: 'Chi tiền trong mức tự chi',
  CASH_MOVEMENT_APPROVED: 'Duyệt thu, chi tiền',
  CASH_MOVEMENT_REJECTED: 'Từ chối thu, chi tiền',
  CASH_ROUNDING_CHANGED: 'Đổi mức làm tròn tiền mặt',
  REFUND_APPROVED: 'Duyệt hoàn tiền',
  REFUND_REJECTED: 'Từ chối hoàn tiền',
  RETURN_APPROVED: 'Duyệt trả hàng',
  RETURN_REJECTED: 'Từ chối trả hàng',
  DEPOSIT_TAKEN: 'Nhận cọc',
  DEPOSIT_USED: 'Trừ cọc vào bill',
  DEPOSIT_RETURN_ASKED: 'Xin trả cọc',
  DEPOSIT_KEPT: 'Giữ lại cọc',
  CHANNEL_PAYOUT_RECORDED: 'Ghi tiền kênh bán trả',
  CHANNEL_PAYOUT_REVERSED: 'Bỏ lần ghi tiền kênh bán trả',
  CHANNEL_IMPORT_STARTED: 'Nhập đơn từ file sàn',
  CHANNEL_ORDER_IMPORTED: 'Ghi một đơn từ file sàn',
  INVOICE_ASKED: 'Yêu cầu hóa đơn',
  INVOICE_BUYER_CHANGED: 'Sửa thông tin người mua hóa đơn',
  INVOICE_CANCELLED: 'Bỏ yêu cầu hóa đơn',
  INVOICE_RECORDED: 'Ghi số hóa đơn đã xuất',
  INVOICE_CORRECTED: 'Sửa số hóa đơn đã ghi',
  INVOICES_EXPORTED: 'Tải bảng kê hóa đơn',
  WORKER_PAID: 'Chốt hoa hồng người làm',
  WORKER_PAYMENT_VOIDED: 'Bỏ lần chốt hoa hồng',
  REVENUE_MARK_CHANGED: 'Đổi mốc doanh thu năm',

  BUFFET_SOLD: 'Bán vé buffet',
  BUFFET_CHANGED: 'Đổi loại vé buffet',
  BUFFET_EXTENDED: 'Thêm giờ ăn buffet',
  BUFFET_SHORT: 'Đóng bàn thiếu vé buffet',
  GUESTS_LOWERED: 'Giảm số khách của bàn',
  ITEM_CANCELLED: 'Hủy món',
  ITEM_CANCELLED_FIRST: 'Hủy món trước, chờ duyệt sau',
  ITEM_CANCEL_REJECTED: 'Từ chối hủy món',
  DISCOUNT_REQUESTED: 'Xin giảm giá',
  DISCOUNT_APPROVED: 'Giảm giá',
  DISCOUNT_REJECTED: 'Từ chối giảm giá',
  DISCOUNT_REMOVED: 'Bỏ giảm giá',
  SURCHARGE_ADDED: 'Cộng phụ thu bàn',
  SURCHARGE_WAIVED: 'Miễn phụ thu',
  ORDER_MOVED: 'Chuyển bàn',
  BILL_LINES_MOVED: 'Chuyển món sang bill khác',
  TABLES_JOINED: 'Gộp bàn',
  TABLES_SEPARATED: 'Tách bàn',
  EMPTY_TABLE_JOINED: 'Ghép thêm bàn trống',
  EMPTY_TABLE_SEPARATED: 'Bỏ ghép bàn trống',
  TABLE_CLOCK_STOPPED: 'Dừng tính giờ',
  TABLE_CLOCK_RESUMED: 'Tính giờ tiếp',
  TABLE_CLOCK_CORRECTED: 'Sửa giờ đã tính',
  PRINTED_AGAIN: 'In lại phiếu',
  SERVICE_WORKER_CHANGED: 'Đổi người làm dịch vụ',
  SERIAL_RECORDED: 'Ghi số sê-ri',
  SERIAL_REMOVED: 'Bỏ số sê-ri',
  WEB_ORDER_REJECTED: 'Từ chối đơn web',
  WEB_ORDER_DRIVER_CHANGED: 'Đổi người giao đơn web',
  WEB_ORDER_DELIVERED: 'Báo đơn web đã giao',
  WEB_ORDER_RETURNED: 'Báo đơn web không giao được',
  QUOTE_PRICE_LOWERED: 'Báo giá thấp hơn giá bán',
  QUOTE_EXTENDED: 'Gia hạn báo giá',
  QUOTE_CLOSED: 'Đóng báo giá',
  BOOKING_CREATED: 'Nhận đặt bàn',
  BOOKING_CHANGED: 'Sửa đặt bàn',
  BOOKING_CONFIRMED: 'Xác nhận đặt bàn',
  BOOKING_LINKED: 'Gắn đặt bàn với bàn đang mở',
  BOOKING_SEATED: 'Khách đặt bàn đã tới',
  BOOKING_CANCELLED: 'Hủy đặt bàn',
  BOOKING_NO_SHOW: 'Khách đặt bàn không tới',
  APPOINTMENT_CREATED: 'Tạo lịch hẹn',
  APPOINTMENT_CHANGED: 'Sửa lịch hẹn',
  APPOINTMENT_ARRIVED: 'Khách hẹn đã tới',
  APPOINTMENT_CANCELLED: 'Hủy lịch hẹn',
  APPOINTMENT_NO_SHOW: 'Khách hẹn không tới',
  RISK_ALERT_CONCLUDED: 'Kết luận cảnh báo',

  BUFFET_PLAN_CREATED: 'Thêm loại vé buffet',
  BUFFET_PLAN_CHANGED: 'Sửa loại vé buffet',
  MENU_ITEM_CREATED: 'Thêm món',
  MENU_ITEM_CHANGED: 'Sửa món',
  MENU_CATEGORY_CREATED: 'Thêm nhóm món',
  MENU_CATEGORY_CHANGED: 'Sửa nhóm món',
  OPTION_GROUP_CREATED: 'Thêm nhóm tùy chọn',
  OPTION_GROUP_CHANGED: 'Sửa nhóm tùy chọn',
  PRODUCT_CREATED: 'Thêm hàng nhiều phân loại',
  PRODUCT_CHANGED: 'Sửa hàng nhiều phân loại',
  PRICE_SCHEDULE_CREATED: 'Thêm giá theo lịch',
  PRICE_SCHEDULE_CHANGED: 'Sửa giá theo lịch',
  PRICE_GROUP_CREATED: 'Thêm nhóm giá',
  PRICE_GROUP_CHANGED: 'Sửa nhóm giá',
  STORE_PRICE_CHANGED: 'Đổi giá riêng của cửa hàng',
  CHANNEL_PRICE_CHANGED: 'Đổi giá trên kênh bán',
  CHANNEL_LISTING_CHANGED: 'Đổi món bán trên kênh',
  CHANNEL_ITEM_MATCHED: 'Ghép hàng của sàn',
  SOLD_OUT: 'Báo hết',
  BACK_IN_STOCK: 'Báo có lại',
  OPTION_WITHHELD: 'Ngừng bán tùy chọn',
  OPTION_OFFERED: 'Bán lại tùy chọn',

  STOCK_ITEM_CREATED: 'Thêm nguyên liệu',
  STOCK_ITEM_CHANGED: 'Sửa nguyên liệu',
  RECIPE_CHANGED: 'Sửa định lượng',
  STOCK_DOCUMENT_CREATED: 'Lập phiếu kho',
  STOCK_DOCUMENT_APPROVED: 'Duyệt phiếu kho',
  STOCK_DOCUMENT_REJECTED: 'Từ chối phiếu kho',
  STOCK_TRANSFER_SENT: 'Chuyển kho đi',
  STOCK_TRANSFER_RECEIVED: 'Nhận hàng chuyển kho',
  STOCK_TRANSFER_CANCELLED: 'Hủy chuyển kho',
  STOCK_BATCH_NOTED: 'Ghi lô hàng',
  STOCK_BATCH_REMOVED: 'Bỏ lô hàng',
  PURCHASE_ORDERED: 'Đặt hàng nhà cung cấp',
  PURCHASE_CANCELLED: 'Hủy đơn đặt hàng',
  SUPPLIER_CREATED: 'Thêm nhà cung cấp',
  SUPPLIER_CHANGED: 'Sửa nhà cung cấp',
  SUPPLIER_BILLED: 'Ghi nợ nhà cung cấp',
  SUPPLIER_PAID: 'Trả tiền nhà cung cấp',
  SUPPLIER_DEBT_ADJUSTED: 'Chỉnh nợ nhà cung cấp',

  CUSTOMER_CREATED: 'Thêm một khách',
  CUSTOMER_CHANGED: 'Sửa thông tin một khách',
  CUSTOMER_ERASED: 'Xóa thông tin một khách',
  CUSTOMER_DEBT_CHARGE: 'Bán nợ cho một khách',
  CUSTOMER_DEBT_PAID: 'Thu nợ một khách',
  CUSTOMER_DEBT_RETURNED: 'Bớt nợ do khách trả hàng',
  CUSTOMER_DEBT_ADJUSTED: 'Chỉnh nợ một khách',
  BILL_MEMBER_CHANGED: 'Đổi khách của bill',
  GROUP_PRICE_OFTEN: 'Một khách mua giá nhóm quá dày',
  POINTS_ADJUSTED: 'Chỉnh điểm một khách',
  POINTS_EARNED_OFTEN: 'Một khách tích điểm quá dày',
  LOYALTY_PROGRAM_CHANGED: 'Đổi chương trình tích điểm',
  VOUCHER_CREATED: 'Tạo voucher',
  VOUCHER_STOPPED: 'Ngừng voucher',

  MEMBER_INVITED: 'Mời nhân viên',
  INVITATION_ACCEPTED: 'Nhận lời mời',
  INVITATION_REVOKED: 'Hủy lời mời',
  MEMBER_ACCESS_CHANGED: 'Đổi quyền',
  MEMBER_DISABLED: 'Ngừng quyền',
  MEMBER_RENAMED: 'Đổi tên nhân viên',
  MEMBER_PROFILE_CHANGED: 'Sửa liên hệ nhân viên',
  MEMBER_PHOTO_CHANGED: 'Đổi ảnh nhân viên',
  SHOP_ROLE_CREATED: 'Thêm vai trò riêng',
  SHOP_ROLE_CHANGED: 'Sửa vai trò riêng',
  WORKER_CREATED: 'Thêm người làm dịch vụ',
  WORKER_CHANGED: 'Sửa người làm dịch vụ',
  COURIER_CREATED: 'Thêm đơn vị giao hàng',
  COURIER_CHANGED: 'Sửa đơn vị giao hàng',

  SETTING_CHANGED: 'Đổi thiết lập',
  DAY_CLOSE_CHANGED: 'Đổi giờ chốt ngày',
  SERVICE_CHARGE_CHANGED: 'Đổi phí dịch vụ',
  DISCOUNT_POLICY_CHANGED: 'Đổi mức tự giảm giá',
  REASONS_CHANGED: 'Đổi danh sách lý do',
  PRINT_TEMPLATE_CHANGED: 'Sửa mẫu in',
  LOGO_CHANGED: 'Đổi logo',
  CONTACT_CHANGED: 'Sửa liên hệ của quán',
  TRADE_CHANGED: 'Đổi ngành',
  STORE_CREATED: 'Thêm cửa hàng',
  STORE_RENAMED: 'Đổi tên cửa hàng',
  STORE_ADDRESS_CHANGED: 'Đổi địa chỉ cửa hàng',
  STORE_PHONE_CHANGED: 'Đổi điện thoại cửa hàng',
  STORE_RECEIPT_NOTE_CHANGED: 'Đổi lời cuối phiếu',
  TABLE_CREATED: 'Thêm bàn',
  TABLE_CHANGED: 'Sửa bàn',
  TABLE_QR_CHANGED: 'Đổi mã QR của bàn',
  WEB_SHOP_CHANGED: 'Sửa trang đặt hàng',
  WEB_SHOP_CODE_CHANGED: 'Đổi đường dẫn trang đặt hàng',
  CONFIG_RESTORED: 'Trả thiết lập về bản trước',
  CONFIG_COPIED: 'Chép thiết lập sang cửa hàng khác',
  TRAINING_STARTED: 'Mở chỗ tập huấn',
  TRAINING_STOPPED: 'Đóng chỗ tập huấn',

  TENANT_REGISTERED: 'Mở quán trên Omnistock',
  TENANT_SUSPENDED: 'Omnistock tạm khóa quán',
  TENANT_REOPENED: 'Omnistock mở khóa quán',
  PLAN_RECORDED: 'Ghi gói cước',
  PLAN_VOIDED: 'Bỏ gói cước đã ghi',
  SUPPORT_OPENED: 'Cho đại lý vào xem',
  SUPPORT_VIEWED: 'Đại lý vào xem',
  SUPPORT_ENDED: 'Tắt quyền xem của đại lý',
  COMMISSION_RATE_CHANGED: 'Đổi mức hoa hồng đại lý',
  PARTNER_PAID: 'Trả hoa hồng đại lý',
  PARTNER_NOTE_ADDED: 'Thêm ghi chú về quán',
  SHOP_TEMPLATE_SAVED: 'Lưu mẫu quán',

  OTHER: 'Việc khác',
}
export const titleOf = (e: Pick<AuditEntry, 'action'>) => say(TITLES[e.action])

type Kind =
  | 'text'
  | 'money'
  | 'number'
  | 'percent'
  | 'permille'
  | 'times'
  | 'day'
  | 'moment'
  | 'months'
  | 'days'
  | 'minutes'
  | 'yes'

const FIELDS: Record<ChangeField, [label: string, kind: Kind]> = {
  VALUE: ['Giá trị', 'text'],
  PERIOD: ['Kỳ', 'day'],
  NAME: ['Tên', 'text'],
  ACTIVE: ['Đang dùng', 'yes'],
  PRICE: ['Giá', 'money'],
  PERCENT: ['Phần trăm', 'percent'],
  PERMILLE: ['Mức tích', 'permille'],
  TENTHS: ['Nhân điểm', 'times'],
  MIN_BILL: ['Bill bắt đầu tích', 'money'],
  MAX_POINTS: ['Mỗi bill nhiều nhất', 'number'],
  MIN_USE: ['Mỗi lần dùng ít nhất', 'number'],
  MAX_USE_PERCENT: ['Điểm trả được nhiều nhất', 'percent'],
  AMOUNT: ['Số tiền', 'money'],
  REASON: ['Lý do', 'text'],
  NOTE: ['Ghi chú', 'text'],
  ROLE: ['Vai trò', 'text'],
  ROLES: ['Vai trò', 'text'],
  DENIED: ['Việc bị tắt', 'text'],
  KIND: ['Loại', 'text'],
  UNIT: ['Đơn vị', 'text'],
  DESCRIPTION: ['Mô tả', 'text'],
  BARCODES: ['Mã vạch', 'text'],
  STATION: ['Nơi làm', 'text'],
  AREA: ['Khu', 'text'],
  SURCHARGE: ['Phụ thu', 'money'],
  HOURLY_RATE: ['Giá một giờ', 'money'],
  MINUTE_STEP: ['Tính theo mỗi', 'minutes'],
  MIN_SELECT: ['Chọn ít nhất', 'number'],
  MAX_SELECT: ['Chọn nhiều nhất', 'number'],
  FIXED_PRICE: ['Giá cố định', 'money'],
  STARTS_ON: ['Từ ngày', 'day'],
  ENDS_ON: ['Tới ngày', 'day'],
  WARRANTY_MONTHS: ['Bảo hành', 'months'],
  LOW_AT: ['Báo sắp hết khi còn', 'number'],
  TRACKS_EXPIRY: ['Theo dõi hạn dùng', 'yes'],
  OTHER_COST: ['Chi phí khác', 'money'],
  CREDIT_LIMIT: ['Hạn mức nợ', 'money'],
  CREDIT_DAYS: ['Hạn trả nợ', 'days'],
  TERM_DAYS: ['Hạn trả tiền', 'days'],
  TOTAL: ['Tổng tiền', 'money'],
  LIST_TOTAL: ['Theo giá kênh', 'money'],
  SKIPPED: ['Đơn bỏ qua', 'number'],
  ITEM: ['Hàng', 'text'],
  OPENING_CASH: ['Tiền đầu ca', 'money'],
  EXPECTED: ['Máy tính', 'money'],
  COUNTED: ['Đếm được', 'money'],
  DIFFERENCE: ['Lệch', 'money'],
  OWED: ['Kênh nợ', 'money'],
  RECEIVED: ['Đã nhận', 'money'],
  DISCOUNT: ['Tổng giảm của đơn', 'money'],
  BILL_PRINTED: ['Đã in tạm tính', 'yes'],
  QUANTITY: ['Số lượng', 'number'],
  NUMBER: ['Số', 'text'],
  SYMBOL: ['Ký hiệu', 'text'],
  YEAR: ['Năm', 'text'],
  MARK: ['Mốc', 'money'],
  SOLD_BEFORE: ['Đã bán trước khi dùng Omnistock', 'money'],
  POINTS: ['Điểm', 'number'],
  BILLS: ['Số bill', 'number'],
  GUESTS: ['Số khách', 'number'],
  TICKETS: ['Vé', 'text'],
  LAST_ORDER_MINUTES: ['Ngừng nhận món trước', 'minutes'],
  TICKET_ONLY: ['Chỉ bán kèm vé', 'yes'],
  STARTS_AT: ['Giờ hẹn', 'moment'],
  STARTED_AT: ['Bắt đầu', 'moment'],
  ENDED_AT: ['Kết thúc', 'moment'],
  MINUTES: ['Đã tính', 'minutes'],
  TABLE: ['Bàn', 'text'],
  EXPIRES_ON: ['Hạn dùng', 'day'],
  LOT: ['Số lô', 'text'],
  LAYOUT: ['Chữ trên phiếu', 'text'],
  HIDDEN: ['Phần bị ẩn', 'text'],
  PAPER: ['Khổ giấy', 'text'],
  ACCEPTING: ['Đang nhận đơn', 'yes'],
  DELIVERY: ['Giao tận nơi', 'yes'],
  BOOKING: ['Nhận đặt bàn', 'yes'],
  FEE_BY: ['Cách tính phí giao', 'text'],
  PLACE: ['Nơi tính quãng đường', 'text'],
  ZONES: ['Phí theo khu', 'text'],
  DISTANCE_FEES: ['Phí theo km', 'text'],
  ENABLED: ['Đang chạy', 'yes'],
  MONTHS: ['Xét trong', 'months'],
  MIN_SPENT: ['Mức chi để lên hạng', 'money'],
  MIN_SUBTOTAL: ['Đơn tối thiểu', 'money'],
  MAX_USES: ['Số lượt dùng', 'number'],
  COMMISSION_PERCENT: ['Hoa hồng', 'percent'],
  WEEKLY_OFF: ['Nghỉ hằng tuần', 'text'],
  DAYS_OFF: ['Ngày nghỉ', 'day'],
  MANAGER_PERCENT: ['Quản lý tự giảm tới', 'percent'],
  CASHIER_PERCENT: ['Thu ngân tự giảm tới', 'percent'],
  RULE: ['Cảnh báo', 'text'],
  OUTCOME: ['Kết luận', 'text'],
  SECTION: ['Đã xem', 'text'],
  PARTS: ['Phần', 'text'],
  UNTIL: ['Cho xem tới', 'moment'],
  LINE: ['Ngành cụ thể', 'text'],
  FIELDS: ['Phần đã sửa', 'text'],
  USER: ['Nhân viên', 'text'],
  CASHIER: ['Thu ngân', 'text'],
  REQUESTED_BY: ['Người xin', 'text'],
  CREATED_BY: ['Người lập', 'text'],
  SENT_BY: ['Người gửi', 'text'],
  STORES: ['Cửa hàng', 'text'],
  FROM_STORE: ['Từ cửa hàng', 'text'],
  TO_STORE: ['Tới cửa hàng', 'text'],
  LINES: ['Gồm', 'text'],
}

const WORDS_OF_FIELDS: Record<string, string> = {
  person: 'Người liên hệ',
  phone: 'Điện thoại',
  address: 'Địa chỉ',
  email: 'Email',
  note: 'Ghi chú',
  startedOn: 'Ngày vào làm',
  kind: 'Loại người mua',
  name: 'Tên',
  taxCode: 'Mã số thuế',
}
const DAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']

/** Mã của máy chủ thành lời. Cùng một mã có thể mang nghĩa khác ở trường khác. */
const wordsOf = (field: ChangeField): Record<string, string> => {
  switch (field) {
    case 'ROLE':
    case 'ROLES':
      return ROLE_NAMES
    case 'DENIED':
      return Object.fromEntries(
        Object.values(duties('BOTH'))
          .flat()
          .flatMap((d) => (d.right ? [[d.right, d.label]] : [])),
      )
    case 'REASON':
      return {
        ...ISSUE_REASONS,
        ...RETURN_REASONS,
        ...DISCOUNT_REASONS,
        ...CANCEL_REASONS,
        GUEST_CANCELLED: 'Khách hủy',
        SHOP_CANNOT: say('Quán không nhận được'),
        MISTAKE: 'Ghi nhầm',
      }
    case 'KIND':
      return {
        ...DOCUMENT_KIND,
        ...CASH_KIND,
        ...KIND_NAMES,
        ITEM: say('Món'),
        OPTION: 'Tùy chọn',
        POINTS: 'Dùng điểm',
        VOUCHER: 'Voucher',
        MANUAL: 'Giảm tay',
        SHOP: say('Quán'),
        PARTNER: 'Đại lý',
      }
    case 'HIDDEN':
      return PART_NAMES
    case 'PAPER':
      return PAPER_NAMES
    case 'FEE_BY':
      return { DISTANCE: 'Theo km', ZONE: 'Theo khu' }
    case 'RULE':
      return RULE_TITLES
    case 'OUTCOME':
      return OUTCOMES
    case 'SECTION':
      return { MENU: say('Thực đơn'), STORES: say('Cửa hàng') }
    case 'PARTS':
      return CONFIG_NAMES
    case 'LINE':
      return Object.fromEntries(LINE_OPTIONS.map((o) => [o.value, o.label]))
    case 'VALUE':
      return { FOOD: 'Ăn uống', RETAIL: 'Bán lẻ', BOTH: 'Cả hai' }
    case 'FIELDS':
      return WORDS_OF_FIELDS
    case 'WEEKLY_OFF':
      return Object.fromEntries(DAYS.flatMap((d, i) => [[`${i + 1}`, d]]))
    default:
      return {}
  }
}

/** Tiền trả ra khỏi sổ nợ ghi số âm; tên việc đã nói chiều nào nên chỉ cần độ lớn. */
const PAID_OFF: AuditEntryAction[] = [
  'CUSTOMER_DEBT_PAID',
  'CUSTOMER_DEBT_RETURNED',
  'SUPPLIER_PAID',
]
const LISTS: ChangeField[] = [
  'ROLES',
  'DENIED',
  'HIDDEN',
  'FIELDS',
  'PARTS',
  'WEEKLY_OFF',
  'DAYS_OFF',
]

function valueText(e: AuditEntry, field: ChangeField, raw: string, settings: SettingView[]) {
  if (field === 'VALUE' && e.action === 'SETTING_CHANGED') {
    if (raw === 'STANDARD') return 'Mức chung'
    const setting = settings.find((s) => s.name === e.subject)
    return setting ? sayValue(setting, Number(raw)) : raw
  }
  if (field === 'VALUE' && e.action === 'DAY_CLOSE_CHANGED') return formatHour(Number(raw))
  if (field === 'LINES' && /^\d+$/.test(raw)) return say(`${raw} món`)
  const parts = LISTS.includes(field) ? raw.split(', ') : [raw]
  return parts.map((p) => scalar(e, field, p)).join(', ')
}

const tenth = (number: number) => String(number / 10).replace('.', ',')

function scalar(e: AuditEntry, field: ChangeField, raw: string): string {
  const [, kind] = FIELDS[field]
  const number = Number(raw)
  if (kind === 'yes') return raw === 'true' ? 'Có' : 'Không'
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return formatDay(raw)
  if (kind === 'moment') return Number.isNaN(Date.parse(raw)) ? raw : formatDateTime(raw)
  if (kind !== 'text' && !Number.isNaN(number)) {
    if (kind === 'money') return formatVnd(PAID_OFF.includes(e.action) ? Math.abs(number) : number)
    if (kind === 'percent') return `${formatDigits(number)}%`
    if (kind === 'permille') return `${tenth(number)}%`
    if (kind === 'times') return `${tenth(number)} lần`
    if (kind === 'months') return `${formatDigits(number)} tháng`
    if (kind === 'days') return `${formatDigits(number)} ngày`
    if (kind === 'minutes') return `${formatDigits(number)} phút`
    return formatDigits(number)
  }
  return wordsOf(field)[raw] ?? raw
}

export type ChangeText = { label: string; from: string | null; to: string | null }

function changeText(e: AuditEntry, c: Change, settings: SettingView[]): ChangeText {
  const say_ = (raw: string | null | undefined) =>
    raw == null ? null : valueText(e, c.field, raw, settings)
  const label = say(FIELDS[c.field][0])
  if (c.field === 'PERIOD') return { label, from: null, to: `${say_(c.from)} – ${say_(c.to)}` }
  const of = c.of && (/^\d+$/.test(c.of) ? `từ ${formatDigits(Number(c.of))}` : c.of)
  return { label: of ? `${label}, ${of}` : label, from: say_(c.from), to: say_(c.to) }
}

export const changesOf = (e: AuditEntry, settings: SettingView[]): ChangeText[] =>
  e.changes.map((c) => changeText(e, c, settings))

/** Chỉ thêm vào thì chỉ có giá trị mới; bỏ đi thì nói là đã bỏ. */
export const oneLine = ({ from, to }: ChangeText) =>
  from === null ? (to ?? '') : `${from} → ${to ?? 'bỏ trống'}`

/** Hai điều đáng biết nhất, cho hàng trong danh sách. Đóng ca thì số lệch phải đứng đầu. */
export const briefOf = (e: AuditEntry, settings: SettingView[]) =>
  changesOf(
    {
      ...e,
      changes: e.changes.toSorted(
        (a, b) => Number(b.field === 'DIFFERENCE') - Number(a.field === 'DIFFERENCE'),
      ),
    },
    settings,
  )
    .slice(0, 2)
    .map((c) => `${c.label}: ${oneLine(c)}`)
    .join('; ')

/** Món, bàn, người mà việc này làm tới. */
export const subjectOf = (e: AuditEntry) => {
  if (e.action !== 'SETTING_CHANGED' || !e.subject) return e.subject ?? null
  return labelOf(e.subject as SettingView['name'])
}
