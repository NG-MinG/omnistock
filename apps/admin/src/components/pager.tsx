import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { SelectMenu } from '@/components/select-menu'
import { Button } from '@/components/ui/button'
import { formatDigits } from '@/lib/format'
import { PAGE_SIZES, type Paging, pageNumbers, usePaging } from '@/lib/use-paging'

type Props = {
  paging: Paging
  /** Đang phân trang thứ gì, cho trình đọc màn hình. */
  label: string
  /** Nằm trong phiếu hoặc ngăn: không kéo ra sát mép. */
  inset?: boolean
}

/** Chân danh sách. Vừa một trang nhỏ nhất thì không hiện gì. */
export function Pager({ paging, label, inset }: Props) {
  const { page, pages, total, from, to, size, setPage, setSize } = paging
  if (total <= PAGE_SIZES[0]) return null
  return (
    <nav
      aria-label={`Trang của ${label}`}
      className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 ${inset ? '' : 'bleed pad'}`}
    >
      <p role="status" className="text-muted-foreground tabular-nums">
        {formatDigits(from + 1)}–{formatDigits(to)} trong {formatDigits(total)}
      </p>
      <div className="flex items-center gap-1">
        {!inset && (
          <SelectMenu
            label="Số dòng mỗi trang"
            className="mr-2 max-md:hidden"
            value={String(size)}
            options={PAGE_SIZES.map((s) => ({ key: String(s), label: `${s} dòng` }))}
            onChange={(next) => setSize(Number(next))}
          />
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Trang trước"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <span className="px-1 font-normal tabular-nums sm:hidden">
          {page}/{pages}
        </span>
        {pageNumbers(page, pages).map((p, i) =>
          p === null ? (
            <span key={`cach-${i}`} aria-hidden className="w-6 text-center max-sm:hidden">
              …
            </span>
          ) : (
            <Button
              key={p}
              variant="ghost"
              size="icon"
              aria-label={`Trang ${p}`}
              aria-current={p === page ? 'page' : undefined}
              className="w-auto min-w-10 px-2 tabular-nums aria-[current]:bg-tint aria-[current]:text-tint-ink max-sm:hidden"
              onClick={() => setPage(p)}
            >
              {p}
            </Button>
          ),
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Trang sau"
          disabled={page === pages}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  )
}

type PagedProps<T> = {
  rows: T[]
  label: string
  /** Đổi khi đổi bộ lọc, để về trang đầu. */
  filter?: string
  inset?: boolean
  children: (rows: T[]) => ReactNode
}

/** Danh sách không phải bảng: đưa cho `children` đúng các dòng của trang đang xem. */
export function Paged<T>({ rows, label, filter, inset, children }: PagedProps<T>) {
  const box = useRef<HTMLDivElement>(null)
  const paging = usePaging(rows.length, filter)
  return (
    <div ref={box} className="scroll-mt-20">
      {children(rows.slice(paging.from, paging.to))}
      <Pager paging={toTop(paging, box)} label={label} {...(inset && { inset })} />
    </div>
  )
}

/** Sang trang thì về đầu danh sách, khỏi phải tự cuộn lên. */
export const toTop = (paging: Paging, box: { current: HTMLElement | null }): Paging => ({
  ...paging,
  setPage: (next) => {
    paging.setPage(next)
    const el = box.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  },
})

type Grouped = { rows: unknown[]; empty?: string; total?: number | null }

/** Phần của từng nhóm nằm trong trang đang xem. Nhóm bị cắt ngang vẫn giữ tổng số dòng ở `total`. */
export function onPage<G extends Grouped>(groups: G[], from: number, to: number): G[] {
  let seen = 0
  return groups.flatMap((g) => {
    const start = seen
    seen += g.rows.length
    if (g.rows.length === 0) return start >= from && start <= to ? [g] : []
    const rows = g.rows.slice(Math.max(0, from - start), Math.max(0, to - start))
    return rows.length > 0
      ? [{ ...g, rows, total: g.total === undefined ? g.rows.length : g.total }]
      : []
  })
}

type PagedGroupsProps<G> = Omit<PagedProps<never>, 'rows' | 'children'> & {
  groups: G[]
  children: (groups: G[]) => ReactNode
}

/** Như `Paged`, cho danh sách chia nhóm: đếm dòng xuyên qua các nhóm. */
export function PagedGroups<G extends Grouped>(props: PagedGroupsProps<G>) {
  const { groups, label, filter, inset, children } = props
  const box = useRef<HTMLDivElement>(null)
  const paging = usePaging(
    groups.reduce((sum, g) => sum + g.rows.length, 0),
    filter,
  )
  return (
    <div ref={box} className="scroll-mt-20">
      {children(onPage(groups, paging.from, paging.to))}
      <Pager paging={toTop(paging, box)} label={label} {...(inset && { inset })} />
    </div>
  )
}
