import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Droplet, Package, Scale } from 'lucide-react'
import { useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  getListStockQueryKey,
  listStock,
  putStockItem,
  type StockLevelView,
  type StoreView,
} from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PhotoField, usePickedPhoto } from '@/components/photo-field'
import { SuggestInput } from '@/components/suggest-input'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { entryUnits, formatQuantity, parseQuantity } from '@/lib/quantity'
import { useVersionedSave } from '@/lib/versioned-save'
import { say } from '@/lib/wording'

/** Đơn vị đếm hay gặp ở kho, chỉ để gợi ý. */
const UNITS = ['cái', 'lon', 'chai', 'gói', 'hộp', 'quả', 'bó', 'túi']

type Measure = 'g' | 'ml' | 'count'
const factorOf = (measure: Measure) => (measure === 'count' ? 1 : 1000)

const schema = z
  .object({
    name: z.string().trim().min(1, 'Nhập tên').max(100, 'Tối đa 100 ký tự'),
    measure: z.enum(['g', 'ml', 'count']),
    unitName: z.string().trim().max(20, 'Tối đa 20 ký tự'),
    low: z.string(),
    tracksExpiry: z.boolean(),
    active: z.boolean(),
    photoId: z.string().nullable(),
  })
  .refine((v) => v.measure !== 'count' || v.unitName, {
    path: ['unitName'],
    message: 'Nhập đơn vị, ví dụ lon',
  })
  .refine((v) => !v.low.trim() || parseQuantity(v.low, factorOf(v.measure)) !== null, {
    path: ['low'],
    message: 'Số chưa đúng',
  })
type Values = z.infer<typeof schema>

function toForm(item: StockLevelView): Values {
  const measure = item.unit === 'g' || item.unit === 'ml' ? item.unit : 'count'
  return {
    name: item.name,
    measure,
    unitName: item.unit,
    low: item.lowAt ? String(item.lowAt / factorOf(measure)).replace('.', ',') : '',
    tracksExpiry: item.tracksExpiry,
    active: item.active,
    photoId: item.photoId ?? null,
  }
}

type Props = {
  store: StoreView
  id: string
  original: StockLevelView | null
  onClose: () => void
  /** Lưu xong thì mở phiếu trống mới. */
  onAgain?: () => void
}

export function StockItemEditor({ store, id, original, onClose, onAgain }: Props) {
  const queries = useQueryClient()
  const photo = usePickedPhoto()
  const again = useRef(false)
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : {
          name: '',
          measure: 'g',
          unitName: '',
          low: '',
          tracksExpiry: false,
          active: true,
          photoId: null,
        },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const measure = form.watch('measure')
  const unit = measure === 'count' ? form.watch('unitName') || 'đơn vị' : measure
  const { submit, notice } = useVersionedSave<Values, StockLevelView>({
    form,
    original,
    toForm,
    save: async (v, version) =>
      putStockItem(id, {
        name: v.name,
        unit: v.measure === 'count' ? v.unitName : v.measure,
        lowAt: parseQuantity(v.low, factorOf(v.measure)) ?? 0,
        tracksExpiry: v.tracksExpiry,
        active: v.active,
        photoId: await photo.upload(v.photoId),
        version,
      }),
    reload: async () => {
      const latest = await queries.fetchQuery({
        queryKey: getListStockQueryKey(store.id),
        queryFn: () => listStock(store.id),
        staleTime: 0,
      })
      return latest.find((i) => i.id === id) ?? null
    },
    describe: (i) =>
      `${i.name}, nhắc khi còn ${formatQuantity(i.lowAt, i.unit)}, ${i.active ? 'đang dùng' : 'ngừng dùng'}`,
    onSaved: async () => {
      await queries.invalidateQueries()
      if (again.current && onAgain) {
        toast.add({ type: 'success', title: `Đã lưu ${form.getValues('name')}` })
        onAgain()
      } else onClose()
    },
  })
  return (
    <EditorSheet
      title={original ? original.name : say('Thêm nguyên liệu')}
      submitLabel={say('Lưu nguyên liệu')}
      dirty={isDirty || !!photo.picked}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
      {...(onAgain && { again })}
    >
      <FormSection>
        <LabeledField label="Tên" required error={errors.name?.message}>
          {(c) => (
            <Input placeholder="Thịt bò" {...c} autoComplete="off" {...form.register('name')} />
          )}
        </LabeledField>
        {!original && (
          <>
            <ChoiceGrid
              legend="Tính theo (không đổi được về sau)"
              columns={3}
              options={[
                { value: 'g', label: 'Cân (kg)', icon: Scale },
                { value: 'ml', label: 'Đong (lít)', icon: Droplet },
                { value: 'count', label: 'Đếm', icon: Package },
              ]}
              value={measure}
              onChange={(value) => form.setValue('measure', value, { shouldDirty: true })}
            />
            {measure === 'count' && (
              <LabeledField
                label="Đơn vị"
                required
                hint="Ví dụ: lon, quả, gói"
                error={errors.unitName?.message}
              >
                {(c) => (
                  <Controller
                    control={form.control}
                    name="unitName"
                    render={({ field }) => (
                      <SuggestInput
                        placeholder="kg, lít, lon…"
                        {...c}
                        {...field}
                        suggestions={UNITS}
                        className="w-40"
                      />
                    )}
                  />
                )}
              </LabeledField>
            )}
          </>
        )}
        <LabeledField
          label="Nhắc khi còn dưới"
          hint="Để trống thì không nhắc."
          error={errors.low?.message}
        >
          {(c) => (
            <UnitInput
              placeholder="5"
              {...c}
              inputMode="decimal"
              unit={entryUnits(unit)[0]?.name ?? ''}
              {...form.register('low')}
            />
          )}
        </LabeledField>
        <ActiveField
          label="Theo dõi hạn dùng"
          hint="Phiếu nhập sẽ hỏi ngày hết hạn."
          checked={form.watch('tracksExpiry')}
          onChange={(on) => form.setValue('tracksExpiry', on, { shouldDirty: true })}
        />
      </FormSection>
      <FormSection>
        <PhotoField
          photo={photo}
          photoId={form.watch('photoId')}
          name={form.watch('name')}
          onRemove={() => form.setValue('photoId', null, { shouldDirty: true })}
        />
      </FormSection>
      {original && (
        <FormSection>
          <ActiveField
            label="Đang dùng"
            hint="Tắt thì không hiện khi lập phiếu. Sổ cũ vẫn còn."
            checked={form.watch('active')}
            onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
          />
        </FormSection>
      )}
    </EditorSheet>
  )
}
