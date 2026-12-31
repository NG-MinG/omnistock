import { History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDigits } from '@/lib/format'

type Props = {
  query: {
    hasNextPage: boolean
    isFetchingNextPage: boolean
    isFetchNextPageError: boolean
    fetchNextPage: () => unknown
  }
  loaded: number
  inset?: boolean
}

/** Chân danh sách chỉ mới tải phần gần nhất. Tìm và lọc cũng chỉ trong phần đó, nên phải nói ra. */
export function OlderRows({ query, loaded, inset }: Props) {
  if (!query.hasNextPage) return null
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 ${inset ? '' : 'bleed pad'}`}
    >
      <p role="status" className="text-muted-foreground tabular-nums">
        {query.isFetchNextPageError
          ? 'Chưa tải được, thử lại.'
          : `Đang xem ${formatDigits(loaded)} dòng gần nhất`}
      </p>
      <Button
        variant="secondary"
        aria-busy={query.isFetchingNextPage}
        disabled={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
      >
        <History aria-hidden />
        Tải dòng cũ hơn
      </Button>
    </div>
  )
}
