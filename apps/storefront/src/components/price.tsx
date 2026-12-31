import { formatVnd } from '@omnistock/shared/format'
import type { GuestItem } from '@/api/generated/api'

/** Giá đang bán; đang giảm theo lịch thì kèm giá thường gạch đi. */
export function Price({ item }: { item: GuestItem & { inTicket?: true } }) {
  const { price, usualPrice } = item
  if (item.inTicket) return <>Trong vé</>
  return (
    <>
      {formatVnd(price)}
      {!!usualPrice && usualPrice > price && (
        <s className="pl-1.5 font-normal text-muted-foreground text-sm">
          <span className="sr-only">giá thường </span>
          {formatVnd(usualPrice)}
        </s>
      )}
    </>
  )
}
