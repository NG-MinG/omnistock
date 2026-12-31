import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { listPriceGroups, type Menu, type PriceGroupView, putPriceGroup } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FoodTile, tileKind } from '@/components/food-tile'
import { FormSection } from '@/components/form-section'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'
import { perUnit } from '@/lib/measure'
import { useVersionedSave } from '@/lib/versioned-save'
import { say } from '@/lib/wording'

const MOST_PERCENT = 50
const MOST_ITEMS = 500

const schema = z.object({
  name: z.string().trim().min(1, 'Nhập tên nhóm').max(40, 'Tối đa 40 ký tự'),
  percent: z.string().refine((typed) => Number(typed) <= MOST_PERCENT, `Từ 0 tới ${MOST_PERCENT}`),
  prices: z.array(z.object({ itemId: z.string(), price: z.number('Nhập giá').nullable() })),
  active: z.boolean(),
})
type Values = z.infer<typeof schema>

const toForm = (g: PriceGroupView): Values => ({
  name: g.name,
  percent: g.percent > 0 ? `${g.percent}` : '',
  prices: g.prices.map(({ itemId, price }) => ({ itemId, price })),
  active: g.active,
})

type Props = {
  id: string
  original: PriceGroupView | null
  menu: Menu
  onClose: () => void
}

export function PriceGroupEditor({ id, original, menu, onClose }: Props) {
  const queries = useQueryClient()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : { name: '', percent: '', prices: [], active: true },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, PriceGroupView>({
    form,
    original,
    toForm,
    save: (v, version) =>
      putPriceGroup(id, {
        id,
        version,
        name: v.name,
        percent: Number(v.percent),
        // Dòng chọn món mà chưa ghi giá thì coi như theo mức chung.
        prices: v.prices.flatMap(({ itemId, price }) =>
          price === null ? [] : [{ itemId, price }],
        ),
        active: v.active,
      }),
    reload: async () => (await listPriceGroups()).find((g) => g.id === id) ?? null,
    describe: (g) =>
      `${g.name}, giảm ${g.percent}%, ${g.prices.length} giá riêng, ${g.active ? 'đang bật' : 'đang tắt'}`,
    onSaved: async () => {
      await queries.invalidateQueries()
      toast.add({ type: 'success', title: 'Đã lưu nhóm giá' })
      onClose()
    },
  })
  const { percent, prices, active } = form.watch()
  const change = (next: Values['prices']) => form.setValue('prices', next, { shouldDirty: true })
  const byId = new Map(menu.items.map((i) => [i.id, i]))
  const chosen = new Set(prices.map((p) => p.itemId))
  const byPercent = (price: number) => Math.floor((price * (100 - Number(percent))) / 100)
  return (
    <EditorSheet
      title={original ? 'Sửa nhóm giá' : 'Thêm nhóm giá'}
      submitLabel="Lưu nhóm"
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
      aside={
        <FormSection>
          <ActiveField
            label="Đang bật"
            hint="Tắt thì khách trong nhóm về giá thường ngay."
            checked={active}
            onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
          />
        </FormSection>
      }
    >
      <FormSection title="Nhóm khách">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-3">
          <LabeledField
            label="Tên nhóm"
            required
            hint="Khách thấy tên này trên phiếu"
            error={errors.name?.message}
          >
            {(c) => (
              <Input placeholder="Thợ" {...c} autoComplete="off" {...form.register('name')} />
            )}
          </LabeledField>
          <LabeledField label="Giảm chung" error={errors.percent?.message}>
            {(c) => (
              <UnitInput
                placeholder="0"
                {...c}
                unit="%"
                width="w-full!"
                inputMode="numeric"
                maxLength={2}
                {...form.register('percent', {
                  setValueAs: (typed: string) => typed.replace(/\D/g, ''),
                })}
              />
            )}
          </LabeledField>
        </div>
      </FormSection>
      <FormSection title={say('Món có giá riêng')}>
        {prices.length > 0 && (
          <ul className="divide-y">
            {prices.map(({ itemId, price }) => {
              const item = byId.get(itemId)
              const name = item?.name ?? '?'
              return (
                <li
                  key={itemId}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_10rem_auto]"
                >
                  <FoodTile
                    kind={tileKind(item?.goods)}
                    size="sm"
                    name={name}
                    photoId={item?.photoId}
                  />
                  <span className="min-w-0">
                    <ItemName className="font-normal" name={name} />
                    {item && (
                      <span className="block text-muted-foreground text-xs tabular-nums">
                        Giá thường {formatVnd(item.price)}
                        {perUnit(item.measure)}
                      </span>
                    )}
                  </span>
                  <span className="max-sm:order-1 max-sm:col-span-3">
                    <MoneyInput
                      aria-label={`Giá của ${name}`}
                      placeholder={item ? `${byPercent(item.price)}` : ''}
                      step={1000}
                      value={price}
                      onChange={(next) =>
                        change(
                          prices.map((p) => (p.itemId === itemId ? { itemId, price: next } : p)),
                        )
                      }
                    />
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Bỏ ${name}`}
                    onClick={() => change(prices.filter((p) => p.itemId !== itemId))}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
        {prices.length < MOST_ITEMS && (
          <LabeledField label={say('Thêm món')}>
            {(c) => (
              <PickOne
                {...c}
                value=""
                placeholder={say('Chọn món')}
                onChange={(itemId) => change([...prices, { itemId, price: null }])}
                options={menu.categories.flatMap((g) =>
                  menu.items
                    .filter((i) => i.active && i.categoryId === g.id && !chosen.has(i.id))
                    .map((i) => ({
                      value: i.id,
                      label: i.name,
                      detail: formatVnd(i.price),
                      group: g.name,
                    })),
                )}
              />
            )}
          </LabeledField>
        )}
      </FormSection>
    </EditorSheet>
  )
}
