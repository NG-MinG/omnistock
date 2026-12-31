type Props = { value: number; most: number; total: number }

/** Dài theo mặt hàng đứng đầu để so bằng mắt; con số là phần trong cả kỳ. */
export function ShareBar({ value, most, total }: Props) {
  if (value <= 0) return null
  const percent = Math.round((value / total) * 100)
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
        <span
          className="block h-full min-w-1 rounded-full bg-chart"
          style={{ width: `${(value / most) * 100}%` }}
        />
      </span>
      <span className="w-9 shrink-0 text-right text-muted-foreground text-xs tabular-nums">
        {percent < 1 ? '<1' : percent}%
      </span>
    </span>
  )
}
