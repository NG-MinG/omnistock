import { TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { InfoHint } from '@/components/info-hint'

/** Một số chính và hai tới ba số phụ, chung một dải ngăn bằng vạch: đọc như một dòng sổ, không phải bốn thẻ. */
export const Figures = ({ children }: { children: ReactNode }) => (
  <dl className="bleed grid grid-cols-3 border-b lg:grid-cols-[1.4fr_1fr_1fr_1fr] xl:grid-cols-[1.8fr_1fr_1fr_1fr] has-[>:last-child:nth-child(3)]:max-lg:grid-cols-2 has-[>:last-child:nth-child(3)]:lg:grid-cols-[1.4fr_1fr_1fr]">
    {children}
  </dl>
)

export function Figure(props: {
  label: string
  note?: ReactNode
  /** Hơn, kém kỳ trước: đứng cạnh con số để đọc trong một lần nhìn. */
  change?: ReactNode
  /** Con số này gồm những gì: đọc khi cần, nên nằm sau nút "i". */
  hint?: ReactNode
  main?: boolean
  children: ReactNode
}) {
  const { main } = props
  return (
    <div
      className={`flex min-w-0 flex-col py-2.5 lg:py-4 ${main ? 'pad max-lg:-order-2 max-lg:col-span-full max-lg:border-b' : 'px-2.5 nth-2:pl-(--pad) md:px-(--pad) lg:border-l nth-3:max-lg:border-l nth-4:max-lg:border-l'}`}
    >
      <dt className="flex items-center gap-1.5 whitespace-nowrap text-muted-foreground text-xs md:text-sm">
        {props.label}
        {props.hint && (
          <span className="-my-3 -ml-1.5">
            <InfoHint label={`${props.label} gồm gì`}>{props.hint}</InfoHint>
          </span>
        )}
      </dt>
      <dd
        className={`flex flex-wrap items-center gap-x-3 whitespace-nowrap tabular-nums ${main ? 'display min-h-10 text-2xl text-primary' : 'min-h-7 font-medium text-sm md:text-lg lg:min-h-10'}`}
      >
        <span>{props.children}</span>
        {props.change && (
          <span className="font-normal text-muted-foreground text-xs">{props.change}</span>
        )}
      </dd>
      {props.note && <dd className="text-muted-foreground text-xs">{props.note}</dd>}
    </div>
  )
}

/** Hơn, kém mốc so. Kém không phải lỗi nên không tô màu cảnh báo. */
export function Change({ percent, children }: { percent: number; children: ReactNode }) {
  const Icon = percent < 0 ? TrendingDown : TrendingUp
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-paper px-1.5 py-0.5 tabular-nums ${percent < 0 ? 'bg-secondary text-secondary-foreground' : 'bg-tint text-tint-ink'}`}
      >
        <Icon aria-hidden className="size-3.5" />
        {percent < 0 ? '−' : '+'}
        {Math.abs(percent)}%
      </span>
      {children}
    </span>
  )
}
