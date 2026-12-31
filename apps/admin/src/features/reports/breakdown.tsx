import { formatVnd } from '@/lib/format'

/** Tiền bán được gồm những khoản nào. Khoản bằng 0 thì bỏ. */
export const Breakdown = ({ rows }: { rows: [label: string, amount: number][] }) => (
  <span className="grid gap-2">
    <span className="font-medium">Trong đó</span>
    {rows
      .filter(([, amount]) => amount > 0)
      .map(([label, amount]) => (
        <span key={label} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums">{formatVnd(amount)}</span>
        </span>
      ))}
  </span>
)
