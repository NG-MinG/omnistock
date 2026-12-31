import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import type { Buffet, Item, Product, StoreMenu } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { FoodTile, tileKind } from '@/components/food-tile'
import { SearchBox } from '@/components/list-toolbar'
import { formatVnd, partsLabel, searchKey } from '@/lib/format'
import { perUnit } from '@/lib/measure'
import { samplePhoto } from '@/lib/sample-photo'
import { say } from '@/lib/wording'
import { isTaking } from './buffet'

type Props = {
  menu: StoreMenu
  /** Số phần đã chọn của từng món. */
  inCart: ReadonlyMap<string, number>
  onPick: (item: Item) => void
  goodsOnly?: boolean
  /** Vé của bàn: món trong các nhóm này ghi "Trong vé" thay cho giá. */
  buffet?: Buffet
  searchLabel?: string
}

/** Một ô trên lưới: một món, hoặc một sản phẩm gom các biến thể của nó. */
type Tile = { id: string; name: string; photoId: string | null; items: Item[]; product?: Product }

/** Tìm, nhóm và lưới món. Hàng nhiều cỡ, màu chỉ chiếm một ô, bấm vào mới chọn loại. */
export function DishGrid(props: Props) {
  const { menu, inCart, onPick, goodsOnly, buffet, searchLabel = say('Tìm món') } = props
  const [find, setFind] = useState('')
  const [only, setOnly] = useState<string | null>(null)
  const [choosing, setChoosing] = useState<Tile | null>(null)
  const productOf = new Map(menu.products.map((p) => [p.id, p]))
  const key = searchKey(find)
  const all = menu.categories
    .map((c) => ({ ...c, items: c.items.filter((i) => !goodsOnly || !i.needsKitchen) }))
    .filter((c) => c.items.length > 0)
  // Đang tìm thì tìm trong cả thực đơn, không bó trong nhóm đang chọn.
  const categories = all
    .filter((c) => key || !only || c.id === only)
    .map((c) => ({
      ...c,
      tiles: toTiles(
        c.items.filter(
          (i) => searchKey(i.name).includes(key) || i.goods?.barcodes.includes(find.trim()),
        ),
        productOf,
      ),
    }))
    .filter((c) => c.tiles.length > 0)
  // Có ảnh món, hoặc ảnh mẫu cho quá nửa thực đơn, thì ảnh lên đầu ô; không thì ô gọn.
  const items = all.flatMap((c) => c.items)
  const pictured =
    items.some((i) => i.photoId) ||
    items.filter((i) => samplePhoto(i.name)).length * 2 > items.length
  const schedules = [...new Set(items.flatMap((i) => i.schedule ?? []))]
  const covered = (categoryId: string) => !!buffet?.categoryIds.includes(categoryId)
  const taking = !buffet || isTaking(buffet)
  const alike = lookAlikes(categories.flatMap((c) => c.tiles))
  return (
    <section aria-label={say('Chọn món')} className="pt-3 lg:border-r">
      <div className="bleed pad bg-card portrait:max-md:sticky portrait:max-md:top-0 portrait:max-md:z-20 portrait:max-md:-mt-3 portrait:max-md:pt-3">
        <div className="flex pb-2.5">
          <SearchBox
            wide
            label={searchLabel}
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </div>
        {all.length > 1 && (
          <fieldset
            aria-label={say('Nhóm món')}
            className="bleed pad flex min-w-0 gap-1.5 overflow-x-auto pb-3 [scrollbar-width:none]"
          >
            {[{ id: null, name: 'Tất cả' }, ...all].map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={!find && only === c.id}
                onClick={() => {
                  setFind('')
                  setOnly(c.id)
                }}
                className="chip"
              >
                {c.name}
              </button>
            ))}
          </fieldset>
        )}
      </div>
      {schedules.length > 0 && (
        <p className="flex items-center gap-1.5 pb-3 text-sm">
          <CalendarClock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate">Đang áp giá {schedules.join(', ')}</span>
        </p>
      )}
      {categories.length === 0 && (
        <p className="py-6 text-muted-foreground">
          {find ? say('Không có món nào khớp.') : say('Cửa hàng chưa có món nào đang bán.')}
        </p>
      )}
      {categories.map((c) => (
        <section key={c.id} aria-label={c.name} className="pb-5">
          <h2 className="display pb-2.5 text-sm">
            {c.name}
            {covered(c.id) && !taking && (
              <span className="pl-2 font-normal text-muted-foreground text-sm">
                Hết giờ gọi theo vé
              </span>
            )}
            {!c.serving && (
              <span className="pl-2 font-normal text-muted-foreground text-sm">Ngoài giờ bán</span>
            )}
          </h2>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))]">
            {c.tiles.map((tile) => (
              <li key={tile.id}>
                <TileButton
                  tile={tile}
                  pictured={pictured}
                  alike={alike.has(tile.id)}
                  {...(covered(c.id) && { ticket: taking ? 'Trong vé' : 'Hết giờ' })}
                  count={tile.items.reduce((sum, i) => sum + (inCart.get(i.id) ?? 0), 0)}
                  onClick={() => {
                    const [item] = tile.items
                    // Gõ đúng một mã vạch thì đã biết là loại nào.
                    const exact = item?.goods?.barcodes.includes(find.trim())
                    if (tile.product && !exact) setChoosing(tile)
                    else if (item) onPick(item)
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {choosing?.product && (
        <VariantDialog
          product={choosing.product}
          items={menu.categories.flatMap((c) => c.items)}
          onPick={onPick}
          onClose={() => setChoosing(null)}
        />
      )}
    </section>
  )
}

function toTiles(items: Item[], productOf: ReadonlyMap<string, Product>): Tile[] {
  const tiles = new Map<string, Tile>()
  for (const item of items) {
    const product = item.productId ? productOf.get(item.productId) : undefined
    const seen = product && tiles.get(product.id)
    if (seen) seen.items.push(item)
    else {
      const id = product?.id ?? item.id
      const { name } = product ?? item
      tiles.set(id, {
        id,
        name,
        photoId: item.photoId ?? null,
        items: [item],
        ...(product && { product }),
      })
    }
  }
  return [...tiles.values()]
}

function TileButton(props: {
  tile: Tile
  pictured: boolean
  alike: boolean
  /** Món theo vé: chữ đứng thay cho giá. */
  ticket?: string
  count: number
  onClick: () => void
}) {
  const { tile, pictured, alike, ticket, count, onClick } = props
  const soldOut = tile.items.every((i) => i.soldOut)
  const short = !soldOut && tile.items.every((i) => i.soldOut || i.shortOfStock)
  const prices = tile.items.map((i) => i.price)
  const lowest = Math.min(...prices)
  const usual = tile.items.find((i) => i.price === lowest)?.usualPrice ?? lowest
  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={onClick}
      data-picked={count > 0 || undefined}
      title={tile.name}
      className={`group relative flex w-full flex-col overflow-hidden rounded-tile bg-card text-left outline-none transition-[scale,box-shadow,background-color] duration-250 ease-spring lift-1 active:duration-75 enabled:hover:lift-2 focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground disabled:shadow-none data-picked:bg-accent ${pictured ? 'h-45 sm:h-48' : 'h-31'}`}
    >
      <FoodTile
        name={tile.name}
        photoId={tile.photoId}
        quiet={soldOut}
        kind={tileKind(tile.items[0]?.goods)}
        box={
          pictured
            ? 'h-20 w-full transition-[scale] duration-500 ease-out sm:h-24 group-enabled:group-hover:scale-105'
            : 'absolute right-3 bottom-3 size-10 rounded-lg'
        }
      />
      <span
        className={`flex w-full min-h-0 flex-1 flex-col justify-between gap-1 p-3 ${pictured ? 'relative bg-inherit px-3 py-2' : ''}`}
      >
        <span
          className={`min-w-0 max-w-full break-words font-normal text-sm leading-snug ${alike ? 'line-clamp-3 text-sm' : `line-clamp-2 ${pictured ? 'text-sm' : ''}`} ${count > 0 && !pictured ? 'pr-6' : ''}`}
        >
          {tile.name}
        </span>
        <span className={`min-w-0 ${pictured ? '' : 'pr-12'}`}>
          {tile.items[0]?.parts.length ? (
            <span className="block truncate text-muted-foreground text-xs">
              {partsLabel(tile.items[0].parts)}
            </span>
          ) : null}
          <span className={`font-medium tabular-nums ${soldOut ? '' : 'text-primary'}`}>
            {!soldOut && Math.max(...prices) > lowest && (
              <span className="font-normal text-muted-foreground text-xs">từ </span>
            )}
            {ticket && (!soldOut || ticket === 'Hết giờ')
              ? ticket
              : soldOut
                ? 'Hết'
                : `${formatVnd(lowest)}${perUnit(tile.items[0]?.measure)}`}
          </span>
          {tile.product && (
            <span className="float-right text-muted-foreground text-xs leading-[1.375rem]">
              {tile.product.variants.length} loại
            </span>
          )}
          {short && ' '}
          {short && (
            <span className="inline-block rounded-paper bg-warn px-1.5 font-normal text-warn-ink text-xs">
              Kho báo hết
            </span>
          )}
          {!soldOut && !short && usual > lowest && (
            <s className="pl-1.5 text-muted-foreground text-xs tabular-nums">
              <span className="sr-only">giá thường </span>
              {formatVnd(usual)}
            </s>
          )}
        </span>
      </span>
      {count > 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-tile inset-ring-2 inset-ring-primary"
        />
      )}
      {count > 0 && (
        <span
          key={count}
          aria-hidden
          className="tick absolute top-2.5 right-2.5 min-w-7 rounded-full bg-primary px-2 py-0.5 text-center font-medium text-primary-foreground text-sm shadow-md tabular-nums"
        >
          {count}
        </span>
      )}
    </button>
  )
}

/** Chọn từng thuộc tính; loại không bán hoặc đã hết thì nói ngay, không cho thêm. */
function VariantDialog(props: {
  product: Product
  items: Item[]
  onPick: (item: Item) => void
  onClose: () => void
}) {
  const { product, items, onPick, onClose } = props
  const [chosen, setChosen] = useState<string[]>(() => {
    const [single] = product.variants
    return product.variants.length === 1 && single ? single.values : product.axes.map(() => '')
  })
  const missing = product.axes.find((_, i) => !chosen[i])
  const variant = product.variants.find((v) => v.values.every((value, i) => value === chosen[i]))
  const item = items.find((i) => i.id === variant?.itemId)
  const why = missing
    ? `Chọn ${missing.toLowerCase()}`
    : !item
      ? 'Không bán loại này'
      : item.soldOut
        ? 'Loại này đã hết'
        : undefined
  return (
    <ActionDialog
      title={product.name}
      submitLabel={item && !item.soldOut ? `Thêm ${formatVnd(item.price)}` : 'Thêm'}
      onClose={onClose}
      onSubmit={async () => {
        if (!why && item) onPick(item)
        return why
      }}
    >
      {product.axes.map((axis, i) => (
        <ChoiceGrid
          key={axis}
          legend={axis}
          columns={3}
          options={[...new Set(product.variants.map((v) => v.values[i] ?? ''))].map((value) => ({
            value,
            label: value,
          }))}
          value={chosen[i] ?? ''}
          onChange={(value) => setChosen((now) => now.map((old, at) => (at === i ? value : old)))}
        />
      ))}
      {!missing && why && (
        <p role="status" className="font-normal text-warn-ink">
          {why}
        </p>
      )}
    </ActionDialog>
  )
}

/** Các món giống nhau ở đầu tên thì phải thấy cả phần cuối mới phân biệt được. */
function lookAlikes(tiles: Tile[]): Set<string> {
  const byStart = new Map<string, string[]>()
  for (const i of tiles) {
    if (i.name.length <= 24) continue
    const start = i.name.slice(0, 24)
    byStart.set(start, [...(byStart.get(start) ?? []), i.id])
  }
  return new Set([...byStart.values()].filter((ids) => ids.length > 1).flat())
}
