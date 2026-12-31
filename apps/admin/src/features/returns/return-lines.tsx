import type { ReturnView } from '@/api/generated/api'
import { formatVnd } from '@/lib/format'
import { CONDITIONS } from './labels'

/** Từng mặt hàng khách trả và tình trạng, rồi tới hàng khách lấy thay. */
export function ReturnLines({ returned: r }: { returned: ReturnView }) {
  return (
    <ul className="grid gap-1.5">
      {r.lines.map((l, i) => {
        const condition = CONDITIONS.find((c) => c.value === l.condition)
        return (
          <li key={i} className="flex items-start gap-2">
            <span className="w-7 shrink-0 font-medium tabular-nums">{l.quantity}×</span>
            <span className="min-w-0 flex-1 break-words">
              {l.name}
              {l.options.length > 0 && ` (${l.options.join(', ')})`}
              {condition && (
                <span className="flex items-center gap-1 text-muted-foreground text-xs">
                  <condition.icon aria-hidden className="size-3.5 shrink-0" />
                  {condition.label}
                </span>
              )}
            </span>
            <span className="shrink-0 tabular-nums">{formatVnd(l.amount)}</span>
          </li>
        )
      })}
    </ul>
  )
}

export const exchangeText = (r: ReturnView) =>
  r.exchange?.lines.map((l) => `${l.quantity}× ${l.name}`).join(', ')

/** `held`: đơn do bên khác thu hộ. Sau khi cấn trừ: cửa hàng đưa tiền cho khách, trừ nợ, khách bù thêm, hay không ai đưa ai. */
export function balance(r: ReturnView, held = false): { label: string; amount: number } {
  const { exchange } = r
  if (r.toDebt > 0 && r.toCustomer === 0)
    return { label: held ? 'Trừ tiền thu hộ' : 'Trừ nợ', amount: r.toDebt }
  if (!exchange || r.toCustomer > 0) return { label: 'Trả khách', amount: r.toCustomer }
  return {
    label: 'Khách bù',
    amount: r.status === 'PENDING' ? Math.max(0, exchange.total - r.amount) : exchange.due,
  }
}
