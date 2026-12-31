import { X } from 'lucide-react'
import { useState } from 'react'
import {
  type AppointmentView,
  putAppointment,
  type StoreView,
  useGetStoreMenu,
  useListWorkers,
} from '@/api/generated/api'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { withTickets } from '@/features/selling/buffet'
import { clockOf, slots, spanLabel, startOf } from '@/lib/booking-time'
import { businessDay } from '@/lib/format'
import { useSaving } from '@/lib/use-saving'
import { isOff } from './days-off'

type Props = {
  store: StoreView
  date: string
  appointment?: AppointmentView
  onClose: () => void
}

const LATER = 'LATER'
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240]
const MOST = 10

/** Ghi hoặc sửa một lịch hẹn. */
export function AppointmentSheet({ store, date, appointment, onClose }: Props) {
  const today = businessDay()
  const workers = useListWorkers(store.id)
  const menu = useGetStoreMenu(store.id)
  const [id] = useState(() => appointment?.id ?? crypto.randomUUID())
  const [before] = useState(() => ({
    guestName: appointment?.guestName ?? '',
    phone: appointment?.phone ?? '',
    services: (appointment?.services ?? []).map((s) => ({ id: s.itemId, name: s.name })),
    day: appointment ? businessDay(Date.parse(appointment.startsAt)) : date < today ? today : date,
    clock: appointment ? clockOf(appointment.startsAt) : '',
    minutes: appointment?.minutes ?? 60,
    workerId: appointment?.workerId ?? LATER,
    note: appointment?.note ?? '',
  }))
  const [form, setForm] = useState(before)
  const set = (part: Partial<typeof before>) => setForm((now) => ({ ...now, ...part }))
  const [missing, setMissing] = useState(false)
  const picked = workers.data?.find((w) => w.id === form.workerId)
  const off = picked && isOff(picked, form.day) ? `${picked.name} nghỉ ngày này` : undefined
  const problems = {
    guestName: form.guestName.trim() ? undefined : 'Nhập tên khách',
    clock: form.clock ? undefined : 'Chọn giờ hẹn',
  }
  const shown = missing ? problems : { guestName: undefined, clock: undefined }
  const offered = (menu.data ? withTickets(menu.data).categories : []).flatMap((c) =>
    c.items
      .filter((i) => i.service && !form.services.some((s) => s.id === i.id))
      .map((i) => ({ value: i.id, label: i.name, group: c.name })),
  )

  const { saving, problem, submit } = useSaving(async () => {
    setMissing(true)
    if (problems.guestName || problems.clock || off) return undefined
    // Giữ nguyên giờ cũ tới từng giây, kẻo sửa ghi chú của lịch đang trễ lại thành đổi giờ.
    const moved = form.day !== before.day || form.clock !== before.clock
    await putAppointment(store.id, id, {
      guestName: form.guestName.trim(),
      phone: form.phone.trim() || null,
      startsAt: appointment && !moved ? appointment.startsAt : startOf(form.day, form.clock),
      minutes: form.minutes,
      workerId: form.workerId === LATER ? null : form.workerId,
      serviceIds: form.services.map((s) => s.id),
      note: form.note.trim() || null,
      version: appointment?.version ?? null,
    })
    toast.add({ type: 'success', title: `Đã ghi lịch cho ${form.guestName.trim()}` })
    onClose()
    return undefined
  })

  return (
    <EditorSheet
      title={appointment ? 'Sửa lịch hẹn' : 'Ghi lịch hẹn'}
      submitLabel={appointment ? 'Lưu' : 'Ghi lịch'}
      dirty={JSON.stringify(form) !== JSON.stringify(before)}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      aside={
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
          <LabeledField label="Ghi chú">
            {(c) => (
              <Input
                placeholder="Ví dụ: da đầu nhạy cảm"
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
      <FormSection title="Giờ hẹn">
        <div className="grid grid-cols-2 gap-3">
          <LabeledField label="Ngày">
            {(c) => (
              <DayField
                {...c}
                label="Ngày hẹn"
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
          <LabeledField label="Làm trong">
            {(c) => (
              <PickOne
                {...c}
                value={String(form.minutes)}
                options={[...new Set([...LENGTHS, form.minutes])].map((m) => ({
                  value: String(m),
                  label: spanLabel(m),
                }))}
                onChange={(m) => set({ minutes: Number(m) })}
              />
            )}
          </LabeledField>
          <LabeledField label="Người làm" error={off}>
            {(c) => (
              <PickOne
                {...c}
                value={form.workerId}
                options={[
                  { value: LATER, label: 'Chọn sau' },
                  ...(workers.data ?? [])
                    .filter((w) => w.active || w.id === before.workerId)
                    .map((w) => ({
                      value: w.id,
                      label: w.name,
                      ...(isOff(w, form.day) && { detail: 'Nghỉ ngày này' }),
                    })),
                ]}
                onChange={(workerId) => set({ workerId })}
              />
            )}
          </LabeledField>
        </div>
      </FormSection>
      <FormSection title="Dịch vụ">
        {form.services.length > 0 && (
          <ul className="flex flex-col divide-y">
            {form.services.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-1">
                <span className="line-clamp-2 min-w-0 flex-1 font-normal">{s.name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Bỏ ${s.name}`}
                  onClick={() => set({ services: form.services.filter((x) => x.id !== s.id) })}
                >
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {menu.data && offered.length + form.services.length === 0 ? (
          <p className="text-muted-foreground">Chưa có dịch vụ nào trong danh mục hàng.</p>
        ) : (
          form.services.length < MOST && (
            <LabeledField label="Thêm dịch vụ">
              {(c) => (
                <PickOne
                  {...c}
                  value=""
                  placeholder="Chọn dịch vụ"
                  options={offered}
                  onChange={(value) => {
                    const picked = offered.find((o) => o.value === value)
                    if (picked) {
                      set({ services: [...form.services, { id: value, name: picked.label }] })
                    }
                  }}
                />
              )}
            </LabeledField>
          )
        )}
      </FormSection>
    </EditorSheet>
  )
}
