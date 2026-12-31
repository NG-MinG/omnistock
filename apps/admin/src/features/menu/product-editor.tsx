import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { type Menu, type ProductView, putProduct } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { BarcodeInput } from '@/components/barcode-input'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PhotoField, usePickedPhoto } from '@/components/photo-field'
import { PickOne } from '@/components/pick-one'
import { SuggestInput } from '@/components/suggest-input'
import { TagsInput } from '@/components/tags-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/toast'
import { codesProblem, splitCodes } from '@/lib/barcode'
import { formatDigits, formatVnd } from '@/lib/format'
import { useVersionedSave } from '@/lib/versioned-save'
import { useTenant } from '@/session/tenant'
import { ChannelsField, useItemChannels } from './channels-field'
import { AXES, codesIn, UNITS } from './goods'
import { price } from './item-editor'
import { useMenuCache } from './menu-cache'
import { TierFields } from './tier-fields'
import { type TierDraft, tiersProblem, toDrafts, toTiers } from './tiers'
import {
  type AxisDraft,
  type Drafts,
  type Row,
  readProduct,
  rowsOf,
  toVariants,
  withDrafts,
} from './variants'
import { WarrantyField } from './warranty-field'

const MAX_AXES = 3
const MAX_VARIANTS = 100

const schema = z.object({
  name: z.string().trim().min(1, 'Nhập tên hàng').max(100, 'Tối đa 100 ký tự'),
  categoryId: z.string().min(1, 'Chọn nhóm'),
  unit: z.string().trim().min(1, 'Nhập đơn vị').max(20, 'Tối đa 20 ký tự'),
  price,
  description: z.string(),
  position: z.number(),
  active: z.boolean(),
  photoId: z.string().nullable(),
  axes: z.custom<AxisDraft[]>(),
  drafts: z.custom<Drafts>(),
  tiers: z.custom<TierDraft[]>(),
  warrantyMonths: z.number().nullable(),
})
type Values = z.infer<typeof schema>

const newAxis = (name = ''): AxisDraft => ({ id: crypto.randomUUID(), name, values: [] })

function toForm(p: ProductView): Values {
  return {
    name: p.name,
    categoryId: p.categoryId,
    unit: p.unit,
    description: p.description ?? '',
    position: p.position,
    active: p.active,
    photoId: p.photoId ?? null,
    tiers: toDrafts(p.tiers),
    warrantyMonths: p.warrantyMonths ?? null,
    ...readProduct(p),
  }
}

type Props = {
  id: string
  original: ProductView | null
  categoryId?: string
  menu: Menu
  onClose: () => void
  /** Lưu xong thì mở phiếu trống mới, giữ nguyên nhóm. */
  onAgain?: (categoryId: string) => void
}

/** Hàng nhiều cỡ, nhiều màu: ghi giá trị một lần, mọi tổ hợp tự ra và lưu chung. */
export function ProductEditor({ id, original, categoryId, menu, onClose, onAgain }: Props) {
  const { trade } = useTenant()
  const cache = useMenuCache()
  const photo = usePickedPhoto()
  const channels = useItemChannels(original?.variants.map((v) => v.id) ?? [])
  const again = useRef(false)
  const [problem, setProblem] = useState<string>()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : {
          name: '',
          categoryId: categoryId ?? menu.categories[0]?.id ?? '',
          unit: 'cái',
          description: '',
          position: 1 + Math.max(-1, ...menu.items.map((i) => i.position)),
          active: true,
          photoId: null,
          axes: [newAxis('Màu'), newAxis('Cỡ')],
          drafts: {},
          tiers: [],
          warrantyMonths: null,
        },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, ProductView>({
    form,
    original,
    toForm,
    save: async ({ axes, drafts, price: shared, tiers, ...values }, version) => {
      const used = axes.filter((a) => a.values.some((v) => v.text.trim()))
      const saved = await putProduct(id, {
        ...values,
        id,
        description: values.description || null,
        photoId: await photo.upload(values.photoId),
        axes: used.map((a) => a.name.trim()),
        variants: toVariants(rowsOf(used, withDrafts(used, drafts)), shared),
        tiers: toTiers(tiers),
        version,
      })
      await channels.save(saved.variants.map((v) => v.id))
      return saved
    },
    reload: async () => (await cache.latest()).products.find((p) => p.id === id) ?? null,
    describe: (p) => `${p.name}, ${p.variants.map((v) => v.values.join(' ')).join(', ')}`,
    onSaved: async () => {
      await cache.changed()
      if (again.current && onAgain) {
        toast.add({ type: 'success', title: `Đã lưu ${form.getValues('name')}` })
        onAgain(form.getValues('categoryId'))
      } else onClose()
    },
  })
  const axes = form.watch('axes')
  const used = axes.filter((a) => a.values.some((v) => v.text.trim()))
  const rows = used.length > 0 ? rowsOf(used, form.watch('drafts')) : []
  const shared = form.watch('price')
  const dearest = Math.max(...rows.map((r) => r.draft.price ?? shared ?? 0))

  function changeAxes(next: AxisDraft[]) {
    const filled = next.filter((a) => a.values.some((v) => v.text.trim()))
    form.setValue('axes', next, { shouldDirty: true })
    // Dừng trước khi số tổ hợp quá lớn, nếu không trình duyệt phải dựng hàng nghìn dòng.
    const count = filled.reduce((n, a) => n * a.values.filter((v) => v.text.trim()).length, 1)
    if (count <= MAX_VARIANTS && filled.length > 0) {
      form.setValue('drafts', withDrafts(filled, form.getValues('drafts')))
    }
  }

  return (
    <EditorSheet
      title={original ? original.name : 'Thêm hàng nhiều loại'}
      submitLabel="Lưu hàng"
      dirty={isDirty || !!photo.picked || channels.dirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => {
        const wrong = problemOf(values.axes, rows) ?? tiersProblem(values.tiers, dearest)
        setProblem(wrong)
        return wrong ? undefined : submit(values)
      })}
      onClose={onClose}
      {...(onAgain && { again })}
      notice={
        problem ? (
          <p role="alert" className="font-normal text-destructive">
            {problem}
          </p>
        ) : (
          notice
        )
      }
      aside={
        <>
          <FormSection>
            <PhotoField
              photo={photo}
              photoId={form.watch('photoId')}
              name={form.watch('name')}
              onRemove={() => form.setValue('photoId', null, { shouldDirty: true })}
            />
            <LabeledField label="Nhóm" required error={errors.categoryId?.message}>
              {(c) => (
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <PickOne
                      {...c}
                      {...field}
                      placeholder="Chọn nhóm"
                      options={menu.categories.map((g) => ({ value: g.id, label: g.name }))}
                    />
                  )}
                />
              )}
            </LabeledField>
          </FormSection>
          <FormSection>
            <ActiveField
              label="Đang bán"
              hint="Tắt là ngừng bán mọi loại."
              checked={form.watch('active')}
              onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
            />
          </FormSection>
          <ChannelsField channels={channels} />
        </>
      }
    >
      <FormSection title="Thông tin chung">
        <LabeledField label="Tên hàng" required error={errors.name?.message}>
          {(c) => (
            <Input
              {...c}
              autoComplete="off"
              placeholder="Áo thun cổ tròn"
              {...form.register('name')}
            />
          )}
        </LabeledField>
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-3">
          <LabeledField label="Giá bán chung" required error={errors.price?.message}>
            {(c) => (
              <Controller
                control={form.control}
                name="price"
                render={({ field }) => (
                  <MoneyInput placeholder="199.000" step={1000} {...c} {...field} />
                )}
              />
            )}
          </LabeledField>
          <LabeledField label="Đơn vị" required error={errors.unit?.message}>
            {(c) => (
              <Controller
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <SuggestInput
                    placeholder="Cái, đôi…"
                    {...c}
                    {...field}
                    suggestions={UNITS}
                    disabled={!!original}
                  />
                )}
              />
            )}
          </LabeledField>
        </div>
      </FormSection>
      <FormSection
        title="Thuộc tính"
        action={
          !original &&
          axes.length < MAX_AXES && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-mr-2.5 text-primary"
              onClick={() => changeAxes([...axes, newAxis()])}
            >
              <Plus aria-hidden />
              Thêm thuộc tính
            </Button>
          )
        }
      >
        {axes.map((axis, i) => (
          <AxisField
            key={axis.id}
            axis={axis}
            locked={original ? original.axes.length > i : false}
            onChange={(next) => changeAxes(axes.map((a) => (a.id === axis.id ? next : a)))}
            {...(!original &&
              axes.length > 1 && {
                onRemove: () => changeAxes(axes.filter((a) => a.id !== axis.id)),
              })}
          />
        ))}
      </FormSection>
      {rows.length > 0 && (
        <FormSection
          title="Các loại"
          action={
            <span className="text-muted-foreground tabular-nums">
              {rows.filter((r) => r.draft.active).length} đang bán
            </span>
          }
        >
          <Variants
            rows={rows}
            shared={shared}
            taken={codesIn(menu)}
            onChange={(key, change) => {
              const drafts = form.getValues('drafts')
              const now = drafts[key]
              if (!now) return
              form.setValue(
                'drafts',
                { ...drafts, [key]: { ...now, ...change } },
                { shouldDirty: true },
              )
            }}
          />
        </FormSection>
      )}
      <TierFields
        tiers={form.watch('tiers')}
        unit={form.watch('unit')}
        onChange={(tiers) => form.setValue('tiers', tiers, { shouldDirty: true })}
      />
      <WarrantyField
        months={form.watch('warrantyMonths')}
        trade={trade}
        onChange={(months) => form.setValue('warrantyMonths', months, { shouldDirty: true })}
      />
    </EditorSheet>
  )
}

function problemOf(axes: AxisDraft[], rows: Row[]): string | undefined {
  const used = axes.filter((a) => a.values.some((v) => v.text.trim()))
  if (used.length === 0) return 'Ghi ít nhất một giá trị, ví dụ màu Đỏ'
  if (used.some((a) => !a.name.trim())) return 'Đặt tên cho thuộc tính, ví dụ Màu'
  for (const axis of used) {
    const texts = axis.values.map((v) => v.text.trim().toLowerCase()).filter(Boolean)
    if (new Set(texts).size < texts.length) return `${axis.name}: có giá trị bị lặp`
  }
  const count = used.reduce((n, a) => n * a.values.filter((v) => v.text.trim()).length, 1)
  if (count > MAX_VARIANTS) return `Tối đa ${MAX_VARIANTS} loại, đang có ${count}`
  if (!rows.some((r) => r.draft.active || r.draft.saved)) return 'Bật bán ít nhất một loại'
  for (const { values, draft } of rows) {
    const wrong = codesProblem(splitCodes(draft.codes))
    if (wrong) return `${values.join(', ')}: ${wrong}`
  }
  const codes = rows.flatMap((r) => splitCodes(r.draft.codes))
  const twice = codes.find((c, i) => codes.indexOf(c) !== i)
  return twice ? `Mã ${twice} đang gắn cho hai loại` : undefined
}

/** Tên thuộc tính và các giá trị. Giá trị đã lưu đổi tên được nhưng không bỏ được: tắt bán loại đó. */
function AxisField(props: {
  axis: AxisDraft
  locked: boolean
  onChange: (axis: AxisDraft) => void
  onRemove?: () => void
}) {
  const { axis, locked, onChange, onRemove } = props
  const [saved] = useState(() => new Set(locked ? axis.values.map((v) => v.id) : []))
  const name = axis.name.trim()
  const known = Object.entries(AXES).find(([key]) => key.toLowerCase() === name.toLowerCase())
  return (
    <fieldset
      className={`grid min-w-0 items-start gap-2 ${onRemove ? 'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]' : 'sm:grid-cols-[7.5rem_minmax(0,1fr)]'}`}
    >
      <legend className="sr-only">Thuộc tính {name}</legend>
      <SuggestInput
        aria-label="Tên thuộc tính"
        placeholder="Màu, Cỡ…"
        className="font-normal"
        maxLength={30}
        suggestions={Object.keys(AXES)}
        value={axis.name}
        onChange={(text) => onChange({ ...axis, name: text })}
      />
      <div className="col-span-full row-start-2 min-w-0 sm:col-span-1 sm:row-start-auto">
        <TagsInput
          label={name || 'thuộc tính'}
          tags={axis.values}
          fixed={saved}
          suggestions={known?.[1] ?? []}
          placeholder={axis.values.length === 0 ? 'Gõ rồi Enter' : 'Thêm'}
          onChange={(values) => onChange({ ...axis, values })}
        />
      </div>
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Bỏ ${name || 'thuộc tính'}`}
          onClick={onRemove}
        >
          <X aria-hidden />
        </Button>
      )}
    </fieldset>
  )
}

const ROW =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(6rem,1fr)_8.5rem_minmax(0,1.4fr)_3rem]'

function Variants(props: {
  rows: Row[]
  shared: number | null | undefined
  taken: ReadonlySet<string>
  onChange: (key: string, change: Partial<Row['draft']>) => void
}) {
  const { rows, shared, taken, onChange } = props
  const inUse = new Set([...taken, ...rows.flatMap((r) => splitCodes(r.draft.codes))])
  return (
    <div>
      <div
        aria-hidden
        className={`${ROW} border-b pb-2 text-muted-foreground text-xs max-sm:hidden`}
      >
        <span>Loại</span>
        <span>Giá bán</span>
        <span>Mã vạch</span>
        <span className="text-right">Bán</span>
      </div>
      <ul className="divide-y">
        {rows.map(({ key, values, draft }) => {
          const name = values.join(', ')
          const open = draft.active || draft.saved
          return (
            <li key={key} className={`${ROW} py-2.5 sm:min-h-15`}>
              <span
                className={`min-w-0 break-words font-normal ${draft.active ? '' : 'text-muted-foreground'}`}
              >
                {name}
              </span>
              {open && (
                <>
                  <div className="max-sm:row-start-2">
                    <MoneyInput
                      aria-label={`Giá ${name}`}
                      placeholder={shared == null ? 'Giá' : formatDigits(shared)}
                      title={
                        shared == null ? undefined : `Trống là theo giá chung ${formatVnd(shared)}`
                      }
                      value={draft.price}
                      onChange={(value) => onChange(key, { price: value })}
                    />
                  </div>
                  <div className="min-w-0 max-sm:row-start-2">
                    <BarcodeInput
                      aria-label={`Mã vạch ${name}`}
                      placeholder="Quét hoặc gõ"
                      of={name}
                      taken={inUse}
                      value={draft.codes}
                      onChange={(codes) => onChange(key, { codes })}
                    />
                  </div>
                </>
              )}
              <Switch
                className="justify-self-end max-sm:col-start-2 max-sm:row-start-1 sm:col-start-4"
                aria-label={`Bán ${name}`}
                checked={draft.active}
                onCheckedChange={(active) => onChange(key, { active })}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
