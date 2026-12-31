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
    view?: OfferView | 'templates' | 'rights' | 'options'
    part?: ProgramPart
    setup?: true
  }
  /** Có một trong các việc này mới thấy. Không ghi thì chỉ chủ cửa hàng. */
  needs?: Right[]
}

const OFFERS = '/shops/$tenantId/offers'
const WEB = '/shops/$tenantId/web-orders'
const PRINTS = '/shops/$tenantId/prints'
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
const webShop = (key: string, label: string, words: string): Place => ({
  key,
  label,
  words: `trang đặt hàng ${words}`,
  to: WEB,
  search: { setup: true },
  needs: ['WEB_SHOP'],
})
const print = (key: string, label: string, words: string): Place => ({
  key,
  label,
  words: `bill hóa đơn máy in ${words}`,
  to: PRINTS,
  search: { view: 'templates' },
  needs: ['PRINT_SETUP'],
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
  formula('rates', 'Mức tích điểm theo hàng', 'mức riêng'),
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
  print('templates', 'Mẫu in', 'phiếu tạm tính'),
  print('paper', 'Khổ giấy', 'k80 k58 a4 a5'),
  print('layout', 'Bố cục phiếu', 'dòng chữ biến'),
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
  store('address', 'Địa chỉ, điện thoại chi nhánh', 'số điện thoại chi nhánh'),
  store('receipt-note', 'Dòng cuối phiếu', 'bill wifi lời cảm ơn'),
  store('trade', 'Ngành hàng', 'loại hình lĩnh vực'),
  store('contact', 'Người liên hệ', 'chủ số điện thoại'),
  store('training', 'Tập huấn', 'chạy thử học dùng thử'),
  store('support', 'Cho đại lý xem', 'hỗ trợ'),
  {
    key: 'options',
    label: 'Tùy chọn hàng',
    words: 'size màu thêm',
    to: MENU,
    search: { view: 'options' },
    needs: ['MENU'],
  },
  {
    key: 'channel-prices',
    label: 'Giá theo kênh',
    words: 'shopee tiktok lazada web giá sàn',
    to: MENU,
    search: {},
    needs: ['MENU'],
  },
]
