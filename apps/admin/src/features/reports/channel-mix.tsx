import type { ReactNode } from 'react'
import type { SalesReport } from '@/api/generated/api'
import { ChannelMark } from '@/components/channel-mark'
import { channelOf } from '@/lib/channels'
import { formatDigits, formatVnd } from '@/lib/format'

type Props = {
  channels: SalesReport['channels']
  /** Việc đi tiếp, ở cuối hàng tên. */
  action?: ReactNode
}

/** Tiền tới từ kênh nào: một thanh chia phần, dưới là từng kênh. Chỉ bán tại chỗ thì không có gì để chia. */
export function ChannelMix({ channels, action }: Props) {
  if (!channels.some((c) => c.channel !== 'DIRECT')) return null
  const rows = channels
    .map((c) => ({ ...c, ...channelOf(c.channel) }))
    .sort((a, b) => b.sales - a.sales)
  // Kênh hoàn nhiều hơn bán thì số âm: vẫn ghi ra, nhưng không có phần trên thanh.
  const total = rows.reduce((sum, c) => sum + Math.max(0, c.sales), 0)
  const percent = (sales: number) => {
    const share = total > 0 ? Math.round((Math.max(0, sales) / total) * 100) : 0
    return share < 1 && sales > 0 ? '<1' : share
  }
  return (
    <section aria-label="Theo kênh bán" className="bleed pad border-b py-4">
      <div className="flex min-h-8 items-center justify-between gap-3 pb-3">
        <h2 className="display text-sm">Theo kênh bán</h2>
        {action}
      </div>
      {total > 0 && (
        <div aria-hidden className="flex h-3 gap-1 overflow-hidden rounded-full">
          {rows
            .filter((c) => c.sales > 0)
            .map((c) => (
              <span
                key={c.channel}
                className={`min-w-1 ${c.mark}`}
                style={{ flexGrow: c.sales, flexBasis: 0 }}
              />
            ))}
        </div>
      )}
      <ul className="grid gap-x-6 gap-y-4 pt-4 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
        {rows.map((c) => (
          <li
            key={c.channel}
            className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 sm:grid-cols-[auto_minmax(0,1fr)]"
          >
            <ChannelMark icon={c.icon} mark={c.mark} logo={c.logo} />
            <span className="min-w-0">
              <span className="block truncate">{c.label}</span>
              <span className="flex gap-2 text-muted-foreground text-xs tabular-nums">
                <span>{percent(c.sales)}%</span>
                <span>{formatDigits(c.orders)} đơn</span>
              </span>
            </span>
            <span className="whitespace-nowrap font-medium tabular-nums sm:col-span-2 sm:pt-1 sm:text-lg">
              {formatVnd(c.sales)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
