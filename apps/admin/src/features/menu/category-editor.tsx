import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { type CategoryView, type Menu, putCategory } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { DayPicker } from '@/components/day-picker'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { SuggestInput } from '@/components/suggest-input'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { DAYS } from '@/lib/hours'
import { useVersionedSave } from '@/lib/versioned-save'
import { say, servesFood } from '@/lib/wording'
import { useSellsBuffet } from '@/session/buffet-shown'
import { useTenant } from '@/session/tenant'
import { useMenuCache } from './menu-cache'

const schema = z.object({
  name: z.string().trim().min(1, 'Nhập tên nhóm').max(100, 'Tối đa 100 ký tự'),
  position: z.number({ error: 'Nhập một số' }).int('Nhập số nguyên').min(0).max(1_000_000),
  active: z.boolean(),
  ticketOnly: z.boolean(),
  station: z.string().trim().max(30, 'Tối đa 30 ký tự'),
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

const toForm = ({ name, position, active, hours, station, ticketOnly }: CategoryView): Values => ({
  name,
  position,
  active,
  ticketOnly: ticketOnly ?? false,
  hours: hours ?? null,
  station: station ?? '',
})

type Props = { id: string; original: CategoryView | null; menu: Menu; onClose: () => void }

export function CategoryEditor({ id, original, menu, onClose }: Props) {
  const cache = useMenuCache()
  const { trade } = useTenant()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : {
          name: '',
          position: 1 + Math.max(-1, ...menu.categories.map((c) => c.position)),
          active: true,
          ticketOnly: false,
          hours: null,
          station: '',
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
  const buffet = useSellsBuffet()
  const stations = [...new Set(menu.categories.flatMap((c) => c.station ?? []))].sort()
  return (
    <EditorSheet
      title={original ? say('Sửa nhóm món') : say('Thêm nhóm món')}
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
            <Input
              placeholder={say('Món chính')}
              {...c}
              autoComplete="off"
              {...form.register('name')}
            />
          )}
        </LabeledField>
        {servesFood(trade) && (
          <Controller
            control={form.control}
            name="station"
            render={({ field }) => (
              <LabeledField
                label="Nơi làm"
                hint="Ví dụ: Bếp, Bar. Để trống thì khu nào cũng thấy."
                error={errors.station?.message}
              >
                {(c) => (
                  <SuggestInput
                    placeholder="Bếp nóng, Quầy nước…"
                    {...c}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suggestions={stations}
                  />
                )}
              </LabeledField>
            )}
          />
        )}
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
          hint="Ngoài giờ khách quét QR không gọi được, nhân viên vẫn bán được."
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
        {(buffet || original?.ticketOnly) && (
          <ActiveField
            label="Chỉ bán kèm vé"
            hint="Bàn không có vé buffet thì không thấy nhóm này."
            checked={form.watch('ticketOnly')}
            onChange={(on) => form.setValue('ticketOnly', on, { shouldDirty: true })}
          />
        )}
        <ActiveField
          label="Đang hiện"
          hint={say('Tắt thì mọi món trong nhóm cũng không bán.')}
          checked={form.watch('active')}
          onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
        />
      </FormSection>
    </EditorSheet>
  )
}
