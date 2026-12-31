import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Equal, TrendingDown, TrendingUp } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  listPriceSchedules,
  type PriceScheduleView,
  putPriceSchedule,
  type StoreView,
} from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { CheckGrid } from '@/components/check-grid'
import { ChoiceGrid } from '@/components/choice-grid'
import { DayField } from '@/components/day-field'
import { DayPicker } from '@/components/day-picker'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { businessDay, shiftDay } from '@/lib/format'
import { DAYS } from '@/lib/hours'
import { useVersionedSave } from '@/lib/versioned-save'
import { say, servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { changeText, whenText } from './schedule-text'

const MOST = { down: 90, up: 100 }
const MOST_MONEY = 1_000_000_000

const schema = z
  .object({
    way: z.enum(['down', 'up', 'fixed']),
    /** Tăng, giảm tính theo gì. */
    by: z.enum(['percent', 'amount']),
    percent: z.string(),
    money: z.number().nullable(),
    name: z.string().trim().min(1, 'Nhập tên lịch').max(60, 'Tối đa 60 ký tự'),
    /** Trống là cả ngày. */
    clock: z
      .object({ from: z.string().min(1, 'Nhập giờ'), to: z.string().min(1, 'Nhập giờ') })
      .refine((c) => c.from !== c.to, { path: ['to'], message: 'Phải khác giờ bắt đầu' })
      .nullable(),
    days: z.array(z.number()).min(1, 'Chọn ít nhất một ngày'),
    /** Trống là không giới hạn ngày. */
    dates: z.object({ startsOn: z.string(), endsOn: z.string() }).nullable(),
    some: z.enum(['all', 'some', 'time']),
    categoryIds: z.array(z.string()),
    storeId: z.string(),
    online: z.boolean(),
    active: z.boolean(),
  })
  .superRefine((v, c) => {
    const percent = Number(v.percent)
    if (v.way === 'fixed' || v.by === 'amount') {
      if (!v.money || v.money > MOST_MONEY) {
        c.addIssue({ code: 'custom', path: ['money'], message: 'Nhập số tiền' })
      }
    } else if (!(percent >= 1 && percent <= MOST[v.way])) {
      c.addIssue({ code: 'custom', path: ['percent'], message: `Từ 1 tới ${MOST[v.way]}` })
    }
    if (v.some === 'some' && v.categoryIds.length === 0) {
      c.addIssue({ code: 'custom', path: ['categoryIds'], message: 'Chọn ít nhất một nhóm' })
    }
  })
type Values = z.infer<typeof schema>

const toForm = (s: PriceScheduleView): Values => ({
  way: s.fixedPrice ? 'fixed' : (s.percent ?? s.amount ?? 0) < 0 ? 'down' : 'up',
  by: s.amount ? 'amount' : 'percent',
  percent: s.percent ? `${Math.abs(s.percent)}` : '',
  money: s.fixedPrice ?? (s.amount ? Math.abs(s.amount) : null),
  name: s.name,
  clock: s.from && s.to ? { from: s.from, to: s.to } : null,
  days: s.days,
  dates:
    s.startsOn || s.endsOn
      ? { startsOn: s.startsOn ?? s.endsOn ?? '', endsOn: s.endsOn ?? s.startsOn ?? '' }
      : null,
  some: s.tableTime ? 'time' : s.categoryIds.length > 0 ? 'some' : 'all',
  categoryIds: s.categoryIds,
  storeId: s.storeId ?? '',
  online: s.online,
  active: s.active,
})

/** Máy chủ nhận đúng một trong ba. */
function changeOf({ way, by, percent, money }: Values) {
  if (way === 'fixed') return { fixedPrice: money }
  const sign = way === 'down' ? -1 : 1
  return by === 'amount' ? { amount: sign * (money ?? 0) } : { percent: sign * Number(percent) }
}

const NEW: Values = {
  way: 'down',
  by: 'percent',
  percent: '',
  money: null,
  name: '',
  clock: { from: '14:00', to: '17:00' },
  days: DAYS,
  dates: null,
  some: 'all',
  categoryIds: [],
  storeId: '',
  online: false,
  active: true,
}

const KEEPS = {
  down: 'Bớt quá 90% thì giữ giá thường',
  up: undefined,
  fixed: 'Đang rẻ hơn thì giữ giá thường',
}

type Props = {
  id: string
  original: PriceScheduleView | null
  categories: { id: string; name: string }[]
  stores: StoreView[]
  onClose: () => void
}

export function ScheduleEditor({ id, original, categories, stores, onClose }: Props) {
  const queries = useQueryClient()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original ? toForm(original) : NEW,
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, PriceScheduleView>({
    form,
    original,
    toForm,
    save: (v, version) =>
      putPriceSchedule(id, {
        id,
        version,
        name: v.name,
        ...changeOf(v),
        categoryIds: v.some === 'some' ? v.categoryIds : [],
        storeId: v.storeId || null,
        ...v.dates,
        ...v.clock,
        days: v.days,
        online: v.some !== 'time' && v.online,
        tableTime: v.some === 'time',
        active: v.active,
      }),
    reload: async () =>
      (await listPriceSchedules()).find((s) => s.schedule.id === id)?.schedule ?? null,
    describe: (s) =>
      `${s.name}, ${changeText(s).toLowerCase()}, ${whenText(s)}, ${s.active ? 'đang bật' : 'đang tắt'}`,
    onSaved: async () => {
      await queries.invalidateQueries()
      toast.add({ type: 'success', title: 'Đã lưu lịch' })
      onClose()
    },
  })
  const { way, by, clock, dates, some, active, online } = form.watch()
  const set = <K extends keyof Values>(name: K, value: Values[K]) =>
    // biome-ignore lint/suspicious/noExplicitAny: kiểu của thư viện không theo được khóa động.
    form.setValue(name, value as any, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    })
  const today = businessDay()
  const { trade } = useTenant()
  const timed = servesFood(trade) || some === 'time'
  const moneyLabel =
    way === 'fixed'
      ? some === 'time'
        ? 'Giá một giờ'
        : 'Giá bán'
      : way === 'down'
        ? 'Số tiền giảm'
        : 'Số tiền tăng'
  return (
    <EditorSheet
      title={original ? 'Sửa lịch giá' : 'Thêm lịch giá'}
      submitLabel="Lưu lịch"
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
      aside={
        <>
          <FormSection>
            <ActiveField
              label="Đang bật"
              hint="Tắt thì giá về như thường ngay."
              checked={active}
              onChange={(on) => set('active', on)}
            />
          </FormSection>
          <FormSection title="Áp cho">
            <ChoiceGrid
              legend={timed ? 'Giá của' : say('Món')}
              options={[
                { value: 'all', label: say('Mọi món') },
                { value: 'some', label: 'Chọn nhóm' },
                ...(timed ? [{ value: 'time' as const, label: 'Tiền giờ của bàn' }] : []),
              ]}
              value={some}
              onChange={(next) => set('some', next)}
            />
            {some === 'some' && (
              <Controller
                control={form.control}
                name="categoryIds"
                render={({ field }) => (
                  <CheckGrid
                    legend={say('Nhóm món')}
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                    values={field.value}
                    onChange={field.onChange}
                    error={errors.categoryIds?.message}
                  />
                )}
              />
            )}
            {stores.length > 1 && (
              <LabeledField label={say('Cửa hàng')}>
                {(c) => (
                  <PickOne
                    {...c}
                    value={form.watch('storeId')}
                    onChange={(storeId) => set('storeId', storeId)}
                    options={[
                      { value: '', label: say('Mọi cửa hàng') },
                      ...stores.map((s) => ({ value: s.id, label: s.name })),
                    ]}
                  />
                )}
              </LabeledField>
            )}
            {some !== 'time' && (
              <ActiveField
                label="Cả đơn web, kênh khác"
                hint="Giá riêng của kênh thì giữ nguyên."
                checked={online}
                onChange={(on) => set('online', on)}
              />
            )}
          </FormSection>
        </>
      }
    >
      <FormSection title="Đổi giá">
        <ChoiceGrid
          legend="Cách đổi"
          options={[
            { value: 'down', label: 'Giảm giá', icon: TrendingDown },
            { value: 'up', label: 'Tăng giá', icon: TrendingUp },
            { value: 'fixed', label: some === 'time' ? 'Đặt giá' : 'Đồng giá', icon: Equal },
          ]}
          columns={3}
          value={way}
          onChange={(next) => set('way', next)}
        />
        {way !== 'fixed' && (
          <ChoiceGrid
            legend="Tính theo"
            options={[
              { value: 'percent', label: 'Phần trăm' },
              { value: 'amount', label: 'Số tiền' },
            ]}
            value={by}
            onChange={(next) => set('by', next)}
          />
        )}
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-3">
          {way === 'fixed' || by === 'amount' ? (
            <LabeledField
              label={moneyLabel}
              required
              error={errors.money?.message}
              hint={some === 'time' ? undefined : KEEPS[way]}
            >
              {(c) => (
                <MoneyInput
                  placeholder={way === 'fixed' ? '29.000' : '10.000'}
                  step={1000}
                  {...c}
                  value={form.watch('money')}
                  onChange={(money) => set('money', money)}
                />
              )}
            </LabeledField>
          ) : (
            <LabeledField
              label={way === 'down' ? 'Phần trăm giảm' : 'Phần trăm tăng'}
              required
              error={errors.percent?.message}
            >
              {(c) => (
                <UnitInput
                  placeholder="20"
                  {...c}
                  unit="%"
                  width="w-full!"
                  inputMode="numeric"
                  maxLength={3}
                  {...form.register('percent', {
                    setValueAs: (typed: string) => typed.replace(/\D/g, ''),
                  })}
                />
              )}
            </LabeledField>
          )}
          <LabeledField label="Tên khách thấy" required error={errors.name?.message}>
            {(c) => (
              <Input placeholder="Giờ vàng" {...c} autoComplete="off" {...form.register('name')} />
            )}
          </LabeledField>
        </div>
      </FormSection>
      <FormSection title="Khi nào">
        <ActiveField
          label="Theo khung giờ"
          hint="Tắt là cả ngày."
          checked={!!clock}
          onChange={(on) => set('clock', on ? NEW.clock : null)}
        />
        {clock && (
          <div className="grid grid-cols-2 items-start gap-3">
            <LabeledField label="Từ" error={errors.clock?.from?.message}>
              {(c) => <Input {...c} type="time" {...form.register('clock.from')} />}
            </LabeledField>
            <LabeledField
              label="Đến"
              error={errors.clock?.to?.message}
              hint={clock.to && clock.to < clock.from ? 'Sáng hôm sau' : undefined}
            >
              {(c) => <Input {...c} type="time" {...form.register('clock.to')} />}
            </LabeledField>
          </div>
        )}
        <Controller
          control={form.control}
          name="days"
          render={({ field }) => (
            <DayPicker days={field.value} onChange={field.onChange} error={errors.days?.message} />
          )}
        />
        <ActiveField
          label="Trong khoảng ngày"
          hint="Tắt là chạy mãi tới khi bạn tắt lịch."
          checked={!!dates}
          onChange={(on) =>
            set('dates', on ? { startsOn: today, endsOn: shiftDay(today, 7) } : null)
          }
        />
        {dates && (
          <div className="grid grid-cols-2 items-start gap-3">
            <LabeledField label="Từ ngày">
              {(c) => (
                <DayField
                  id={c.id}
                  label="Từ ngày"
                  value={dates.startsOn}
                  onChange={(day) => {
                    set('dates', {
                      ...dates,
                      startsOn: day,
                      ...(day > dates.endsOn && { endsOn: day }),
                    })
                  }}
                />
              )}
            </LabeledField>
            <LabeledField label="Tới hết ngày">
              {(c) => (
                <DayField
                  id={c.id}
                  label="Tới hết ngày"
                  value={dates.endsOn}
                  first={dates.startsOn}
                  onChange={(day) => set('dates', { ...dates, endsOn: day })}
                />
              )}
            </LabeledField>
          </div>
        )}
      </FormSection>
    </EditorSheet>
  )
}
