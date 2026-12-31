import type { ReactNode } from 'react'

const NUMBER = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
export const shortVnd = (vnd: number) =>
  vnd >= 1_000_000 ? `${NUMBER.format(vnd / 1_000_000)} tr` : `${NUMBER.format(vnd / 1000)}k`

export type Bar = {
  key: string
  /** Chữ dưới cột. Trống thì cột đó không ghi, để hàng chữ không chen nhau. */
  label: string
  value: number
  /** Mốc so, vẽ thành vạch ngang. */
  was?: number | undefined
  /** Cả câu, cho trình đọc màn hình và khi rê chuột. */
  text: string
}

type Props = {
  title: string
  bars: Bar[]
  /** Tên của vạch so. */
  wasLabel?: string
  /** Có thì mỗi cột bấm được. */
  onPick?: (key: string) => void
  action?: ReactNode
  /** Nằm trong một ngăn chứ không chạy hết bề ngang tấm. */
  inset?: boolean
}

/** Một loại số theo thời gian, một màu. Cột cao nhất tô đậm và ghi số; cột khác ghi khi rê chuột. */
export function BarChart({ title, bars, wasLabel, onPick, action, inset }: Props) {
  const most = Math.max(...bars.map((b) => b.value))
  const top = Math.max(1, most, ...bars.map((b) => b.was ?? 0))
  const best = most > 0 ? bars.find((b) => b.value === most)?.key : undefined
  const tight = bars.length > 14 ? 'gap-0.5 sm:gap-1' : 'gap-1 sm:gap-2'
  const drawn = bars.map((b) => <Column key={b.key} bar={b} top={top} peak={b.key === best} />)
  return (
    <section
      aria-label={title}
      className={inset ? 'min-w-0 pt-4 pb-3' : 'bleed pad border-b pt-4 pb-3'}
    >
      <div className="mb-1 flex min-h-8 items-center justify-between gap-3">
        <h2 className="display text-sm">{title}</h2>
        {wasLabel && (
          <span aria-hidden className="flex items-center gap-2 text-muted-foreground text-xs">
            <span className="h-0.5 w-4 rounded-full bg-foreground/60" />
            {wasLabel}
          </span>
        )}
        {action}
      </div>
      {onPick ? (
        <div className={`flex h-36 ${tight}`}>
          {bars.map((b, i) => (
            <button
              key={b.key}
              type="button"
              title={b.text}
              onClick={() => onPick(b.key)}
              className="group relative flex min-w-0 flex-1 cursor-pointer rounded-paper outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="sr-only">{b.text}</span>
              {drawn[i]}
            </button>
          ))}
        </div>
      ) : (
        <>
          <ul className="sr-only">
            {bars
              .filter((b) => b.value > 0)
              .map((b) => (
                <li key={b.key}>{b.text}</li>
              ))}
          </ul>
          <div aria-hidden className={`flex h-36 ${tight}`}>
            {bars.map((b, i) => (
              <div key={b.key} title={b.text} className="group flex min-w-0 flex-1">
                {drawn[i]}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function Column({ bar, top, peak }: { bar: Bar; top: number; peak: boolean }) {
  const { value, was, label } = bar
  const tall = (n: number) => `${(n / top) * 78}%`
  return (
    <span aria-hidden className="flex w-full min-w-0 flex-col items-center">
      <span className="relative flex w-full flex-1 flex-col items-center justify-end">
        {was !== undefined && (
          <span
            className="absolute w-full max-w-24 border-foreground/60 border-t-2"
            style={{ bottom: tall(was) }}
          />
        )}
        {value > 0 && (
          <span
            className={`whitespace-nowrap font-medium text-xs tabular-nums ${peak ? '' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden'}`}
          >
            {shortVnd(value)}
          </span>
        )}
        <span
          className={`w-full max-w-20 rounded-t-paper transition-colors ${peak ? 'bg-primary' : value > 0 ? 'bg-chart/45 group-hover:bg-chart' : 'bg-secondary'}`}
          style={{ height: value > 0 ? `max(3px, ${tall(value)})` : '2px' }}
        />
      </span>
      <span className="h-5 whitespace-nowrap pt-1 text-muted-foreground text-xs tabular-nums">
        {label}
      </span>
    </span>
  )
}
