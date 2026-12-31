import type { SettingViewName as Name } from '@/api/generated/api'
import { say } from '@/lib/wording'

type Text = {
  label: string
  /** Chỉ khi nhãn chưa nói hết hậu quả. */
  hint?: string
  /** Đơn vị của mức chỉ là số đếm. */
  unit?: string
  /** Công tắc đang tắt thì mức này không có tác dụng, nên ẩn. */
  under?: Name
}

/** Lời cho từng mức. Thêm mức ở máy chủ mà quên ở đây thì không biên dịch được. */
export const SETTING_TEXT: Record<Name, Text> = {
  SHOW_TABLES: { label: 'Bàn' },
  SHOW_KITCHEN: { label: 'Bếp' },
  SHOW_COUNTER: { label: 'Quầy' },
  SHOW_BOOKINGS: { label: 'Đặt bàn' },
  SHOW_BUFFET: { label: 'Vé buffet' },
  SHOW_APPOINTMENTS: { label: 'Lịch hẹn' },
  SHOW_QUOTES: { label: 'Báo giá' },
  SHOW_WEB_ORDERS: { label: 'Đơn web' },
  SHOW_CHANNELS: { label: 'Kênh bán' },
  SHOW_STOCK: { label: 'Kho' },
  SHOW_PURCHASING: { label: 'Nhập hàng' },
  SHOW_CUSTOMERS: { label: 'Khách hàng' },
  SHOW_OFFERS: { label: 'Ưu đãi' },
  SHOW_INVOICES: { label: 'Hóa đơn' },

  INVOICE_BY_GUEST: {
    label: 'Khách tự điền thông tin hóa đơn',
    hint: 'Tạm tính và phiếu thanh toán có thêm mã QR.',
  },
  INVOICE_GUEST_HOURS: { label: 'Điền được sau khi trả tiền', under: 'INVOICE_BY_GUEST' },

  SERVE_FIRST: {
    label: 'Phải ghi "Đã mang ra" mới đóng bàn',
    hint: 'Tắt thì lúc đóng bàn máy tự ghi cho mọi món.',
  },
  COOK_START: {
    label: 'Bếp bấm lúc bắt đầu nấu',
    hint: 'Tắt thì bếp chỉ bấm một lần khi nấu xong.',
  },
  CLOSE_WHEN_PAID: {
    label: 'Thu đủ thì tự đóng bàn',
    hint: 'Còn món bếp chưa xong thì bàn vẫn mở. Quán thu tiền trước nên tắt.',
  },
  KITCHEN_UNDO: { label: 'Bếp được hoàn tác trong', hint: '0 là không cho hoàn tác.' },
  BUFFET_SOON: { label: 'Báo sắp hết giờ buffet trước' },
  CLOCK_FREE: { label: 'Bấm nhầm giờ thì sửa trong', hint: 'Quá mức này phải ghi lý do.' },

  BOOKING_SHOWN: { label: 'Hiện giờ hẹn trên sơ đồ bàn trước' },
  BOOKING_AHEAD: { label: 'Nhân viên nhận đặt trước tối đa' },
  GUEST_BOOKING_NOTICE: { label: 'Khách tự đặt phải sớm hơn' },
  GUEST_BOOKING_AHEAD: { label: 'Khách tự đặt trước tối đa' },
  GUEST_BOOKING_LENGTH: { label: 'Giữ bàn cho khách tự đặt' },
  GUEST_BOOKING_OPEN: { label: 'Mỗi số điện thoại giữ tối đa', unit: 'lượt' },
  GUEST_BOOKING_WAITING: { label: 'Tối đa lượt đặt đang chờ trả lời', unit: 'lượt' },

  QR_ORDER: {
    label: 'Khách gọi món bằng điện thoại',
    hint: 'Tắt thì khách chỉ xem thực đơn và bill.',
  },
  QR_DIRECT: {
    label: 'Bàn đã có khách thì vào thẳng bếp',
    hint: 'Tắt thì lượt nào cũng chờ nhân viên nhận.',
    under: 'QR_ORDER',
  },
  QR_ITEM_QUANTITY: { label: 'Mỗi món tối đa', unit: 'phần', under: 'QR_ORDER' },
  QR_ROUND_TOTAL: {
    label: 'Mỗi lượt tối đa',
    hint: 'Lượt lớn hơn thì chờ nhân viên nhận.',
    under: 'QR_ORDER',
  },
  QR_ROUNDS: { label: 'Mỗi máy gọi tối đa trong 10 phút', unit: 'lượt', under: 'QR_ORDER' },
  QR_TABLE_WAITING: { label: 'Mỗi bàn chờ nhận tối đa', unit: 'lượt', under: 'QR_ORDER' },
  QR_ROUND_WAITS: { label: 'Lượt gọi hết hạn sau', under: 'QR_ORDER' },
  QR_BILL_KEPT: { label: 'Khách xem lại bill trong' },

  WEB_ORDER_WAITS: { label: 'Đơn chờ nhận hết hạn sau', hint: 'Áp cho đơn gửi từ lúc lưu.' },
  WEB_SCHEDULED_WAITS: { label: 'Đơn hẹn ngày hết hạn sau' },
  WEB_ORDER_AHEAD: { label: 'Khách hẹn trước tối đa' },
  WEB_GUEST_WAITING: { label: 'Mỗi khách chờ nhận tối đa', unit: 'đơn' },
  WEB_STORE_WAITING: { label: 'Cửa hàng chờ nhận tối đa', unit: 'đơn' },
  WEB_MAP_CALLS: {
    label: 'Hỏi bản đồ mỗi ngày tối đa',
    unit: 'lượt',
    hint: 'Mỗi khách tính phí theo km tốn khoảng 8 lượt. Hết lượt thì khách chọn khu vực.',
  },

  LATE_CANCEL: {
    label: 'Cho hủy trước, duyệt sau',
    hint: 'Dùng khi khách đang chờ bill mà quản lý chưa kịp duyệt. Không áp cho đơn đã in tạm tính.',
  },
  LATE_CANCEL_WAIT: { label: 'Chờ quản lý ít nhất', under: 'LATE_CANCEL' },
  LATE_CANCEL_AMOUNT: { label: 'Mỗi món không quá', under: 'LATE_CANCEL' },
  LATE_CANCEL_COUNT: { label: 'Mỗi người, mỗi ngày tối đa', unit: 'lần', under: 'LATE_CANCEL' },

  PETTY_CASH: {
    label: 'Khoản chi khỏi chờ duyệt tới',
    hint: '0 là khoản nào cũng chờ. Trả nhà cung cấp, nộp két luôn chờ duyệt.',
  },
  PETTY_CASH_SHIFT: { label: 'Tổng khỏi chờ duyệt mỗi ca', under: 'PETTY_CASH' },
  KITCHEN_CANCELS: {
    label: 'Bếp được duyệt hủy món chưa nấu',
    hint: 'Tắt thì chủ hoặc quản lý duyệt.',
  },
  MANAGER_PRICES: {
    label: 'Quản lý được đổi giá bán',
    hint: 'Tắt thì chủ đặt giá, kể cả món mới.',
  },
  RETURN_BY_CASHIER: {
    label: 'Thu ngân được lập phiếu trả trong',
    hint: 'Đơn cũ hơn thì chủ hoặc quản lý lập.',
  },

  CREDIT_TERM: { label: 'Nợ quá hạn sau' },
  TIER_WINDOW: { label: 'Xét hạng theo tiền mua trong' },
  POINTS_SOON: { label: 'Báo điểm sắp hết hạn trước' },
  GUEST_DETAILS_KEPT: {
    label: 'Giữ tên, địa chỉ khách đặt trong',
    hint: 'Hết hạn thì máy tự xóa. Chỉ rút ngắn được.',
  },

  SOLD_OUT_BY_STOCK: {
    label: 'Hết trong kho thì khách không gọi được',
    hint: 'Cần định lượng và số tồn đúng. Nhân viên vẫn bán được.',
  },
  EXPIRY_SOON: { label: 'Báo hàng sắp hết hạn trước' },
  SUPPLIER_DUE_SOON: { label: 'Nhắc trả nhà cung cấp trước' },
  CHANNEL_LATE: { label: 'Nhắc khi sàn chưa trả quá' },
  COURIER_LATE: { label: 'Nhắc khi đơn vị giao hàng chưa trả quá' },
  LOSS_SLIPS: { label: 'Nêu tên khi có từ', unit: 'phiếu' },
  LOSS_AMOUNT: { label: 'và mất từ' },
  LOSS_TIMES: { label: 'và gấp mức thường gặp từ' },

  ALERT_CANCEL_AFTER_BILL: { label: 'Hủy món sau khi in tạm tính' },
  ALERT_CANCEL_AFTER_BILL_AMOUNT: { label: 'Từ', under: 'ALERT_CANCEL_AFTER_BILL' },
  ALERT_DISCOUNT_AFTER_BILL: { label: 'Giảm giá sau khi in tạm tính' },
  ALERT_DISCOUNT_AFTER_BILL_AMOUNT: { label: 'Từ', under: 'ALERT_DISCOUNT_AFTER_BILL' },
  ALERT_REFUND_WITHOUT_GOODS: { label: 'Hoàn tiền không có hàng về' },
  ALERT_REFUND_WITHOUT_GOODS_AMOUNT: { label: 'Từ', under: 'ALERT_REFUND_WITHOUT_GOODS' },
  ALERT_DEPOSIT_ELSEWHERE: { label: 'Trừ cọc vào bill khác' },
  ALERT_DEPOSIT_ELSEWHERE_AMOUNT: { label: 'Từ', under: 'ALERT_DEPOSIT_ELSEWHERE' },
  ALERT_CASH_DIFFERENCE: { label: 'Lệch tiền nhiều ca' },
  ALERT_CASH_DIFFERENCE_AMOUNT: { label: 'Mỗi ca lệch từ', under: 'ALERT_CASH_DIFFERENCE' },
  ALERT_CASH_DIFFERENCE_SHIFTS: {
    label: 'Số ca lệch',
    unit: 'ca',
    under: 'ALERT_CASH_DIFFERENCE',
  },
  ALERT_CASH_DIFFERENCE_OF: {
    label: 'Trong số ca gần nhất',
    unit: 'ca',
    under: 'ALERT_CASH_DIFFERENCE',
  },
  ALERT_TICKETS_SHORT: { label: 'Đóng bàn thiếu vé buffet' },
  ALERT_TICKETS_SHORT_AMOUNT: { label: 'Từ', under: 'ALERT_TICKETS_SHORT' },
  ALERT_CANCEL_RATE: { label: 'Hủy món nhiều hơn người khác' },
  ALERT_CANCEL_RATE_DAYS: { label: 'Xét trong', under: 'ALERT_CANCEL_RATE' },
  ALERT_CANCEL_RATE_ORDERS: {
    label: 'Người đã phục vụ từ',
    unit: 'đơn',
    under: 'ALERT_CANCEL_RATE',
  },
  ALERT_CANCEL_RATE_CANCELLED: {
    label: 'Có hủy món ở từ',
    unit: 'đơn',
    under: 'ALERT_CANCEL_RATE',
  },
  ALERT_CANCEL_RATE_TIMES: { label: 'Gấp mức thường gặp từ', under: 'ALERT_CANCEL_RATE' },
  ALERT_STOCK_LOSS: { label: 'Hao hụt kho nhiều' },
  ALERT_STOCK_LOSS_DAYS: { label: 'Xét trong', under: 'ALERT_STOCK_LOSS' },
  ALERT_STOCK_LOSS_PORTIONS: {
    label: 'Hàng đã bán từ',
    unit: 'phần',
    under: 'ALERT_STOCK_LOSS',
  },
  ALERT_STOCK_LOSS_PERCENT: { label: 'Mất từ', under: 'ALERT_STOCK_LOSS' },
  ALERT_CLOCK_STOPPED: { label: 'Dừng giờ lâu trước khi đóng bàn' },
  ALERT_CLOCK_STOPPED_AFTER: { label: 'Bàn đóng sau khi dừng từ', under: 'ALERT_CLOCK_STOPPED' },
  ALERT_CLOCK_STOPPED_DAYS: { label: 'Xét trong', under: 'ALERT_CLOCK_STOPPED' },
  ALERT_CLOCK_STOPPED_COUNT: {
    label: 'Số lượt như vậy từ',
    unit: 'lượt',
    under: 'ALERT_CLOCK_STOPPED',
  },
  ALERT_CLOCK_STOPPED_PERCENT: { label: 'Chiếm từ', under: 'ALERT_CLOCK_STOPPED' },
  ALERT_POINTS_OFTEN: { label: 'Một khách tích điểm quá dày' },
  ALERT_POINTS_OFTEN_BILLS: {
    label: 'Số bill trong một ngày từ',
    unit: 'bill',
    under: 'ALERT_POINTS_OFTEN',
  },
  ALERT_GROUP_PRICE_OFTEN: { label: 'Một khách mua giá nhóm quá dày' },
  ALERT_GROUP_PRICE_BILLS: {
    label: 'Số bill trong một ngày từ',
    unit: 'bill',
    under: 'ALERT_GROUP_PRICE_OFTEN',
  },
  ALERT_CHANNEL_PRICE_LOW: { label: 'Đơn sàn bán dưới giá kênh' },
  ALERT_CHANNEL_PRICE_LOW_PERCENT: { label: 'Thấp hơn từ', under: 'ALERT_CHANNEL_PRICE_LOW' },
  ALERT_QUIET: {
    label: 'Không báo lại cùng một việc trong',
    hint: 'Khách báo bill sai và nhân viên báo tin thì luôn báo.',
  },
}

export const labelOf = (name: Name) => say(SETTING_TEXT[name].label)
