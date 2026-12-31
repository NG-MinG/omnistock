import type { SettingViewName as Name } from '@/api/generated/api'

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
  SHOW_COUNTER: { label: 'Quầy' },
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

  CLOSE_WHEN_PAID: {
    label: 'Thu đủ thì tự giao và đóng đơn',
    hint: 'Đơn giao tận nơi và hàng phải ghi serial vẫn chờ người bấm giao.',
  },

  WEB_ORDER_WAITS: { label: 'Đơn chờ nhận hết hạn sau', hint: 'Áp cho đơn gửi từ lúc lưu.' },
  WEB_SCHEDULED_WAITS: { label: 'Đơn hẹn ngày hết hạn sau' },
  WEB_ORDER_AHEAD: { label: 'Khách hẹn trước tối đa' },
  WEB_GUEST_WAITING: { label: 'Mỗi khách chờ nhận tối đa', unit: 'đơn' },
  WEB_STORE_WAITING: { label: 'Chi nhánh chờ nhận tối đa', unit: 'đơn' },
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
  LATE_CANCEL_AMOUNT: { label: 'Mỗi mặt hàng không quá', under: 'LATE_CANCEL' },
  LATE_CANCEL_COUNT: { label: 'Mỗi người, mỗi ngày tối đa', unit: 'lần', under: 'LATE_CANCEL' },

  PETTY_CASH: {
    label: 'Khoản chi khỏi chờ duyệt tới',
    hint: '0 là khoản nào cũng chờ. Trả nhà cung cấp, nộp két luôn chờ duyệt.',
  },
  PETTY_CASH_SHIFT: { label: 'Tổng khỏi chờ duyệt mỗi ca', under: 'PETTY_CASH' },
  MANAGER_PRICES: {
    label: 'Quản lý được đổi giá bán',
    hint: 'Tắt thì chủ đặt giá, kể cả hàng mới.',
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
    label: 'Hết trong kho thì khách không đặt được',
    hint: 'Cần số tồn đúng. Nhân viên vẫn bán được.',
  },
  EXPIRY_SOON: { label: 'Báo hàng sắp hết hạn trước' },
  SUPPLIER_DUE_SOON: { label: 'Nhắc trả nhà cung cấp trước' },
  CHANNEL_LATE: { label: 'Nhắc khi sàn chưa trả quá' },
  COURIER_LATE: { label: 'Nhắc khi đơn vị giao hàng chưa trả quá' },
  LOSS_SLIPS: { label: 'Nêu tên khi có từ', unit: 'phiếu' },
  LOSS_AMOUNT: { label: 'và mất từ' },
  LOSS_TIMES: { label: 'và gấp mức thường gặp từ' },

  ALERT_CANCEL_AFTER_BILL: { label: 'Hủy hàng sau khi in tạm tính' },
  ALERT_CANCEL_AFTER_BILL_AMOUNT: { label: 'Từ', under: 'ALERT_CANCEL_AFTER_BILL' },
  ALERT_DISCOUNT_AFTER_BILL: { label: 'Giảm giá sau khi in tạm tính' },
  ALERT_DISCOUNT_AFTER_BILL_AMOUNT: { label: 'Từ', under: 'ALERT_DISCOUNT_AFTER_BILL' },
  ALERT_REFUND_WITHOUT_GOODS: { label: 'Hoàn tiền không có hàng về' },
  ALERT_REFUND_WITHOUT_GOODS_AMOUNT: { label: 'Từ', under: 'ALERT_REFUND_WITHOUT_GOODS' },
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
  ALERT_CANCEL_RATE: { label: 'Hủy hàng nhiều hơn người khác' },
  ALERT_CANCEL_RATE_DAYS: { label: 'Xét trong', under: 'ALERT_CANCEL_RATE' },
  ALERT_CANCEL_RATE_ORDERS: {
    label: 'Người đã bán từ',
    unit: 'đơn',
    under: 'ALERT_CANCEL_RATE',
  },
  ALERT_CANCEL_RATE_CANCELLED: {
    label: 'Có hủy hàng ở từ',
    unit: 'đơn',
    under: 'ALERT_CANCEL_RATE',
  },
  ALERT_CANCEL_RATE_TIMES: { label: 'Gấp mức thường gặp từ', under: 'ALERT_CANCEL_RATE' },
  ALERT_STOCK_LOSS: { label: 'Hao hụt kho nhiều' },
  ALERT_STOCK_LOSS_DAYS: { label: 'Xét trong', under: 'ALERT_STOCK_LOSS' },
  ALERT_STOCK_LOSS_PORTIONS: {
    label: 'Hàng đã bán từ',
    unit: 'cái',
    under: 'ALERT_STOCK_LOSS',
  },
  ALERT_STOCK_LOSS_PERCENT: { label: 'Mất từ', under: 'ALERT_STOCK_LOSS' },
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

export const labelOf = (name: Name) => SETTING_TEXT[name].label
