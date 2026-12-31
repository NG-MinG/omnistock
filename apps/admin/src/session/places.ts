import type { OfferView } from '@/features/offers/offers-page'
import type { ProgramPart } from '@/features/offers/program-editor'
import type { Page } from './pages'
import type { Right } from './rights'

export type Place = {
  key: string
  label: string
  /** Từ hay gọi, để gõ "ship" cũng ra Phí giao. */
  words?: string
  to: Page['to']
  search: {
    view?: OfferView | 'templates' | 'arrange' | 'rights' | 'options' | 'buffets'
    part?: ProgramPart
    setup?: true
  }
  /** Có một trong các việc này mới thấy. Không ghi thì chỉ chủ quán. */
  needs?: Right[]
  /** Chỉ nơi có bàn, có bếp. */
  food?: true
}

const OFFERS = '/shops/$tenantId/offers'
const WEB = '/shops/$tenantId/web-orders'
const PRINTS = '/shops/$tenantId/prints'
const TABLES = '/shops/$tenantId/tables'
export const STAFF = '/shops/$tenantId/staff'
export const STORES = '/shops/$tenantId/stores'
export const MENU = '/shops/$tenantId/menu'

const formula = (part: ProgramPart, label: string, words: string): Place => ({
  key: part,
  label,
  words: `tích điểm ${words}`,
  to: OFFERS,
  search: { view: 'points', part },
  needs: ['CUSTOMERS'],
})
const webShop = (key: string, label: string, words: string, food?: true): Place => ({
  key,
  label,
  words: `trang đặt hàng ${words}`,
  to: WEB,
  search: { setup: true },
  needs: ['WEB_SHOP'],
  ...(food && { food }),
})
const print = (key: string, label: string, words: string): Place => ({
  key,
  label,
  words: `bill hóa đơn máy in ${words}`,
  to: PRINTS,
  search: { view: 'templates' },
  needs: ['PRINT_SETUP'],
})
const table = (key: string, label: string, words: string): Place => ({
  key,
  label,
  words,
  to: TABLES,
  search: { view: 'arrange' },
  needs: ['TABLE_SETUP'],
  food: true,
})
const store = (key: string, label: string, words: string): Place => ({
  key,
  label,
  words,
  to: STORES,
  search: {},
})

/** Thứ chỉnh được mà không nằm ở Thiết lập (docs/specs/TEN-15). Mỗi thứ vẫn chỉ sửa ở một nơi. */
export const PLACES: Place[] = [
  formula('tiers', 'Hạng khách', 'thành viên thân thiết vàng bạc'),
  formula('rates', 'Mức tích điểm theo món', 'mức riêng'),
  formula('boosts', 'Đợt nhân điểm', 'nhân đôi khuyến mãi'),
  formula('limits', 'Giới hạn điểm', 'dùng điểm tối đa'),
  {
    key: 'voucher',
    label: 'Voucher',
    words: 'mã giảm giá khuyến mãi coupon',
    to: OFFERS,
    search: {},
    needs: ['CUSTOMERS'],
  },
  {
    key: 'prices',
    label: 'Giá theo lịch',
    words: 'giờ vàng khuyến mãi theo giờ',
    to: OFFERS,
    search: { view: 'prices' },
    needs: ['MENU'],
  },
  {
    key: 'groups',
    label: 'Giá theo nhóm',
    words: 'giá sỉ khách quen bảng giá',
    to: OFFERS,
    search: { view: 'groups' },
    needs: ['MENU'],
  },
  webShop('hours', 'Giờ nhận đơn web', 'giờ mở cửa đóng cửa'),
  webShop('zones', 'Khu vực giao', 'giao hàng ship'),
  webShop('fees', 'Phí giao', 'phí ship giao hàng theo km'),
  webShop('free-ship', 'Miễn phí giao', 'freeship miễn phí ship'),
  webShop('booking', 'Khách tự đặt bàn', 'đặt chỗ online', true),
  print('templates', 'Mẫu in', 'phiếu tạm tính'),
  print('paper', 'Khổ giấy', 'k80 k58 a4 a5'),
  print('layout', 'Bố cục phiếu', 'dòng chữ biến'),
  table('tables', 'Bàn và khu', 'sơ đồ phòng tầng'),
  table('surcharge', 'Phụ thu theo bàn', 'phòng riêng máy lạnh'),
  table('hourly', 'Giá giờ', 'karaoke bida tính giờ'),
  {
    key: 'roles',
    label: 'Vai trò riêng',
    words: 'phân quyền chức vụ',
    to: STAFF,
    search: { view: 'rights' },
    needs: ['STAFF'],
  },
  {
    key: 'rights',
    label: 'Quyền từng việc',
    words: 'phân quyền nhân viên được làm gì',
    to: STAFF,
    search: { view: 'rights' },
    needs: ['STAFF'],
  },
  store('logo', 'Logo', 'ảnh thương hiệu'),
  store('address', 'Địa chỉ, điện thoại cửa hàng', 'số điện thoại chi nhánh'),
  store('receipt-note', 'Dòng cuối phiếu', 'bill wifi lời cảm ơn'),
  store('trade', 'Ngành hàng', 'loại hình lĩnh vực'),
  store('contact', 'Người liên hệ', 'chủ số điện thoại'),
  store('training', 'Tập huấn', 'chạy thử học dùng thử'),
  store('support', 'Cho đại lý xem', 'hỗ trợ'),
  {
    key: 'options',
    label: 'Tùy chọn món',
    words: 'topping size thêm',
    to: MENU,
    search: { view: 'options' },
    needs: ['MENU'],
  },
  {
    key: 'buffet',
    label: 'Loại vé buffet',
    words: 'giá vé người lớn trẻ em giờ ăn',
    to: MENU,
    search: { view: 'buffets' },
    needs: ['MENU'],
    food: true,
  },
  {
    key: 'station',
    label: 'Khu chế biến',
    words: 'bếp bar quầy nước',
    to: MENU,
    search: {},
    needs: ['MENU'],
    food: true,
  },
  {
    key: 'channel-prices',
    label: 'Giá theo kênh',
    words: 'shopee grab web giá sàn',
    to: MENU,
    search: {},
    needs: ['MENU'],
  },
]
