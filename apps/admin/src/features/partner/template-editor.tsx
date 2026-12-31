import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardPaste, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { listShopTemplates, putShopTemplate, type TemplateView } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { toast } from '@/components/ui/toast'
import { LINE_OPTIONS, type Line } from '@/features/people/trade-choice'
import { PRESETS, type PresetKey } from '@/lib/presets'
import { sameKey } from '@/lib/table'
import { useVersionedSave } from '@/lib/versioned-save'
import { ItemDialog } from './item-dialog'
import { PasteItems } from './paste-items'
import { contentOf, countOf, groupsOf, itemsOf, levelsOf, MOST, pasted, presetOf } from './template'

const schema = z.object({
  name: z.string().trim().min(1, 'Nhập tên mẫu').max(100, 'Tối đa 100 ký tự'),
  line: z.custom<Line>(),
  active: z.boolean(),
  items: z
    .array(
      z.object({
        group: z.string(),
        name: z.string(),
        price: z.number().nullable(),
        unit: z.string(),
      }),
    )
    .max(MOST.items, `Mỗi mẫu tối đa ${MOST.items} mặt hàng`)
    .refine((all) => groupsOf(all).length <= MOST.groups, `Mỗi mẫu tối đa ${MOST.groups} nhóm`)
    .refine((all) => all.every((d) => d.price !== null), 'Còn hàng chưa có giá'),
  levels: z.custom<TemplateView['content']['levels']>(),
})
type Values = z.infer<typeof schema>

const toForm = (t: TemplateView): Values => ({
  name: t.name,
  line: t.line,
  active: t.active,
  items: itemsOf(t.content),
  levels: t.content.levels,
})
const EMPTY: Values = { name: '', line: 'GROCERY', active: true, items: [], levels: [] }

type Props = { id: string; original: TemplateView | null; onClose: () => void }

/** Mẫu cửa hàng của đại lý: chỉ dùng lúc mở cửa hàng mới (docs/specs/PAR-4). */
export function TemplateEditor({ id, original, onClose }: Props) {
  const queries = useQueryClient()
  const [asking, setAsking] = useState<'paste' | 'item' | null>(null)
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
    save: (v, version) =>
      putShopTemplate(id, {
        id,
        version,
        name: v.name,
        line: v.line,
        active: v.active,
        content: contentOf(v.items, v.levels),
      }),
    reload: async () => (await listShopTemplates()).find((t) => t.id === id) ?? null,
    describe: (t) => `${t.name}, ${countOf(t.content)} mặt hàng`,
    onSaved: async () => {
      await queries.invalidateQueries()
      toast.add({ type: 'success', title: 'Đã lưu mẫu cửa hàng' })
      onClose()
    },
  })
  const { line, active, items, levels } = form.watch()
  const setItems = (next: Values['items']) =>
    form.setValue('items', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
  const preset = presetOf(levels)
  const groups = groupsOf(items)
  const paste = (
    <Button type="button" variant="secondary" onClick={() => setAsking('paste')}>
      <ClipboardPaste aria-hidden />
      Dán bảng
    </Button>
  )
  return (
    <>
      <EditorSheet
        title={original ? 'Sửa mẫu cửa hàng' : 'Thêm mẫu cửa hàng'}
        submitLabel="Lưu mẫu"
        dirty={isDirty}
        saving={isSubmitting}
        notice={notice}
        onSubmit={form.handleSubmit((values) => submit(values))}
        onClose={onClose}
        aside={
          <>
            <FormSection title="Nhịp làm việc">
              <ChoiceGrid
                legend="Kiểu cửa hàng"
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
            placeholder="Tạp hóa khu phố"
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
          title={items.length > 0 ? `${items.length} mặt hàng` : `Danh sách mặt hàng`}
          action={items.length > 0 && <span className="-my-2">{paste}</span>}
        >
          {items.length === 0 && (
            <p className="text-muted-foreground text-sm">
              Chép bảng tên và giá trong Excel, hoặc thêm từng mặt hàng.
            </p>
          )}
          {errors.items && (
            <FieldError>{errors.items.root?.message ?? errors.items.message}</FieldError>
          )}
          {groups.map((g) => (
            <section key={sameKey(g.name)} aria-label={g.name}>
              <h4 className="line-clamp-2 break-words font-medium text-muted-foreground text-sm">
                {g.name}
              </h4>
              <ul className="divide-y">
                {g.items.map((item) => (
                  <li
                    key={sameKey(item.name)}
                    className="grid grid-cols-[minmax(0,1fr)_8.5rem_auto] items-center gap-2 py-2"
                  >
                    <span className="min-w-0">
                      <span className="line-clamp-2 break-words font-normal" title={item.name}>
                        {item.name}
                      </span>
                      {item.unit && (
                        <span className="block truncate text-muted-foreground text-xs">
                          {item.unit}
                        </span>
                      )}
                    </span>
                    <MoneyInput
                      aria-label={`Giá của ${item.name}`}
                      aria-invalid={form.formState.isSubmitted && item.price === null}
                      value={item.price}
                      onChange={(price) =>
                        setItems(items.map((d) => (d === item ? { ...d, price } : d)))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Bỏ ${item.name}`}
                      onClick={() => setItems(items.filter((d) => d !== item))}
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="flex flex-wrap gap-2">
            {items.length === 0 && paste}
            <Button type="button" variant="ghost" onClick={() => setAsking('item')}>
              <Plus aria-hidden />
              Thêm mặt hàng
            </Button>
          </div>
        </FormSection>
      </EditorSheet>
      {asking === 'paste' && (
        <PasteItems
          onAdd={(rows) => setItems(pasted(items, rows))}
          onClose={() => setAsking(null)}
        />
      )}
      {asking === 'item' && (
        <ItemDialog
          groups={groups.map((g) => g.name)}
          taken={(name) => items.some((d) => sameKey(d.name) === sameKey(name))}
          onAdd={(item) => setItems([...items, item])}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  )
}
