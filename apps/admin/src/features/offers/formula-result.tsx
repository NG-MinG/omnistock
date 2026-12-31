import type { FormulaResult } from '@/api/generated/api'
import { formatDigits, formatVnd } from '@/lib/format'
import { reasonText } from './formula'

/** Từng mặt hàng được bao nhiêu điểm và vì sao. Dùng cho thử công thức và sổ điểm. */
export function FormulaLines({ result: r, tier }: { result: FormulaResult; tier?: string }) {
  return (
    <div className="grid gap-2">
      <ul aria-label="Điểm từng mặt hàng" className="divide-y">
        {r.lines.map((l) => (
          <li key={l.itemId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2">
            <span className="line-clamp-2 break-words" title={l.name}>
              {l.name}
            </span>
            <span className="text-right tabular-nums">{formatDigits(l.points)}</span>
            <span className="col-span-2 break-words text-muted-foreground text-xs tabular-nums">
              {formatVnd(l.paid)}, {reasonText(l, tier)}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-3 border-t pt-2">
        <span className="text-muted-foreground text-xs">{totalNote(r)}</span>
        <span className="display shrink-0 text-lg tabular-nums">{formatDigits(r.points)} điểm</span>
      </p>
    </div>
  )
}

function totalNote(r: FormulaResult): string {
  if (r.belowMinimum) return `Chưa đủ ${formatVnd(r.minBill)} nên không tích`
  return r.capped ? 'Đã chạm trần mỗi bill' : 'Cả bill'
}
