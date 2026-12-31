import { useState } from 'react'
import { type BookingView, putBooking, type StoreView, useGetFloor } from '@/api/generated/api'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { clockOf, slots, spanLabel, startOf } from '@/lib/booking-time'
import { businessDay } from '@/lib/format'
import { useSaving } from '@/lib/use-saving'

type Props = { store: StoreView; date: string; booking?: BookingView; onClose: () => void }

const LATER = 'LATER'
const HOLDS = [60, 90, 120, 180, 240]

/** Ghi hoặc sửa một lần khách đặt bàn. */
export function BookingSheet({ store, date, booking, onClose }: Props) {
  const today = businessDay()
  /** Khách gửi từ web: lưu là nhận lời. */
  const asked = booking?.status === 'REQUESTED'
  const floor = useGetFloor(store.id)
  const [id] = useState(() => booking?.id ?? crypto.randomUUID())
  const [before] = useState(() => ({
    guestName: booking?.guestName ?? '',
    phone: booking?.phone ?? '',
    guests: String(booking?.guests ?? 2),
    day: booking ? businessDay(Date.parse(booking.startsAt)) : date < today ? today : date,
    clock: booking ? clockOf(booking.startsAt) : '',
    minutes: booking?.minutes ?? 120,
    tableId: booking?.tableId ?? LATER,
    note: booking?.note ?? '',
  }))
  const [form, setForm] = useState(before)
  const set = (part: Partial<typeof before>) => setForm((now) => ({ ...now, ...part }))
  const [missing, setMissing] = useState(false)
  const guests = Number(form.guests)
  const problems = {
    guestName: form.guestName.trim() ? undefined : 'Nhập tên khách',
    guests: guests >= 1 && guests <= 500 ? undefined : 'Từ 1 đến 500 khách',
    clock: form.clock ? undefined : 'Chọn giờ tới',
  }
  const shown = missing ? problems : { guestName: undefined, guests: undefined, clock: undefined }

  const { saving, problem, submit } = useSaving(async () => {
    setMissing(true)
    if (problems.guestName || problems.guests || problems.clock) return undefined
    await putBooking(store.id, id, {
      guestName: form.guestName.trim(),
      phone: form.phone.trim() || null,
      guests,
      startsAt: startOf(form.day, form.clock),
      minutes: form.minutes,
      tableId: form.tableId === LATER ? null : form.tableId,
      note: form.note.trim() || null,
      version: booking?.version ?? null,
    })
    toast.add({ type: 'success', title: `Đã giữ chỗ cho ${form.guestName.trim()}` })
    onClose()
    return undefined
  })

  return (
    <EditorSheet
      title={asked ? 'Khách tự đặt bàn' : booking ? 'Sửa lần đặt' : 'Đặt bàn'}
      submitLabel={booking && !asked ? 'Lưu' : 'Giữ chỗ'}
      dirty={JSON.stringify(form) !== JSON.stringify(before)}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      aside={
        <FormSection title="Chỗ ngồi">
          <LabeledField label="Bàn">
            {(c) => (
              <PickOne
                {...c}
                value={form.tableId}
                options={[
                  { value: LATER, label: 'Chọn sau' },
                  ...(floor.data ?? []).map((t) => ({
                    value: t.id,
                    label: t.name,
                    group: t.area,
                  })),
                ]}
                onChange={(tableId) => set({ tableId })}
              />
            )}
          </LabeledField>
          <LabeledField label="Giữ trong">
            {(c) => (
              <PickOne
                {...c}
                value={String(form.minutes)}
                options={[...new Set([...HOLDS, form.minutes])].map((m) => ({
                  value: String(m),
                  label: spanLabel(m),
                }))}
                onChange={(m) => set({ minutes: Number(m) })}
              />
            )}
          </LabeledField>
          <LabeledField label="Ghi chú">
            {(c) => (
              <Input
                placeholder="Ví dụ: 2 ghế trẻ em"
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
        <LabeledField label="Tên khách" required error={shown.guestName}>
          {(c) => (
            <Input
              placeholder="Ví dụ: Chị Lan"
              autoComplete="off"
              {...c}
              value={form.guestName}
              maxLength={100}
              onChange={(e) => set({ guestName: e.target.value })}
            />
          )}
        </LabeledField>
        <LabeledField label="Số điện thoại">
          {(c) => (
            <Input
              placeholder="0901 234 567"
              inputMode="tel"
              autoComplete="off"
              {...c}
              value={form.phone}
              maxLength={30}
              onChange={(e) => set({ phone: e.target.value })}
            />
          )}
        </LabeledField>
        <LabeledField label="Số khách" required error={shown.guests}>
          {(c) => (
            <UnitInput
              {...c}
              unit="người"
              min={1}
              max={500}
              value={form.guests}
              onChange={(e) => set({ guests: e.target.value })}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Giờ tới">
        <div className="grid grid-cols-2 gap-3">
          <LabeledField label="Ngày">
            {(c) => (
              <DayField
                {...c}
                label="Ngày tới"
                first={today}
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
      </FormSection>
    </EditorSheet>
  )
}
