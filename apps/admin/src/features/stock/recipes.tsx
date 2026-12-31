import { foodIcon } from '@omnistock/shared/food-icon'
import { useQueryClient } from '@tanstack/react-query'
import { CircleDashed, Package, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import {
  type Ingredient,
  type ItemMeasure,
  putRecipe,
  type RecipeView,
  type RecipeViewTarget,
  type StockLevelView,
  useGetMenu,
  useListRecipes,
} from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FoodTile } from '@/components/food-tile'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoneyInput } from '@/components/money-input'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PagedGroups } from '@/components/pager'
import { Problem } from '@/components/problem'
import { RowAction } from '@/components/row-action'
import { Section } from '@/components/section'
import { formatVnd, searchKey } from '@/lib/format'
import { MEASURES } from '@/lib/measure'
import { formatQuantity } from '@/lib/quantity'
import { useSaving } from '@/lib/use-saving'
import { say } from '@/lib/wording'
import { QuantityList, useQuantityList } from './quantity-list'

type Dish = {
  id: string
  name: string
  target: RecipeViewTarget
  photoId?: string | null | undefined
  /** Kho tự trừ theo các món bên trong; định lượng riêng chỉ để khai thêm hộp, túi. */
  combo?: boolean
  /** Món cân: lượng khai là cho một kg, mét, lít. */
  measure?: ItemMeasure
}

/** Mỗi phần món, mỗi tùy chọn tốn bao nhiêu nguyên liệu. Dùng chung cho mọi cửa hàng. */
export function Recipes({ stock }: { stock: StockLevelView[] }) {
  const menu = useGetMenu()
  const recipes = useListRecipes()
  const [editing, setEditing] = useState<Dish | null>(null)
  const [find, setFind] = useState('')
  const [show, setShow] = useState<'ALL' | 'EMPTY'>('ALL')
  if (menu.isPending || recipes.isPending) return <LoadingPage shape="rows" />
  const failed = [menu, recipes].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  const byId = new Map(recipes.data?.map((r) => [r.id, r]))
  const itemById = new Map(stock.map((i) => [i.id, i]))
  const groups = [
    ...(menu.data?.categories ?? []).map((c) => ({
      id: c.id,
      title: c.name,
      dishes: (menu.data?.items ?? [])
        // Hàng hóa tự có định lượng một đổi một.
        .filter((i) => i.categoryId === c.id && i.active && !i.goods)
        .map(
          (i): Dish => ({
            id: i.id,
            name: i.name,
            target: 'ITEM',
            photoId: i.photoId,
            combo: !!i.parts?.length,
            measure: i.measure ?? null,
          }),
        ),
    })),
    ...(menu.data?.optionGroups ?? []).map((g) => ({
      id: g.id,
      title: `Tùy chọn: ${g.name}`,
      dishes: g.options.map((o): Dish => ({ id: o.id, name: o.name, target: 'OPTION' })),
    })),
  ].filter((g) => g.dishes.length > 0)
  if (groups.length === 0) {
    return <p className="py-8 text-muted-foreground">{say('Thêm món vào thực đơn trước.')}</p>
  }
  const linked = (d: Dish) => d.combo || (byId.get(d.id)?.lines.length ?? 0) > 0
  const items = groups.flatMap((g) => g.dishes)
  // Tùy chọn không tốn thêm nguyên liệu là chuyện thường, nên chỉ nhắc món.
  const missing = (d: Dish) => d.target === 'ITEM' && !linked(d)
  const shown = groups
    .map((g) => ({
      ...g,
      done: g.dishes.filter(linked).length,
      count: g.dishes.length,
      rows: g.dishes.filter(
        (d) => searchKey(d.name).includes(searchKey(find)) && (show === 'ALL' || missing(d)),
      ),
    }))
    .filter((g) => g.rows.length > 0)
  return (
    <>
      <ListToolbar
        total={items.length}
        search={{ label: say('Tìm món'), value: find, onChange: setFind }}
        filters={[
          { key: 'ALL', label: 'Tất cả', count: items.length },
          {
            key: 'EMPTY',
            label: 'Chưa trừ kho',
            icon: CircleDashed,
            count: items.filter(missing).length,
          },
        ]}
        filter={show}
        onFilter={setShow}
      />
      {shown.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
          }}
        />
      )}
      <PagedGroups groups={shown} label={say('món')} filter={`${show}|${find}`}>
        {(groups) =>
          groups.map((g) => (
            <Section
              key={g.id}
              title={g.title}
              action={
                <span className="flex items-center gap-2.5 text-muted-foreground tabular-nums">
                  <progress
                    aria-hidden
                    className="bar w-16! sm:w-24!"
                    max={g.count}
                    value={g.done}
                  />
                  <span className="whitespace-nowrap">
                    {g.done}/{g.count}
                    <span className="sr-only">{say(' món đã trừ kho')}</span>
                  </span>
                </span>
              }
            >
              <ul className="grid grid-cols-1 gap-x-10 xl:grid-cols-2">
                {g.rows.map((dish) => {
                  const lines = byId.get(dish.id)?.lines ?? []
                  return (
                    <li key={dish.id} className="border-t">
                      <button
                        type="button"
                        className="group -mx-2 flex min-h-15 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
                        onClick={() => setEditing(dish)}
                      >
                        <FoodTile
                          name={dish.name}
                          photoId={dish.photoId}
                          quiet={lines.length === 0}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 break-words font-normal" title={dish.name}>
                            {dish.name}
                          </span>
                          {dish.combo && lines.length === 0 && (
                            <span className="block text-muted-foreground text-xs">
                              {say('Trừ theo món trong combo')}
                            </span>
                          )}
                          {lines.length > 0 && (
                            <span className="flex gap-1.5 overflow-hidden pt-1">
                              {lines.slice(0, 2).map((l) => (
                                <Used
                                  key={l.stockItemId}
                                  line={l}
                                  item={itemById.get(l.stockItemId)}
                                />
                              ))}
                              {lines.length > 2 && (
                                <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                                  +{lines.length - 2}
                                  <span className="sr-only">{say(' nguyên liệu khác')}</span>
                                </span>
                              )}
                            </span>
                          )}
                        </span>
                        {lines.length > 0 ? (
                          <RowAction icon={Pencil}>Sửa</RowAction>
                        ) : (
                          <RowAction icon={Plus}>Thêm</RowAction>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Section>
          ))
        }
      </PagedGroups>
      {editing && (
        <RecipeEditor
          dish={editing}
          recipe={byId.get(editing.id)}
          stock={stock}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function Used({ line, item }: { line: Ingredient; item: StockLevelView | undefined }) {
  const Icon = foodIcon(item?.name ?? '') ?? Package
  return (
    <span
      title={item?.name}
      className="inline-flex min-w-0 items-center gap-1.5 rounded-paper bg-secondary px-2 py-0.5 text-secondary-foreground text-xs"
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="max-w-24 truncate sm:max-w-40">{item?.name ?? '?'}</span>{' '}
      <span className="shrink-0 font-medium tabular-nums">
        {formatQuantity(line.quantity, item?.unit ?? '')}
      </span>
    </span>
  )
}

/** Trống khi còn nguyên liệu chưa ghi giá lần nào. */
function estimate(lines: Ingredient[], stock: StockLevelView[], other: number) {
  if (lines.length === 0) return null
  let thousandths = 0
  for (const l of lines) {
    const unitCost = stock.find((i) => i.id === l.stockItemId)?.unitCost
    if (unitCost == null) return null
    thousandths += l.quantity * unitCost
  }
  return Math.round(thousandths / 1000) + other
}

function RecipeEditor(props: {
  dish: Dish
  recipe: RecipeView | undefined
  stock: StockLevelView[]
  onClose: () => void
}) {
  const { dish, recipe, onClose } = props
  const one = dish.measure ? `một ${MEASURES[dish.measure].unit}` : 'một phần'
  const queries = useQueryClient()
  // Bản đang sửa lấy lúc mở phiếu; người khác lưu trước thì máy chủ từ chối, không ghi đè.
  const [version] = useState(recipe?.version ?? null)
  const used = new Set(recipe?.lines.map((l) => l.stockItemId))
  const list = useQuantityList({
    items: props.stock
      .filter((i) => i.active || used.has(i.id))
      .sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id))),
    initial: recipe?.lines ?? [],
    small: true,
  })
  const [other, setOther] = useState<number | null>(recipe?.otherCost || null)
  const cost = estimate(list.read().lines, props.stock, other ?? 0)
  const { saving, problem, submit } = useSaving(async () => {
    const { lines, wrong } = list.read()
    if (wrong.length > 0) return `Xem lại số lượng: ${wrong.join(', ')}`
    await putRecipe(dish.id, { target: dish.target, lines, version, otherCost: other ?? 0 })
    await queries.invalidateQueries()
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title={dish.name}
      description={
        dish.combo
          ? say('Món trong combo tự trừ. Ở đây chỉ khai thêm hộp, túi.')
          : dish.target === 'ITEM'
            ? `Lượng dùng cho ${one}.`
            : 'Lượng dùng thêm khi khách chọn.'
      }
      submitLabel="Lưu định lượng"
      dirty={list.dirty || (other ?? 0) !== (recipe?.otherCost ?? 0)}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      {list.items.length === 0 ? (
        <p className="p-5 text-muted-foreground">{say('Thêm nguyên liệu ở mục Tồn kho trước.')}</p>
      ) : (
        <>
          <FormSection>
            <QuantityList list={list} />
          </FormSection>
          {dish.target === 'ITEM' && (
            <FormSection>
              <LabeledField
                label={dish.measure ? `Chi phí nhỏ cho ${one}` : 'Chi phí nhỏ mỗi phần'}
                hint={
                  cost === null || dish.combo
                    ? 'Rau thơm, ga, hộp.'
                    : `Giá vốn ước tính ${formatVnd(cost)} cho ${one}`
                }
              >
                {(c) => (
                  <MoneyInput
                    placeholder="Gia vị, ga, hộp…"
                    step={500}
                    {...c}
                    value={other}
                    onChange={setOther}
                  />
                )}
              </LabeledField>
            </FormSection>
          )}
        </>
      )}
    </EditorSheet>
  )
}
