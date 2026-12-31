import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { type CategoryView, type Menu, putCategory } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { DayPicker } from '@/components/day-picker'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { DAYS } from '@/lib/hours'
import { useVersionedSave } from '@/lib/versioned-save'
import { useMenuCache } from './menu-cache'

const schema = z.object({
  name: z.string().trim().min(1, 'Nhập tên nhóm').max(100, 'Tối đa 100 ký tự'),
  position: z.number({ error: 'Nhập một số' }).int('Nhập số nguyên').min(0).max(1_000_000),
  active: z.boolean(),
  /** Trống là bán cả ngày. */
  hours: z
    .object({
      from: z.string().min(1, 'Nhập giờ'),
      to: z.string().min(1, 'Nhập giờ'),
      days: z.array(z.number()).min(1, 'Chọn ít nhất một ngày'),
    })
    .refine((h) => h.from !== h.to, { path: ['to'], message: 'Phải khác giờ bắt đầu' })
    .nullable(),
})
type Values = z.infer<typeof schema>

const NEW_HOURS: Values['hours'] = { from: '06:00', to: '10:00', days: DAYS }

const toForm = ({ name, position, active, hours }: CategoryView): Values => ({
  name,
  position,
  active,
  hours: hours ?? null,
})

type Props = { id: string; original: CategoryView | null; menu: Menu; onClose: () => void }

export function CategoryEditor({ id, original, menu, onClose }: Props) {
  const cache = useMenuCache()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : {
          name: '',
          position: 1 + Math.max(-1, ...menu.categories.map((c) => c.position)),
          active: true,
          hours: null,
        },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, CategoryView>({
    form,
    original,
    toForm,
    save: ({ hours, ...values }, version) =>
      putCategory(id, { ...values, ...(hours && { hours }), id, version }),
    reload: async () => (await cache.latest()).categories.find((c) => c.id === id) ?? null,
    describe: (c) => `${c.name}, ${c.active ? 'đang hiện' : 'đang ẩn'}`,
    onSaved: async () => {
      await cache.changed()
      onClose()
    },
  })
  const hours = form.watch('hours')
  return (
    <EditorSheet
      title={original ? 'Sửa nhóm hàng' : 'Thêm nhóm hàng'}
      submitLabel="Lưu nhóm"
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
    >
      <FormSection>
        <LabeledField label="Tên nhóm" required error={errors.name?.message}>
          {(c) => (
            <Input placeholder="Đồ gia dụng" {...c} autoComplete="off" {...form.register('name')} />
          )}
        </LabeledField>
        <LabeledField
          label="Thứ tự hiện"
          hint="Số nhỏ hiện trước."
          error={errors.position?.message}
        >
          {(c) => (
            <UnitInput
              unit=""
              placeholder="1"
              {...c}
              inputMode="numeric"
              {...form.register('position', { valueAsNumber: true })}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection>
        <ActiveField
          label="Chỉ bán theo giờ"
          hint="Ngoài giờ khách không đặt được trên trang đặt hàng, nhân viên vẫn bán được."
          checked={!!hours}
          onChange={(on) => form.setValue('hours', on ? NEW_HOURS : null, { shouldDirty: true })}
        />
        {hours && (
          <>
            <div className="grid grid-cols-2 items-start gap-3">
              <LabeledField label="Từ" error={errors.hours?.from?.message}>
                {(c) => <Input {...c} type="time" {...form.register('hours.from')} />}
              </LabeledField>
              <LabeledField
                label="Đến"
                error={errors.hours?.to?.message}
                hint={hours.to && hours.to < hours.from ? 'Sáng hôm sau' : undefined}
              >
                {(c) => <Input {...c} type="time" {...form.register('hours.to')} />}
              </LabeledField>
            </div>
            <Controller
              control={form.control}
              name="hours.days"
              render={({ field }) => (
                <DayPicker
                  days={field.value}
                  onChange={field.onChange}
                  error={errors.hours?.days?.message}
                />
              )}
            />
          </>
        )}
      </FormSection>
      <FormSection>
        <ActiveField
          label="Đang hiện"
          hint="Tắt thì mọi mặt hàng trong nhóm cũng không bán."
          checked={form.watch('active')}
          onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
        />
      </FormSection>
    </EditorSheet>
  )
}
