import { searchKey } from '@omnistock/shared/format'
import { CalendarClock, Clock, Info, Plus, Search, SearchX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Photo } from '@/components/photo'
import { Price } from '@/components/price'
import { Stepper } from '@/components/stepper'
import { MAX_QUANTITY } from './limits'
import type { TableItem, TableMenu } from './table-menu'
import { nounOf } from './words'

type Props = {
  menu: TableMenu
  /** Số phần đã chọn của từng món. */
  picked: Map<string, number>
  /** Khoản sẽ cộng thêm ngoài tiền món, ví dụ "phí dịch vụ 5%". */
  extras: string
  /** Mở trang chi tiết của món. */
  onOpen: (item: TableItem) => void
  /** Thêm hoặc bớt một phần ngay trên thẻ. */
  /** Trống: quán không nhận gọi món từ điện thoại, khách chỉ xem. */
  onCount: ((item: TableItem, count: number) => void) | undefined
}

export function MenuList({ menu, picked, extras, onOpen, onCount }: Props) {
  const [find, setFind] = useState('')
  const noun = nounOf(menu)
  const key = searchKey(find)
  const said = new Set<string>()
  const categories = menu.categories
    .map((c) => ({ ...c, items: c.items.filter((i) => searchKey(i.name).includes(key)) }))
    .filter((c) => c.items.length > 0)
    .map((c) => {
      // Mỗi lịch giá nói một lần, ở nhóm đầu tiên có món theo lịch đó.
      const schedules = [...new Set(c.items.flatMap((i) => i.schedule ?? []))].filter(
        (name) => !said.has(name),
      )
      for (const name of schedules) said.add(name)
      return { ...c, schedules }
    })
  const grouped = menu.categories.filter((c) => c.items.length > 0).length > 1
  return (
    <>
      {/* Dính trên cùng, nên đang ở cuối thực đơn vẫn tìm được. Điện thoại: ô tìm thu thành nút, chạm vào thì mở hết hàng. */}
      <div className="group/tools -mx-4 -mt-3 sticky top-0 z-10 flex gap-2 bg-background px-4 py-2">
        <div
          className={`relative shrink-0 ${grouped && !find ? 'shut w-11 focus-within:w-full md:w-44 md:focus-within:w-44' : 'w-full'}`}
        >
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label={`Tìm ${noun}`}
            placeholder={`Tìm ${noun}`}
            value={find}
            onChange={(e) => setFind(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-input bg-card pr-3 pl-10 max-md:[.shut_&]:not-focus:pr-0"
          />
        </div>
        {!find && grouped && <CategoryBar categories={categories} noun={noun} />}
      </div>
      {extras && (
        <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
          <Info aria-hidden className="mt-px size-4 shrink-0" />
          <span>Giá chưa gồm {extras}.</span>
        </p>
      )}
      {categories.length === 0 && (
        <div className="grid justify-items-center gap-3 py-14 text-muted-foreground">
          <SearchX aria-hidden className="size-9 text-primary" strokeWidth={1.5} />
          <p>{find ? `Không có ${noun} nào khớp.` : `Chưa có ${noun} nào đang bán.`}</p>
        </div>
      )}
      {categories.map((c) => {
        // Nhóm có ảnh thì khoe ảnh; nhóm chưa có ảnh nào thì xếp gọn cho khỏi trống.
        const pictured = c.items.some((i) => i.photoId)
        return (
          <section
            key={c.id}
            id={c.id}
            aria-label={c.name}
            className="scroll-mt-14 pt-3 not-first-of-type:pt-6"
          >
            <div className="flex items-center gap-3 pb-2.5">
              <h2 className="display flex min-w-0 flex-wrap items-center gap-x-3 text-lg">
                {c.name}
                {c.locked && (
                  <span className="font-normal text-muted-foreground text-sm">{c.locked}</span>
                )}
                {c.hours && !c.locked && (
                  <span
                    className={`flex items-center gap-1.5 font-normal text-sm ${c.serving ? 'text-muted-foreground' : 'text-warn-ink'}`}
                  >
                    <Clock aria-hidden className="size-4" />
                    <span>
                      {c.serving ? 'Bán' : 'Chưa tới giờ, bán'} {c.hours}
                    </span>
                  </span>
                )}
              </h2>
              {c.schedules.length > 0 && (
                <p className="ml-auto flex min-w-24 max-w-[60%] items-center gap-1.5 font-normal text-primary text-sm">
                  <CalendarClock aria-hidden className="size-4 shrink-0" />
                  <span className="min-w-0 truncate">{c.schedules.join(', ')}</span>
                </p>
              )}
            </div>
            <ul
              className={`grid gap-3 ${pictured ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}
            >
              {c.items.map((item) => (
                <Dish
                  key={item.id}
                  item={item}
                  tenantId={menu.tenantId}
                  card={pictured}
                  serving={c.serving || !!c.locked}
                  quantity={picked.get(item.id) ?? 0}
                  onOpen={() => onOpen(item)}
                  onCount={c.locked ? undefined : onCount && ((count) => onCount(item, count))}
                />
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}

type DishProps = {
  item: TableItem
  tenantId: string
  /** Thẻ có ảnh lớn; không thì một hàng gọn. */
  card: boolean
  serving: boolean
  quantity: number
  onOpen: () => void
  onCount: ((count: number) => void) | undefined
}

/** Chạm vào món để xem kỹ, chạm dấu cộng để thêm ngay. */
function Dish({ item, tenantId, card, serving, quantity, onOpen, onCount }: DishProps) {
  const off = item.soldOut || !serving
  const about = item.parts.join(', ') || item.description
  return (
    <li
      className={`relative min-w-0 rounded-tile ${off ? 'bg-secondary text-muted-foreground' : 'bg-card lift-1'} ${quantity > 0 ? 'outline-2 outline-primary -outline-offset-2' : ''} ${card ? 'flex flex-col' : 'flex items-center gap-3 p-3'}`}
    >
      <Photo
        tenantId={tenantId}
        photoId={item.photoId}
        size="small"
        name={item.name}
        className={`${card ? 'aspect-[4/3] w-full rounded-t-tile [span&]:pb-9' : 'size-14 shrink-0 rounded-lg'} ${off ? 'opacity-60 grayscale' : ''}`}
      />
      <div className={`min-w-0 flex-1 ${card ? 'flex flex-col px-3 pt-2.5 pb-3' : ''}`}>
        <button
          type="button"
          disabled={off}
          onClick={onOpen}
          className="block w-full text-left font-medium leading-snug after:absolute after:inset-0 after:rounded-tile"
        >
          <span className="line-clamp-2">{item.name}</span>
        </button>
        {about && <p className="line-clamp-1 text-muted-foreground text-sm">{about}</p>}
        <p
          className={`font-medium tabular-nums ${card ? 'mt-auto pt-1' : 'pt-0.5'} ${off ? '' : 'text-primary'}`}
        >
          {item.soldOut ? item.goods ? 'Hết hàng' : 'Hết món' : <Price item={item} />}
        </p>
      </div>
      {!off && onCount && (
        <div className={card ? 'absolute top-0 right-0 z-1 aspect-[4/3] w-full' : 'relative z-1'}>
          <div className={card ? 'absolute right-2 bottom-2' : ''}>
            {quantity > 0 ? (
              <Stepper
                name={item.name}
                quantity={quantity}
                max={MAX_QUANTITY}
                onChange={onCount}
                raised={card}
                lazy
              />
            ) : (
              <button
                type="button"
                aria-label={`Thêm ${item.name}`}
                onClick={() => onCount(1)}
                className={`grid size-11 place-items-center rounded-full text-primary ${card ? 'bg-card lift-2' : 'bg-tint'}`}
              >
                <Plus aria-hidden className="size-5.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

/** Hàng nhóm món dính trên cùng; tự cuộn tới nhóm khách đang xem. */
function CategoryBar(props: { categories: { id: string; name: string }[]; noun: string }) {
  const { categories, noun } = props
  const current = useCurrent(categories.map((c) => c.id).join())
  const strip = useRef<HTMLFieldSetElement>(null)
  useEffect(() => {
    const chip = strip.current?.querySelector<HTMLElement>('[aria-current]')
    if (current && chip) strip.current?.scrollTo({ left: chip.offsetLeft - 16, behavior: 'smooth' })
  }, [current])
  return (
    <fieldset
      ref={strip}
      aria-label={`Nhóm ${noun}`}
      className="relative -my-1 -mr-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1 pr-4 pl-1 [scrollbar-width:none] max-md:group-has-[input:focus]/tools:hidden"
    >
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => document.getElementById(c.id)?.scrollIntoView()}
          aria-current={c.id === current || undefined}
          className="chip"
        >
          {c.name}
        </button>
      ))}
    </fieldset>
  )
}

/** Nhóm đang nằm ngay dưới thanh lọc, để khách biết mình đang ở đâu trong thực đơn dài. */
function useCurrent(ids: string) {
  const [current, setCurrent] = useState<string>()
  useEffect(() => {
    const watch = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((e) => e.isIntersecting)
        if (seen) setCurrent(seen.target.id)
      },
      // Chỉ xét một dải hẹp dưới thanh dính.
      { rootMargin: '-80px 0px -75% 0px' },
    )
    for (const id of ids.split(',')) {
      const section = document.getElementById(id)
      if (section) watch.observe(section)
    }
    return () => watch.disconnect()
  }, [ids])
  return current
}
