import type {
  ConfigLine,
  ConfigVersionView,
  ConfigVersionViewPart,
  PartDifferenceProblem,
  SettingView,
} from '@/api/generated/api'
import { KIND_NAMES, PAPER_NAMES, PART_NAMES } from '@/features/printing/labels'
import { formatHour, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { levelLabel } from './parts'
import { sayValue } from './setting-row'
import { SETTING_TEXT } from './setting-text'

export type ConfigKey = ConfigVersionViewPart

/** Tên từng phần cấu hình. Máy chủ thêm phần mà quên ở đây thì không biên dịch được. */
export const CONFIG_NAMES: Record<ConfigKey, string> = {
  LEVELS: 'Mức nghiệp vụ',
  DAY_CLOSE: 'Giờ chốt ngày',
  REASONS: 'Lý do riêng',
  SERVICE_CHARGE: 'Phí dịch vụ',
  DISCOUNT_LIMITS: 'Mức tự giảm giá',
  CASH_ROUNDING: 'Làm tròn tiền mặt',
  PRINT_BILL: `Mẫu in ${KIND_NAMES.BILL}`,
  PRINT_RECEIPT: `Mẫu in ${KIND_NAMES.RECEIPT}`,
  PRINT_KITCHEN: `Mẫu in ${KIND_NAMES.KITCHEN}`,
  PRINT_DELIVERY: `Mẫu in ${KIND_NAMES.DELIVERY}`,
  PRINT_RETURN: `Mẫu in ${KIND_NAMES.RETURN}`,
  PRINT_CASH_MOVE: `Mẫu in ${KIND_NAMES.CASH_MOVE}`,
  PRINT_SHIFT: `Mẫu in ${KIND_NAMES.SHIFT}`,
  PRINT_STOCK: `Mẫu in ${KIND_NAMES.STOCK}`,
  PRINT_QUOTE: `Mẫu in ${KIND_NAMES.QUOTE}`,
  WEB_SHOP: 'Trang đặt hàng',
  TABLES: 'Bàn',
}
export const PRINTS = (Object.keys(CONFIG_NAMES) as ConfigKey[]).filter((k) =>
  k.startsWith('PRINT_'),
)

export const CAUSE_NAMES: Record<ConfigVersionView['cause'], string> = {
  EDIT: 'Tự sửa',
  COPY: 'Chép',
  RESTORE: 'Trả về',
}

export const PROBLEMS: Record<NonNullable<PartDifferenceProblem>, string> = {
  TABLES_EXIST: 'Nơi nhận đã có bàn, nên không chép bàn được.',
  get STORE_PLACE_MISSING() {
    return say('Phí tính theo km mà cửa hàng này chưa đặt vị trí.')
  },
  WEB_SHOP_NO_WAY: 'Đang nhận đơn mà không còn cách nhận hàng nào. Tắt nhận đơn trước.',
  MAPS_NOT_READY: 'Phí theo km cần bản đồ, mà máy chủ đang không nối được.',
}

export type LineText = { label: string; from: string; to: string; long?: boolean }

type Say = { label: string; value: (raw: string) => string; none?: string }

const clock = (raw: string) => {
  const minute = Number(raw)
  return `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}
const same = (raw: string) => raw
const percent = (raw: string) => `${raw}%`
const money = (raw: string) => formatVnd(Number(raw))
const yes = (raw: string) => (raw === 'true' ? 'Bật' : 'Tắt')
const words = (names: Record<string, string>) => (raw: string) => names[raw] ?? raw

const FIELDS: Record<string, Say> = {
  HOUR: { label: 'Giờ chốt ngày', value: (raw) => formatHour(Number(raw)) },
  CANCEL: { label: 'Hủy món', value: same, none: 'Chưa có' },
  DISCOUNT: { label: 'Giảm giá', value: same, none: 'Chưa có' },
  RETURN: { label: 'Trả hàng', value: same, none: 'Chưa có' },
  STOCK_ISSUE: { label: 'Xuất kho', value: same, none: 'Chưa có' },
  SPENDING: { label: 'Chi tiền từ két', value: same, none: 'Chưa có' },
  PERCENT: { label: 'Phí dịch vụ', value: percent },
  CASHIER_PERCENT: { label: 'Thu ngân tự giảm tới', value: percent },
  MANAGER_PERCENT: { label: 'Quản lý tự giảm tới', value: percent },
  UNIT: {
    label: 'Làm tròn dưới',
    value: (raw) => (raw === '0' ? 'Không làm tròn' : money(raw)),
  },
  PAPER: { label: 'Khổ giấy', value: words(PAPER_NAMES) },
  PART: { label: '', value: () => 'Hiện', none: 'Tắt' },
  TEXT: { label: 'Chữ tự gõ', value: same, none: 'Không có' },
  ARRANGEMENT: { label: 'Thứ tự và kiểu chữ', value: () => 'Khác', none: 'Đang dùng' },
  ACCEPTING: { label: 'Nhận đơn', value: yes },
  OPENS_AT: { label: 'Mở nhận đơn lúc', value: clock },
  CLOSES_AT: { label: 'Ngừng nhận đơn lúc', value: clock },
  PICKUP: { label: 'Đến lấy', value: yes },
  DELIVERY: { label: 'Giao tận nơi', value: yes },
  LEAD_MINUTES: { label: 'Chuẩn bị trong', value: (raw) => `${raw} phút` },
  MIN_TOTAL: { label: 'Đơn tối thiểu', value: money },
  FREE_SHIP_FROM: { label: 'Miễn phí giao từ', value: money, none: 'Không miễn' },
  FREE_SHIP_WITHIN: { label: 'Miễn phí trong', value: (raw) => `${raw} km`, none: 'Mọi nơi' },
  CHECK_STOCK: { label: 'Chỉ bán hàng còn tồn', value: yes },
  BOOKING: { label: 'Khách tự đặt bàn', value: yes },
  FEE_BY: { label: 'Tính phí giao', value: words({ ZONE: 'Theo khu', DISTANCE: 'Theo km' }) },
  PLACE: { label: 'Vị trí cửa hàng', value: same, none: 'Chưa đặt' },
  ZONE: { label: 'Phí giao', value: money, none: 'Không có' },
  DISTANCE: { label: 'Phí giao tới', value: money, none: 'Không có' },
  TABLES: { label: 'Bàn', value: (raw) => `${raw} bàn`, none: '0 bàn' },
}

const isSetting = (name: string): name is SettingView['name'] => Object.hasOwn(SETTING_TEXT, name)

/** Một chỗ khác nhau, viết thành lời: tên, cũ, mới. */
export function lineText(
  part: ConfigKey,
  line: ConfigLine,
  settings: SettingView[],
  /** Thuộc một cửa hàng; không thì là mức chung của cả quán. */
  ofStore: boolean,
): LineText {
  if (part === 'LEVELS') {
    const setting = settings.find((s) => s.name === line.field)
    const value = (raw: string | null | undefined) =>
      raw == null
        ? ofStore
          ? 'Theo mức chung'
          : 'Mặc định'
        : setting
          ? sayValue(setting, Number(raw))
          : raw
    return { label: levelName(line.field), from: value(line.from), to: value(line.to) }
  }
  const field = FIELDS[line.field] ?? { label: line.field, value: same }
  const value = (raw: string | null | undefined) =>
    raw == null ? (field.none ?? 'Chưa đặt') : field.value(raw)
  return {
    label: label(line, field),
    from: value(line.from),
    to: value(line.to),
    ...(line.field === 'TEXT' && { long: true }),
  }
}

/** Tên khu, tên bàn do quán đặt nên không đưa vào `say`. */
function label({ field, of }: ConfigLine, say_: Say) {
  if (field === 'PART') return of ? (PART_NAMES[of as keyof typeof PART_NAMES] ?? of) : ''
  if (field === 'DISTANCE') return `${say_.label} ${of} km`
  return of ? `${say(say_.label)}, ${of}` : say(say_.label)
}

/** Mức phần mềm không còn dùng thì không có tên. */
export const levelName = (name: string) => (isSetting(name) ? levelLabel(name) : 'Mức đã bỏ')

/** Dãy số dài trong mẫu in thường là số tài khoản: chép nhầm thì khách chuyển tiền nhầm nơi. */
export const hasLongNumber = (part: ConfigKey, lines: ConfigLine[]) =>
  part.startsWith('PRINT_') &&
  lines.some((l) => l.field === 'TEXT' && /\d(?:[ .-]?\d){7,}/.test(l.to ?? ''))
