import { LockOpen, Scale } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ShiftView } from '@/api/generated/api'
import { StatusPill } from '@/components/status-pill'
import { formatVnd } from '@/lib/format'

/** Tiền vào, ra của ca đã đóng. Đầu ca và bán hàng luôn có; khoản khác bằng 0 thì bỏ. */
export function shiftRows({ openingCash, result: r }: ShiftView): [string, number][] {
  if (!r) return []
  const rows: [string, number][] = [
    ['Đầu ca', openingCash],
    ['Bán hàng', r.sales],
    ['Khách trả nợ', r.debtPaid],
    ['Nhận cọc', r.depositsIn],
    ['Trả cọc', -r.depositsOut],
    ['Thu khác', r.payIns],
    ['Chi khác', -r.payOuts],
    ['Hoàn tiền', -r.refunds],
    ['Nộp két', -r.safeDrops],
  ]
  return rows.filter(([, amount], i) => i < 2 || amount !== 0)
}

/**
 * Chênh lệch là số cần xem lại, không phải kết luận ai làm sai. Hai số để so nằm ngoài;
 * cách tính ra chúng chỉ cần khi có thắc mắc nên gập lại.
 */
export function ShiftResult({ shift, children }: { shift: ShiftView; children?: ReactNode }) {
  const r = shift.result
  if (!r) {
    return (
      <>
        <p>
          <StatusPill tone="busy" icon={LockOpen}>
            Đang mở
          </StatusPill>
        </p>
        {children}
      </>
    )
  }
  return (
    <>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr] sm:items-center">
        <p
          className={`flex w-fit items-center gap-2 rounded-lg px-3 py-2 font-medium text-sm ${r.difference === 0 ? 'bg-tint text-tint-ink' : 'bg-warn text-warn-ink'}`}
        >
          <Scale aria-hidden className="size-5" />
          {r.difference === 0
            ? 'Khớp'
            : `${r.difference < 0 ? 'Thiếu' : 'Thừa'} ${formatVnd(Math.abs(r.difference))}`}
        </p>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 tabular-nums">
          <div>
            <dt className="text-muted-foreground text-xs">Phải có</dt>
            <dd className="font-medium">{formatVnd(r.expected)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Đếm được</dt>
            <dd className="font-medium">{formatVnd(r.counted)}</dd>
          </div>
        </dl>
      </div>
      {shift.closeNote && <p className="break-words pt-2">Ghi chú: {shift.closeNote}</p>}
      <details className="pt-1">
        <summary className="flex min-h-9 w-fit cursor-pointer items-center rounded-paper text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring pointer-coarse:min-h-11">
          Xem cách tính
        </summary>
        <dl className="grid grid-cols-2 gap-y-1 pb-2">
          {shiftRows(shift).map(([label, amount]) => (
            <div key={label} className="contents">
              <dt>{label}</dt>
              <dd className="text-right tabular-nums">{formatVnd(amount)}</dd>
            </div>
          ))}
          {r.onCredit > 0 && (
            <div className="contents text-muted-foreground">
              <dt>Khách ghi nợ, không tính vào két</dt>
              <dd className="text-right tabular-nums">{formatVnd(r.onCredit)}</dd>
            </div>
          )}
          {r.byDeposit > 0 && (
            <div className="contents text-muted-foreground">
              <dt>Trừ cọc, đã vào két từ trước</dt>
              <dd className="text-right tabular-nums">{formatVnd(r.byDeposit)}</dd>
            </div>
          )}
          {r.byChannel > 0 && (
            <div className="contents text-muted-foreground">
              <dt>Sàn, đơn vị giao thu hộ, không vào két</dt>
              <dd className="text-right tabular-nums">{formatVnd(r.byChannel)}</dd>
            </div>
          )}
          {r.roundedOff > 0 && (
            <div className="contents text-muted-foreground">
              <dt>Đã bớt lẻ, không tính vào két</dt>
              <dd className="text-right tabular-nums">{formatVnd(r.roundedOff)}</dd>
            </div>
          )}
        </dl>
        {children}
      </details>
    </>
  )
}
