import { X } from 'lucide-react'
import { useGetStoreMenu, type WorkerView } from '@/api/generated/api'
import { DayField } from '@/components/day-field'
import { DayPicker } from '@/components/day-picker'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { UnitInput } from '@/components/unit-input'
import { withTickets } from '@/features/selling/buffet'
import { businessDay, formatDay, weekday } from '@/lib/format'
import { daysLabel } from '@/lib/hours'

const MOST_RATES = 100
const MOST_DAYS = 60

/** Ngày nghỉ đã qua không còn dùng để xếp khách. */
export const upcoming = (days: WorkerView['daysOff']) => {
  const today = businessDay()
  return (days ?? []).filter((d) => d >= today)
}

/** "Nghỉ CN, 2 mức riêng": thấy ngay ai có gì khác mà không phải mở ra. */
export function summaryOf(w: WorkerView): string {
  const weekly = w.weeklyOff ?? []
  const days = upcoming(w.daysOff).length
  const rates = (w.rates ?? []).length
  const off = weekly.length === 7 ? 'cả tuần' : daysLabel(weekly)
  const text = [
    weekly.length > 0 && `nghỉ ${off}`,
    days > 0 && `${days} ngày nghỉ lẻ`,
    rates > 0 && `${rates} mức riêng`,
  ]
    .filter(Boolean)
    .join(', ')
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Ngày nghỉ, mức riêng'
}

type Props = { storeId: string; worker: WorkerView; onChange: (part: Partial<WorkerView>) => void }

/** Ngày nghỉ và mức hoa hồng riêng cho từng dịch vụ của một người. */
export function WorkerDetails({ storeId, worker, onChange }: Props) {
  const menu = useGetStoreMenu(storeId)
  const today = businessDay()
  const rates = worker.rates ?? []
  const daysOff = upcoming(worker.daysOff)
  const services = (menu.data ? withTickets(menu.data).categories : []).flatMap((c) =>
    c.items.filter((i) => i.service).map((i) => ({ value: i.id, label: i.name, group: c.name })),
  )
  const offered = services.filter((s) => !rates.some((r) => r.itemId === s.value))
  const nameOf = (id: string) =>
    services.find((s) => s.value === id)?.label ?? (menu.data ? 'Dịch vụ đã ngừng bán' : '…')
  return (
    <div className="col-span-full flex flex-col gap-4 rounded-lg border p-3">
      <DayPicker
        legend="Nghỉ hằng tuần"
        days={worker.weeklyOff ?? []}
        onChange={(weeklyOff) => onChange({ weeklyOff })}
      />
      <LabeledField label="Ngày nghỉ khác">
        {(c) => (
          <div className="flex flex-col gap-2">
            {daysOff.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {daysOff.map((d) => (
                  <li
                    key={d}
                    className="flex h-9 items-center rounded-lg bg-tint pl-3 font-normal text-tint-ink tabular-nums pointer-coarse:h-11"
                  >
                    {weekday(d)}, {formatDay(d).slice(0, 5)}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Bỏ ngày nghỉ ${formatDay(d)}`}
                      onClick={() => onChange({ daysOff: daysOff.filter((x) => x !== d) })}
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {daysOff.length < MOST_DAYS && (
              <DayField
                {...c}
                label="Thêm ngày nghỉ"
                empty="Chọn ngày"
                first={today}
                value=""
                onChange={(day) => onChange({ daysOff: [...new Set([...daysOff, day])].sort() })}
              />
            )}
          </div>
        )}
      </LabeledField>
      {rates.length > 0 && (
        <ul aria-label="Mức riêng" className="flex flex-col gap-2">
          {rates.map((r) => {
            const name = nameOf(r.itemId)
            return (
              <li key={r.itemId} className="flex items-center gap-2">
                <span className="line-clamp-2 min-w-0 flex-1 font-normal" title={name}>
                  {name}
                </span>
                <UnitInput
                  aria-label={`Hoa hồng ${name}`}
                  unit="%"
                  width="w-32 shrink-0 bg-card sm:w-40"
                  maxLength={3}
                  value={`${r.percent}`}
                  onChange={(e) => {
                    const percent = Math.min(100, Number(e.target.value.replace(/\D/g, '')))
                    onChange({
                      rates: rates.map((x) => (x.itemId === r.itemId ? { ...x, percent } : x)),
                    })
                  }}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Bỏ mức riêng ${name}`}
                  onClick={() => onChange({ rates: rates.filter((x) => x.itemId !== r.itemId) })}
                >
                  <X aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      {offered.length > 0 && rates.length < MOST_RATES && (
        <LabeledField label="Hoa hồng riêng cho">
          {(c) => (
            <PickOne
              {...c}
              value=""
              placeholder="Chọn dịch vụ"
              options={offered}
              onChange={(itemId) =>
                onChange({
                  rates: [...rates, { itemId, percent: worker.commissionPercent ?? 0 }],
                })
              }
            />
          )}
        </LabeledField>
      )}
    </div>
  )
}
