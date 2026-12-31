import type { RiskAlertView, RiskAlertViewRule } from '@/api/generated/api'
import { formatVnd } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'

export const RULE_TITLES: Record<RiskAlertViewRule, string> = {
  CANCEL_AFTER_BILL: 'Hủy hàng sau khi in tạm tính',
  CANCEL_RATE: 'Hủy hàng nhiều hơn người khác',
  CASH_DIFFERENCE: 'Lệch tiền nhiều ca',
  DISCOUNT_AFTER_BILL: 'Giảm giá sau khi in tạm tính',
  STOCK_LOSS: 'Hao hụt kho nhiều',
  REFUND_WITHOUT_GOODS: 'Hoàn tiền không có hàng về',
  POINTS_OFTEN: 'Một khách tích điểm quá dày',
  STAFF_TIP: 'Nhân viên báo tin',
  GROUP_PRICE_OFTEN: 'Một khách mua giá nhóm quá dày',
  CHANNEL_PRICE_LOW: 'Đơn sàn bán dưới giá kênh',
}

export const percent = (permille: number) =>
  `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(permille / 10)}%`

/** Hao hụt đếm theo đơn vị của hàng, không phải tiền. */
export const lost = (a: RiskAlertView) => formatQuantity(a.amount, a.stockItem?.unit ?? '')

/** Nêu đúng sự việc, không kết tội ai. */
export function describeAlert(a: RiskAlertView): string {
  const who = a.people.join(', ')
  switch (a.rule) {
    case 'CANCEL_AFTER_BILL':
      return `${a.orderLabel ?? 'Một đơn'}: đã hủy ${formatVnd(a.amount)} tiền hàng sau khi đưa bill cho khách. Người xin hủy và duyệt: ${who}.`
    case 'CANCEL_RATE':
      return `${who} xin hủy hàng ở ${a.hits} trên ${a.sample} đơn gần đây. Mức thường gặp ở chi nhánh là ${percent(a.usual)} số đơn.`
    case 'CASH_DIFFERENCE':
      return `${who} lệch tiền ở ${a.hits} trên ${a.sample} ca gần nhất, cộng lại ${formatVnd(a.amount)} (tính cả thừa lẫn thiếu).`
    case 'DISCOUNT_AFTER_BILL':
      return `${a.orderLabel ?? 'Một đơn'}: đã giảm thêm ${formatVnd(a.amount)} sau khi đưa bill cho khách. Người xin giảm và duyệt: ${who}.`
    case 'STOCK_LOSS':
      return `${a.stockItem?.name ?? 'Một vật tư'}: mất ${lost(a)} gần đây, bằng ${percent(a.usual)} lượng đã dùng. Tính cả hàng xuất bỏ và kiểm kê thiếu. Người lập và duyệt phiếu: ${who}.`
    case 'REFUND_WITHOUT_GOODS':
      return `${a.orderLabel ?? 'Một đơn'}: đã hoàn ${formatVnd(a.amount)} sau khi bán xong mà không có hàng trả về. Người xin hoàn và duyệt: ${who}.`
    case 'POINTS_OFTEN':
      return `${a.customer ?? 'Một khách'} tích điểm ở ${a.hits} bill trong một ngày, cộng lại ${formatVnd(a.amount)}. Người gắn khách vào bill: ${who}.`
    case 'GROUP_PRICE_OFTEN':
      return `${a.customer ?? 'Một khách'} mua ${a.hits} bill theo giá nhóm trong một ngày, rẻ hơn giá thường ${formatVnd(a.amount)}. Người lập bill: ${who}. Nên hỏi khách có thật sự mua không.`
    case 'CHANNEL_PRICE_LOW':
      return `Một lần nhập đơn từ file có ${a.hits} đơn bán thấp hơn giá kênh, cộng lại ${formatVnd(a.amount)}, đơn thấp nhất kém ${percent(a.usual)}. Người nhập: ${who}. Nên so với trang bán hàng của sàn.`
    case 'STAFF_TIP':
      return a.message ?? ''
  }
}
