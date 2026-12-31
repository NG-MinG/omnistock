import type { WebOrderLine, WebOrderView } from '@/api/generated/api'
import { formatDateTime, formatVnd } from '@/lib/format'
import { measuredText } from '@/lib/measure'

/** "2 × Áo thun", hoặc "Thịt ba chỉ, 1,2 kg" với hàng cân. */
export const wantedText = (l: WebOrderLine) =>
  l.measured ? `${l.name}, ${measuredText(l.measured, l.measure)}` : `${l.quantity} × ${l.name}`

/** Cửa hàng đã bớt mặt hàng thì số phải thu khác số khách chốt. */
export const isChanged = (o: WebOrderView) => o.due != null && o.due > 0 && o.due !== o.total

const OPENING: Record<WebOrderView['state'], string> = {
  WAITING: 'đã nhận được đơn của bạn và sẽ báo lại ngay.',
  ACCEPTED: 'đã nhận đơn của bạn.',
  PREPARING: 'đã nhận đơn và đang chuẩn bị.',
  DELIVERING: 'đang giao đơn của bạn.',
  RETURNED: 'chưa giao được đơn của bạn và sẽ giao lại.',
  DELIVERED: 'đã giao đơn của bạn. Cảm ơn bạn!',
  DONE: 'đã hoàn tất đơn của bạn. Cảm ơn bạn!',
  REJECTED: 'rất tiếc chưa nhận được đơn này.',
  CANCELLED: 'đã hủy đơn này.',
  EXPIRED: 'xin lỗi vì chưa kịp nhận đơn này. Bạn đặt lại giúp nhé.',
}
const OPEN: WebOrderView['state'][] = ['WAITING', 'ACCEPTED', 'PREPARING', 'DELIVERING', 'RETURNED']

/**
 * Tin nhắn để dán cho khách, theo đúng số đang lưu (docs/specs/CHN-9, quy tắc 8). Không có số tài
 * khoản: tiền chuyển vào chưa đối chiếu được với ngân hàng.
 */
export function orderMessage(o: WebOrderView, shop: string): string {
  const opening = `${shop} ${OPENING[o.state]}`
  if (!OPEN.includes(o.state)) return opening
  return [
    opening,
    '',
    ...(isChanged(o)
      ? [`Đơn có thay đổi, số tiền cần trả: ${formatVnd(o.due ?? 0)}`]
      : [
          ...o.lines.map((l) => {
            const details = [...l.options, ...(l.note ? [l.note] : [])].join(', ')
            return `${wantedText(l)}${details && ` (${details})`}: ${formatVnd(l.amount)}`
          }),
          ...(o.delivery
            ? [`Phí giao: ${o.deliveryFee > 0 ? formatVnd(o.deliveryFee) : 'miễn phí'}`]
            : []),
          `Tổng cộng: ${formatVnd(o.total)}`,
        ]),
    '',
    o.delivery ? `Giao tới: ${o.address ?? 'địa chỉ bạn đã gửi'}` : 'Bạn đến lấy tại cửa hàng.',
    ...(o.dueAt ? [`Giờ hẹn: ${formatDateTime(o.dueAt)}`] : []),
    ...(o.state === 'DELIVERING' && o.courier
      ? [`Đơn vị giao: ${o.courier}${o.courierCode ? `, mã vận đơn ${o.courierCode}` : ''}`]
      : []),
  ].join('\n')
}
