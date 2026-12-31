import { useListCustomerSiteDebts } from '@/api/generated/api'
import { formatVnd } from '@/lib/format'

/** Nợ chia theo công trình của báo giá. Khách không mua theo báo giá thì không hiện gì. */
export function SiteDebts({ customerId }: { customerId: string }) {
  const { data: sites } = useListCustomerSiteDebts(customerId)
  if (!sites?.length) return null
  return (
    <section aria-label="Nợ theo công trình" className="border-b py-3">
      <h3 className="display text-sm">Theo công trình</h3>
      <p className="text-muted-foreground text-xs">Tiền khách trả được trừ vào khoản cũ trước.</p>
      <ul className="mt-2 grid gap-2">
        {sites.map((s) => (
          <li key={s.site ?? ''} className="flex items-baseline justify-between gap-3">
            <span className="line-clamp-2 min-w-0 break-words">{s.site ?? 'Khoản khác'}</span>
            <span className="shrink-0 font-medium tabular-nums">{formatVnd(s.debt)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
