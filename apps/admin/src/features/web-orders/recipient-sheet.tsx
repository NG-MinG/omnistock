import { useState } from 'react'
import { ChoiceGrid } from '@/components/choice-grid'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Input } from '@/components/ui/input'
import { slots, startOf } from '@/lib/due-time'
import { businessDay, shiftDay } from '@/lib/format'
import { phoneOf } from '@/lib/table'

export type Recipient = {
  name: string
  phone: string
  delivery: boolean
  address: string
  fee: number | null
  later: boolean
  day: string
  clock: string
  note: string
}

const MOST_FEE = 10_000_000
/** Máy chủ nhận hẹn trong 30 ngày tính theo giờ, nên ngày cuối lùi lại một. */
const FARTHEST_DAYS = 29

export const nobody = (): Recipient => ({
  name: '',
  phone: '',
  delivery: true,
  address: '',
  fee: null,
  later: false,
  day: businessDay(),
  clock: '',
  note: '',
})

export function recipientProblems(r: Recipient) {
  return {
    name: r.name.trim() ? undefined : 'Nhập tên khách',
    phone: phoneOf(r.phone) ? undefined : 'Nhập số điện thoại 9 tới 11 số',
    address: !r.delivery || r.address.trim() ? undefined : 'Nhập địa chỉ giao',
    fee: r.delivery && (r.fee ?? 0) > MOST_FEE ? 'Phí giao quá lớn' : undefined,
    clock:
      !r.later || (r.clock && Date.parse(startOf(r.day, r.clock)) > Date.now())
        ? undefined
        : 'Chọn giờ hẹn',
  }
}

export const isComplete = (r: Recipient) => !Object.values(recipientProblems(r)).some(Boolean)

export const recipientBody = (r: Recipient) => ({
  name: r.name.trim(),
  phone: r.phone.trim(),
  address: r.delivery ? r.address.trim() : null,
  deliveryFee: r.delivery ? (r.fee ?? 0) : 0,
  note: r.note.trim() || null,
  dueAt: r.later ? startOf(r.day, r.clock) : null,
})

/** Khách chốt trong tin nhắn: giao cho ai, tới đâu, lúc nào. */
export function RecipientSheet(props: {
  recipient: Recipient
  onDone: (recipient: Recipient) => void
  onClose: () => void
}) {
  const { recipient: before, onDone, onClose } = props
  const [form, setForm] = useState(before)
  const [tried, setTried] = useState(false)
  const set = (part: Partial<Recipient>) => setForm((now) => ({ ...now, ...part }))
  const problems = recipientProblems(form)
  const shown: Partial<typeof problems> = tried ? problems : {}
  const today = businessDay()
  return (
    <EditorSheet
      title="Người nhận"
      submitLabel="Xong"
      dirty={JSON.stringify(form) !== JSON.stringify(before)}
      saving={false}
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (isComplete(form)) onDone(form)
      }}
      onClose={onClose}
      aside={
        <FormSection title="Giờ nhận">
          <ChoiceGrid
            legend="Khi nào"
            options={[
              { value: 'NOW', label: 'Làm ngay' },
              { value: 'LATER', label: 'Hẹn giờ' },
            ]}
            value={form.later ? 'LATER' : 'NOW'}
            onChange={(when) => set({ later: when === 'LATER' })}
          />
          {form.later && (
            <div className="grid grid-cols-2 gap-3">
              <LabeledField label="Ngày">
                {(c) => (
                  <DayField
                    {...c}
                    label="Ngày nhận"
                    first={today}
                    last={shiftDay(today, FARTHEST_DAYS)}
                    value={form.day}
                    onChange={(day) => set({ day })}
                  />
                )}
              </LabeledField>
              <LabeledField label="Giờ" required error={shown.clock}>
                {(c) => (
                  <PickOne
                    {...c}
                    value={form.clock}
                    placeholder="Chọn giờ"
                    options={slots(form.day, form.clock)}
                    onChange={(clock) => set({ clock })}
                  />
                )}
              </LabeledField>
            </div>
          )}
          <LabeledField label="Ghi chú">
            {(c) => (
              <Input
                placeholder="Ví dụ: gọi trước 10 phút"
                {...c}
                value={form.note}
                maxLength={200}
                onChange={(e) => set({ note: e.target.value })}
              />
            )}
          </LabeledField>
        </FormSection>
      }
    >
      <FormSection title="Khách">
        <LabeledField label="Tên khách" required error={shown.name}>
          {(c) => (
            <Input
              placeholder="Ví dụ: Chị Lan"
              autoComplete="off"
              {...c}
              value={form.name}
              maxLength={60}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </LabeledField>
        <LabeledField label="Số điện thoại" required error={shown.phone}>
          {(c) => (
            <Input
              placeholder="0901 234 567"
              inputMode="tel"
              autoComplete="off"
              {...c}
              value={form.phone}
              maxLength={20}
              onChange={(e) => set({ phone: e.target.value })}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Cách nhận hàng">
        <ChoiceGrid
          legend="Khách nhận"
          options={[
            { value: 'DELIVERY', label: 'Giao tận nơi' },
            { value: 'PICKUP', label: 'Đến lấy' },
          ]}
          value={form.delivery ? 'DELIVERY' : 'PICKUP'}
          onChange={(way) => set({ delivery: way === 'DELIVERY' })}
        />
        {form.delivery && (
          <>
            <LabeledField label="Địa chỉ" required error={shown.address}>
              {(c) => (
                <Input
                  placeholder="12 Nguyễn Trãi, Quận 1"
                  autoComplete="off"
                  {...c}
                  value={form.address}
                  maxLength={200}
                  onChange={(e) => set({ address: e.target.value })}
                />
              )}
            </LabeledField>
            <LabeledField label="Phí giao" error={shown.fee}>
              {(c) => (
                <MoneyInput
                  {...c}
                  placeholder="0"
                  value={form.fee}
                  onChange={(fee) => set({ fee })}
                />
              )}
            </LabeledField>
          </>
        )}
      </FormSection>
    </EditorSheet>
  )
}
