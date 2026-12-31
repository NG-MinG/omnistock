import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardPaste, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { z } from 'zod'
import { listShopTemplates, putShopTemplate, type TemplateView } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Stepper } from '@/components/stepper'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { LINE_OPTIONS, type Line, tradeOf } from '@/features/people/trade-choice'
import { PRESETS, type PresetKey } from '@/lib/presets'
import { sameKey } from '@/lib/table'
import { useVersionedSave } from '@/lib/versioned-save'
import { DishDialog } from './dish-dialog'
import { PasteDishes } from './paste-dishes'
import {
  contentOf,
  countOf,
  dishesOf,
  groupsOf,
  levelsOf,
  MOST,
  numbersOf,
  pasted,
  presetOf,
} from './template'

const schema = z.object({
  name: z.string().trim().min(1, 'Nhập tên mẫu').max(100, 'Tối đa 100 ký tự'),
  line: z.custom<Line>(),
  active: z.boolean(),
  dishes: z
    .array(
      z.object({
        group: z.string(),
        name: z.string(),
        price: z.number().nullable(),
        unit: z.string(),
      }),
    )
    .max(MOST.dishes, `Mỗi mẫu tối đa ${MOST.dishes} món`)
    .refine((all) => groupsOf(all).length <= MOST.groups, `Mỗi mẫu tối đa ${MOST.groups} nhóm`)
    .refine((all) => all.every((d) => d.price !== null), 'Còn món chưa có giá'),
  areas: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Nhập tên khu').max(50, 'Tối đa 50 ký tự'),
        called: z.string().trim().min(1, 'Nhập cách gọi').max(40, 'Tối đa 40 ký tự'),
        count: z.number(),
      }),
    )
    .refine(
      (all) => all.reduce((sum, a) => sum + a.count, 0) <= MOST.tables,
      `Mỗi mẫu tối đa ${MOST.tables} bàn`,
    ),
  levels: z.custom<TemplateView['content']['levels']>(),
})
type Values = z.infer<typeof schema>

const toForm = (t: TemplateView): Values => ({
  name: t.name,
  line: t.line,
  active: t.active,
  dishes: dishesOf(t.content),
  areas: t.content.areas,
  levels: t.content.levels,
})
const EMPTY: Values = { name: '', line: 'GROCERY', active: true, dishes: [], areas: [], levels: [] }

type Props = { id: string; original: TemplateView | null; onClose: () => void }

/** Mẫu quán của đại lý: chỉ dùng lúc mở quán mới (docs/specs/PAR-4). */
export function TemplateEditor({ id, original, onClose }: Props) {
  const queries = useQueryClient()
  const [asking, setAsking] = useState<'paste' | 'dish' | null>(null)
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original ? toForm(original) : EMPTY,
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, TemplateView>({
    form,
    original,
    toForm,
    save: (v, version) => {
      // Bán lẻ không có bàn, bếp: đổi ngành thì bỏ phần không còn thấy trên phiếu.
      const eatery = tradeOf(v.line) !== 'RETAIL'
      return putShopTemplate(id, {
        id,
        version,
        name: v.name,
        line: v.line,
        active: v.active,
        content: contentOf(v.dishes, eatery ? v.areas : [], eatery ? v.levels : []),
      })
    },
    reload: async () => (await listShopTemplates()).find((t) => t.id === id) ?? null,
    describe: (t) =>
      `${t.name}, ${countOf(t.content).dishes} món, ${countOf(t.content).tables} bàn`,
    onSaved: async () => {
      await queries.invalidateQueries()
      toast.add({ type: 'success', title: 'Đã lưu mẫu quán' })
      onClose()
    },
  })
  const { line, active, dishes, levels } = form.watch()
  const eatery = tradeOf(line) !== 'RETAIL'
  const thing = eatery ? 'món' : 'hàng'
  const setDishes = (next: Values['dishes']) =>
    form.setValue('dishes', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
  const preset = presetOf(levels)
  const groups = groupsOf(dishes)
  const paste = (
    <Button type="button" variant="secondary" onClick={() => setAsking('paste')}>
      <ClipboardPaste aria-hidden />
      Dán bảng
    </Button>
  )
  return (
    <>
      <EditorSheet
        title={original ? 'Sửa mẫu quán' : 'Thêm mẫu quán'}
        submitLabel="Lưu mẫu"
        dirty={isDirty}
        saving={isSubmitting}
        notice={notice}
        onSubmit={form.handleSubmit((values) => submit(values))}
        onClose={onClose}
        aside={
          <>
            {eatery && <Areas form={form} />}
            {eatery && (
              <FormSection title="Nhịp làm việc">
                <ChoiceGrid
                  legend="Kiểu quán"
                  options={(Object.keys(PRESETS) as PresetKey[]).map((key) => ({
                    value: key,
                    label: PRESETS[key].label,
                  }))}
                  value={preset}
                  onChange={(key) => form.setValue('levels', levelsOf(key), { shouldDirty: true })}
                />
                {preset && (
                  <p className="text-muted-foreground text-sm" aria-live="polite">
                    {PRESETS[preset].hint}
                  </p>
                )}
              </FormSection>
            )}
            <FormSection>
              <ActiveField
                label="Đang dùng"
                hint="Tắt thì không chọn được khi mở cửa hàng."
                checked={active}
                onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
              />
            </FormSection>
          </>
        }
      >
        <FormSection title="Mẫu">
          <TextField
            form={form}
            name="name"
            label="Tên mẫu"
            placeholder="Cà phê vỉa hè"
            maxLength={100}
            required
          />
          <LabeledField label="Ngành hàng" required>
            {(c) => (
              <PickOne
                {...c}
                options={LINE_OPTIONS}
                value={line}
                onChange={(next) => form.setValue('line', next, { shouldDirty: true })}
              />
            )}
          </LabeledField>
        </FormSection>
        <FormSection
          title={dishes.length > 0 ? `${dishes.length} ${thing}` : `Danh sách ${thing}`}
          action={dishes.length > 0 && <span className="-my-2">{paste}</span>}
        >
          {dishes.length === 0 && (
            <p className="text-muted-foreground text-sm">
              Chép bảng tên và giá trong Excel, hoặc thêm từng {thing}.
            </p>
          )}
          {errors.dishes && (
            <FieldError>{errors.dishes.root?.message ?? errors.dishes.message}</FieldError>
          )}
          {groups.map((g) => (
            <section key={sameKey(g.name)} aria-label={g.name}>
              <h4 className="line-clamp-2 break-words font-medium text-muted-foreground text-sm">
                {g.name}
              </h4>
              <ul className="divide-y">
                {g.dishes.map((dish) => (
                  <li
                    key={sameKey(dish.name)}
                    className="grid grid-cols-[minmax(0,1fr)_8.5rem_auto] items-center gap-2 py-2"
                  >
                    <span className="min-w-0">
                      <span className="line-clamp-2 break-words font-normal" title={dish.name}>
                        {dish.name}
                      </span>
                      {dish.unit && (
                        <span className="block truncate text-muted-foreground text-xs">
                          {dish.unit}
                        </span>
                      )}
                    </span>
                    <MoneyInput
                      aria-label={`Giá của ${dish.name}`}
                      aria-invalid={form.formState.isSubmitted && dish.price === null}
                      value={dish.price}
                      onChange={(price) =>
                        setDishes(dishes.map((d) => (d === dish ? { ...d, price } : d)))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Bỏ ${dish.name}`}
                      onClick={() => setDishes(dishes.filter((d) => d !== dish))}
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="flex flex-wrap gap-2">
            {dishes.length === 0 && paste}
            <Button type="button" variant="ghost" onClick={() => setAsking('dish')}>
              <Plus aria-hidden />
              Thêm {thing}
            </Button>
          </div>
        </FormSection>
      </EditorSheet>
      {asking === 'paste' && (
        <PasteDishes
          retail={!eatery}
          onAdd={(rows) => setDishes(pasted(dishes, rows))}
          onClose={() => setAsking(null)}
        />
      )}
      {asking === 'dish' && (
        <DishDialog
          thing={thing}
          groups={groups.map((g) => g.name)}
          taken={(name) => dishes.some((d) => sameKey(d.name) === sameKey(name))}
          onAdd={(dish) => setDishes([...dishes, dish])}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  )
}

function Areas({ form }: { form: ReturnType<typeof useForm<Values>> }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'areas' })
  const areas = form.watch('areas')
  const numbers = numbersOf(areas)
  const { errors } = form.formState
  const problem = errors.areas?.root?.message ?? errors.areas?.message
  return (
    <FormSection title="Bàn, phòng">
      {fields.map((field, i) => (
        <div key={field.id} className="grid gap-2 border-b pb-4">
          <div className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-start gap-2">
            <LabeledField label="Khu" error={errors.areas?.[i]?.name?.message}>
              {(c) => (
                <Input
                  placeholder="Tầng trệt"
                  {...c}
                  maxLength={50}
                  autoComplete="off"
                  {...form.register(`areas.${i}.name`)}
                />
              )}
            </LabeledField>
            <LabeledField label="Gọi là" error={errors.areas?.[i]?.called?.message}>
              {(c) => (
                <Input
                  placeholder="Bàn"
                  {...c}
                  maxLength={40}
                  autoComplete="off"
                  {...form.register(`areas.${i}.called`)}
                />
              )}
            </LabeledField>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="mt-7"
              aria-label={`Bỏ khu ${areas[i]?.name || i + 1}`}
              onClick={() => remove(i)}
            >
              <X aria-hidden />
            </Button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-muted-foreground text-sm tabular-nums">
              {numbers[i]}
            </span>
            <Stepper
              name={`số bàn khu ${areas[i]?.name || i + 1}`}
              label={`Số bàn khu ${areas[i]?.name || i + 1}`}
              value={areas[i]?.count ?? 1}
              max={MOST.tables}
              onChange={(count) =>
                form.setValue(`areas.${i}.count`, count, {
                  shouldDirty: true,
                  shouldValidate: form.formState.isSubmitted,
                })
              }
            />
          </div>
        </div>
      ))}
      {problem && <FieldError>{problem}</FieldError>}
      {fields.length < MOST.areas && (
        <Button
          type="button"
          variant="ghost"
          className="justify-self-start"
          onClick={() =>
            append({
              name: '',
              called: form.getValues('line') === 'KARAOKE' ? 'Phòng' : 'Bàn',
              count: 10,
            })
          }
        >
          <Plus aria-hidden />
          Thêm khu
        </Button>
      )}
    </FormSection>
  )
}
