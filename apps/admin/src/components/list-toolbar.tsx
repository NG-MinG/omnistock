import { type LucideIcon, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { ChannelMark } from '@/components/channel-mark'
import { type Option, SelectMenu } from '@/components/select-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export type Filter<K extends string> = {
  key: K
  label: string
  count: number
  icon?: LucideIcon
  /** Kênh bán: dấu của kênh đứng trước tên. */
  mark?: string
  logo?: string | undefined
}

export type Select = {
  label: string
  value: string
  options: Option[]
  onChange: (key: string) => void
}

type Props<K extends string> = {
  /** Danh sách có bao nhiêu mục. Không có gì thì không hiện công cụ. */
  total: number
  /** `loose`: ô tự giữ chữ đang gõ, `value` chỉ là chữ lúc mở trang. */
  search?: { label: string; value: string; onChange: (value: string) => void; loose?: boolean }
  /** Bộ lọc phụ, mỗi cái một ô chọn. Mục đầu là không lọc. */
  selects?: Select[]
  /** Nút việc của danh sách, đứng cuối hàng. */
  action?: ReactNode
  filters?: Filter<K>[]
  filter?: K
  onFilter?: (key: K) => void
  /** Nằm trong một ngăn chứ không phải đầu tấm. */
  inset?: boolean
}

/**
 * Thanh công cụ đầu danh sách, luôn một hàng: tìm, lọc kèm số đếm, một nút.
 * Điện thoại, hoặc khi nằm trong ngăn hẹp: bộ lọc đứng cạnh ô tìm thì thu thành ô chọn.
 */
export function ListToolbar<K extends string>(props: Props<K>) {
  const { filter, onFilter, inset } = props
  const using = !!props.search?.value || (!!filter && filter !== props.filters?.[0]?.key)
  const needed = props.total > 0 || using
  const selects = needed ? (props.selects ?? []) : []
  const search = needed ? props.search : undefined
  const filters = needed && filter ? (props.filters ?? []) : []
  if (!search && filters.length < 2 && selects.length === 0 && !props.action) return null
  // Nhiều nút lọc mà còn thứ khác cùng hàng: chỉ bày ra khi tấm đủ rộng để thấy hết, chứ không để nút bị cắt đôi.
  const crowded = !!search && filters.length > 3 && (selects.length > 0 || !!props.action)
  const lone = selects.length === 1 && !!search
  return (
    <div
      className={`@container flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-3 ${inset ? 'pb-3' : 'bleed pad border-b py-2 md:py-3'}`}
    >
      {search && (
        <SearchBox
          label={search.label}
          {...(search.loose ? { defaultValue: search.value } : { value: search.value })}
          onChange={(e) => search.onChange(e.target.value)}
        />
      )}
      {filters.length > 1 && filter && onFilter && (
        <>
          <div
            className={`min-w-0 flex-1 ${inset ? 'hidden' : crowded ? 'hidden @4xl:block' : search ? 'max-md:hidden' : ''}`}
          >
            <FilterChips filters={filters} filter={filter} onFilter={onFilter} />
          </div>
          {(inset || search) && (
            <SelectMenu
              label="Lọc"
              className={`max-w-[45%] shrink-0 ${inset ? '' : crowded ? '@4xl:hidden' : 'md:hidden'}`}
              value={filter}
              options={filters}
              onChange={onFilter}
            />
          )}
        </>
      )}
      {selects.length > 0 && !lone && (
        <span aria-hidden className="w-full max-md:order-last md:hidden" />
      )}
      {selects.length > 0 && (
        <div
          className={`flex gap-2 max-md:order-last md:shrink-0 ${search || filters.length > 1 ? 'md:ml-auto' : ''} ${lone ? 'max-md:order-none' : props.action ? 'max-md:flex-1' : 'max-md:w-full'}`}
        >
          {selects.map((s) => (
            <SelectMenu key={s.label} {...s} slim={lone} className={lone ? '' : 'max-md:flex-1'} />
          ))}
        </div>
      )}
      {props.action && (
        // Có bộ lọc phụ thì điện thoại đưa nút xuống cùng hàng đó, để ô tìm đủ rộng.
        <div
          className={`ml-auto flex shrink-0 gap-2 ${selects.length > 0 && !lone ? 'max-md:order-last' : ''}`}
        >
          {props.action}
        </div>
      )}
    </div>
  )
}

/** Một hàng, dài thì kéo ngang; không bao giờ rớt hàng. */
export function FilterChips<K extends string>(props: {
  filters: Filter<K>[]
  filter: K
  onFilter: (key: K) => void
  label?: string
}) {
  const { filter, onFilter, label: name = 'Lọc' } = props
  return (
    <fieldset
      aria-label={name}
      className="-m-1 flex min-w-0 gap-1.5 overflow-x-auto p-1 pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] [scrollbar-width:none]"
    >
      {props.filters.map(({ key, label, count, icon, mark, logo }) => (
        <button
          key={key}
          type="button"
          className="chip"
          aria-pressed={filter === key}
          onClick={() => onFilter(key)}
        >
          {icon && mark && (
            <span className="-ml-1.5">
              <ChannelMark icon={icon} mark={mark} logo={logo} small />
            </span>
          )}
          {label} <span className="chip-count">{count}</span>
        </button>
      ))}
    </fieldset>
  )
}

export function SearchBox({
  label,
  wide,
  ...input
}: { label: string; wide?: boolean } & React.ComponentProps<'input'>) {
  return (
    <div
      className={`relative min-w-0 flex-1 ${wide ? '' : 'md:min-w-44 md:max-w-56 lg:min-w-64 lg:max-w-72'}`}
    >
      <Search
        aria-hidden
        className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
      />
      <Input {...input} type="search" aria-label={label} placeholder={label} className="pl-9.5" />
    </div>
  )
}

export function NothingFound(props: { onClear: () => void; label?: string }) {
  return (
    <div className="flex flex-col items-start gap-3 py-8">
      <p>Không có mục nào khớp.</p>
      <Button variant="secondary" onClick={props.onClear}>
        {props.label ?? 'Bỏ tìm'}
      </Button>
    </div>
  )
}
