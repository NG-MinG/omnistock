import type { RiskAlertView } from '@/api/generated/api'
import { formatVnd } from '@/lib/format'
import { describeAlert, lost, percent } from './alert-text'

/** Sự việc bằng hình. Câu đầy đủ vẫn có cho trình đọc màn hình và ở hộp ghi kết luận. */
export function AlertFigure({ alert: a }: { alert: RiskAlertView }) {
  if (a.rule === 'STAFF_TIP') {
    return <p className="max-w-[70ch] whitespace-pre-line break-words">{describeAlert(a)}</p>
  }
  return (
    <>
      <p className="sr-only">{describeAlert(a)}</p>
      <div aria-hidden className="pt-1">
        {a.rule === 'CANCEL_RATE' && <Compared alert={a} />}
        {a.rule === 'STOCK_LOSS' && (
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="display text-lg tabular-nums">{lost(a)}</span>
            <span className="min-w-0 break-words">
              {a.stockItem?.name}, hao {percent(a.usual)}
            </span>
          </span>
        )}
        {(a.rule === 'CANCEL_AFTER_BILL' ||
          a.rule === 'DISCOUNT_AFTER_BILL' ||
          a.rule === 'REFUND_WITHOUT_GOODS') && (
          <span className="display text-lg tabular-nums">{formatVnd(a.amount)}</span>
        )}
        {a.rule === 'POINTS_OFTEN' && (
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="display text-lg tabular-nums">{a.hits} bill</span>
            <span className="min-w-0 break-words">
              {a.customer}, {formatVnd(a.amount)} trong ngày
            </span>
          </span>
        )}
        {a.rule === 'GROUP_PRICE_OFTEN' && (
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="display text-lg tabular-nums">{a.hits} bill</span>
            <span className="min-w-0 break-words">
              {a.customer}, rẻ hơn {formatVnd(a.amount)} trong ngày
            </span>
          </span>
        )}
        {a.rule === 'CHANNEL_PRICE_LOW' && (
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="display text-lg tabular-nums">{formatVnd(a.amount)}</span>
            <span className="min-w-0 break-words">
              {a.hits} đơn, thấp nhất kém {percent(a.usual)}
            </span>
          </span>
        )}
        {a.rule === 'CASH_DIFFERENCE' && (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="display text-lg tabular-nums">{formatVnd(a.amount)}</span>
            <span className="flex items-center gap-1">
              {Array.from({ length: a.sample }, (_, i) => (
                <span
                  key={i}
                  className={`size-3 rounded-full ${i < a.hits ? 'bg-primary' : 'bg-secondary'}`}
                />
              ))}
              <span className="pl-1.5 tabular-nums">
                {a.hits}/{a.sample} ca
              </span>
            </span>
          </span>
        )}
      </div>
    </>
  )
}

function Compared({ alert: a }: { alert: RiskAlertView }) {
  const own = a.sample > 0 ? Math.round((a.hits / a.sample) * 1000) : 0
  const rows: [string, number, string][] = [
    ['Người này', own, `${percent(own)} (${a.hits}/${a.sample} đơn)`],
    ['Cả cửa hàng', a.usual, percent(a.usual)],
  ]
  return (
    <span className="grid max-w-md grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
      {rows.map(([label, value, text], i) => (
        <span key={label} className="contents">
          <span className="text-muted-foreground">{label}</span>
          <progress
            className="bar"
            data-quiet={i === 1 || undefined}
            max={Math.max(own, a.usual, 1)}
            value={value}
          />
          <span className={`tabular-nums ${i === 0 ? 'font-medium' : ''}`}>{text}</span>
        </span>
      ))}
    </span>
  )
}
