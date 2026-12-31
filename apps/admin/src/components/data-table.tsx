import { ArrowDown, ArrowUp, ChevronsUpDown, type LucideIcon } from 'lucide-react'
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { onPage, Pager, toTop } from '@/components/pager'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usePaging } from '@/lib/use-paging'
import { useWide } from '@/lib/use-wide'

export type Column<T> = {
  key: string
  label: string
  cell: (row: T) => ReactNode
  /** Có thì bấm tiêu đề cột để sắp xếp. */
  sort?: (row: T) => string | number
  number?: boolean
  /** Cột phụ, chỉ hiện khi màn hình rộng. */
  extra?: boolean
  /** Cột nhận ra hàng: không cho ẩn. */
  fixed?: boolean
  /** Cột nút: tiêu đề chỉ dành cho trình đọc màn hình. */
  action?: boolean
}

export type Group<T> = {
  key: string
  title: string
  icon?: LucideIcon
  rows: T[]
  /** Tổng số dòng của nhóm, khi `rows` chỉ là phần nằm ở trang đang xem. `null`: chưa biết, không ghi. */
  total?: number | null
  /** Nhãn cạnh tên nhóm. */
  badge?: ReactNode
  /** Nút của riêng nhóm, đứng cuối hàng tên nhóm. */
  action?: ReactNode
  /** Có thì nhóm trống vẫn hiện, kèm câu này. */
  empty?: string
}

type Props<T extends { id: string }> = {
  label: string
  columns: Column<T>[]
  /** Nhóm trống tự ẩn, trừ khi có `empty`. */
  groups: Group<T>[]
  /** Một mục trên điện thoại, nơi không đủ chỗ cho cột. */
  phone: (row: T) => ReactNode
  /** Một nhóm cũng hiện tên. */
  named?: boolean
  /** Bộ lọc đang dùng: đổi thì về trang đầu. */
  filter?: string
}

/** Liên kết hay nút chính của hàng: phủ cả hàng nên bấm đâu cũng mở. */
export const ROW_LINK =
  'block min-w-0 max-w-full truncate text-left font-medium outline-none after:absolute after:inset-0 group-hover:text-primary focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset'

/** Màn hẹp hơn mức này thì cột phụ nhường chỗ cho cột tiền. */
export const EXTRA = 'max-[87rem]:hidden'

type Sorting = { key: string; down: boolean }

/** Bảng cần rộng hơn chỗ đang có thì trả về `false`, để cột cuối không bị khuất. */
function useFits() {
  const box = useRef<HTMLDivElement>(null)
  const needed = useRef(0)
  const [fits, setFits] = useState(true)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const table = el.querySelector('table')
      if (table) needed.current = table.scrollWidth
      setFits(needed.current <= el.clientWidth + 1)
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  })
  return { box, fits }
}

/** Danh sách nhiều cột, gom nhóm được, sắp xếp theo cột. Không đủ chỗ cho cột thì xếp thành hai dòng mỗi mục. */
export function DataTable<T extends { id: string }>(props: Props<T>) {
  const { columns, label } = props
  const [sorting, setSorting] = useState<Sorting>()
  const wide = useWide()
  const { box, fits } = useFits()
  const by = columns.find((c) => c.key === sorting?.key)?.sort
  const all = props.groups
    .filter((g) => g.rows.length > 0 || g.empty)
    .map((g) => (by ? { ...g, rows: sorted(g.rows, by, !!sorting?.down) } : g))
  // Bộ lọc nằm ở ngoài, nên nhận ra nó qua tên nhóm và số dòng của từng nhóm.
  const paging = usePaging(
    all.reduce((sum, g) => sum + g.rows.length, 0),
    `${sorting?.key ?? ''}${sorting?.down ?? ''}|${all.map((g) => g.key).join()}|${props.filter ?? ''}`,
  )
  const groups = onPage(all, paging.from, paging.to)
  const pager = <Pager paging={toTop(paging, box)} label={label} />
  const many = props.named || props.groups.length > 1

  if (!wide || !fits) {
    const lists = groups.map((g) => (
      <section key={g.key} aria-label={many ? g.title : label} className="border-b">
        {many && (
          <h2 className="pad bg-muted py-2">
            <GroupTitle group={g} />
          </h2>
        )}
        <ul className="divide-y">
          {g.rows.length === 0 && <li className="pad py-3 text-muted-foreground">{g.empty}</li>}
          {g.rows.map((row) => (
            <li key={row.id} className="pad group relative py-3">
              {props.phone(row)}
            </li>
          ))}
        </ul>
      </section>
    ))
    return (
      <>
        <div ref={box} className="bleed scroll-mt-20">
          {lists}
        </div>
        {pager}
      </>
    )
  }
  return (
    <>
      <div ref={box} className="bleed scroll-mt-20 border-b">
        <Table aria-label={label}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  className={`h-9 text-muted-foreground text-xs ${cellClass(c)}`}
                  {...(sorting?.key === c.key && {
                    'aria-sort': sorting.down ? 'descending' : 'ascending',
                  })}
                >
                  {c.sort ? (
                    <SortButton column={c} sorting={sorting} onSort={setSorting} />
                  ) : (
                    <span className={c.action ? 'sr-only' : ''}>{c.label}</span>
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          {groups.map((g) => (
            <TableBody key={g.key} className="border-b last:border-b-0">
              {many && (
                <TableRow className="bg-muted hover:bg-muted">
                  <th scope="rowgroup" colSpan={columns.length} className="pad py-2 text-left">
                    <GroupTitle group={g} />
                  </th>
                </TableRow>
              )}
              {g.rows.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={columns.length} className="pad py-4 text-muted-foreground">
                    {g.empty}
                  </TableCell>
                </TableRow>
              )}
              {g.rows.map((row) => (
                <TableRow key={row.id} className="group relative hover:bg-accent">
                  {columns.map((c) => (
                    <TableCell key={c.key} className={`h-13 ${cellClass(c)}`}>
                      {c.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          ))}
        </Table>
      </div>
      {pager}
    </>
  )
}

const GroupTitle = <T,>({
  group: { icon: Icon, title, rows, total = rows.length, badge, action },
}: {
  group: Group<T>
}) => (
  <span className="flex items-center gap-2 font-medium text-foreground text-sm">
    {Icon && <Icon aria-hidden className="size-4 text-muted-foreground" />}
    <span className="min-w-0 break-words">{title}</span>
    <span className="font-normal text-muted-foreground tabular-nums">{total}</span>
    {badge}
    {action && <span className="-my-1.5 ml-auto flex shrink-0">{action}</span>}
  </span>
)

function SortButton<T>(props: {
  column: Column<T>
  sorting: Sorting | undefined
  onSort: (next: Sorting | undefined) => void
}) {
  const { column, sorting, onSort } = props
  const on = sorting?.key === column.key
  const Icon = !on ? ChevronsUpDown : sorting.down ? ArrowDown : ArrowUp
  return (
    <button
      type="button"
      className={`-mx-1.5 inline-flex min-h-8 items-center gap-1 rounded-paper px-1.5 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring ${on ? 'text-primary' : ''}`}
      // Lần đầu tăng dần, lần hai giảm dần, lần ba về thứ tự vốn có.
      onClick={() =>
        onSort(
          !on
            ? { key: column.key, down: false }
            : sorting.down
              ? undefined
              : { ...sorting, down: true },
        )
      }
    >
      {column.label}
      <Icon aria-hidden className="size-3.5" />
    </button>
  )
}

const cellClass = <T,>(c: Column<T>) =>
  `px-3 first:pl-[var(--pad)] last:pr-[var(--pad)] ${c.number ? 'text-right tabular-nums' : ''} ${c.action ? 'text-right' : ''} ${c.extra ? EXTRA : ''}`

function sorted<T>(rows: T[], by: (row: T) => string | number, down: boolean): T[] {
  const sign = down ? -1 : 1
  return [...rows].sort((a, b) => {
    const [x, y] = [by(a), by(b)]
    return (
      sign *
      (typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y), 'vi', { numeric: true }))
    )
  })
}
