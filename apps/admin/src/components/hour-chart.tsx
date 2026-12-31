import type { HourView } from '@/api/generated/api'
import { BarChart } from '@/components/bar-chart'
import { placeOf } from '@/lib/compare'
import { formatVnd } from '@/lib/format'

type Props = {
  hours: HourView[]
  /** Cùng ngày tuần trước, vẽ thành vạch ngang để so. */
  before?: HourView[]
  inset?: boolean
}

/** Bán được theo giờ khách trả xong. */
export function HourChart({ hours, before = [], inset = false }: Props) {
  if (hours.length === 0) return null
  const byPlace = new Map(hours.map((h) => [placeOf(h.hour), h]))
  const was = new Map(before.map((h) => [placeOf(h.hour), h.sales]))
  const places = [...byPlace.keys(), ...was.keys()]
  // Ít giờ quá thì cột to như khối; giữ ít nhất tám cột để vẫn đọc ra là một ngày.
  const last = Math.min(23, Math.max(...places, Math.min(...places) + 7))
  const first = Math.max(0, Math.min(Math.min(...places), last - 7))
  const many = last - first > 11
  return (
    <BarChart
      title="Bán theo giờ"
      inset={inset}
      {...(was.size > 0 && { wasLabel: 'Tuần trước' })}
      bars={Array.from({ length: last - first + 1 }, (_, i) => {
        const hour = (first + i + 4) % 24
        const h = byPlace.get(first + i)
        const old = was.get(first + i)
        return {
          key: String(hour),
          label: many && i % 2 === 1 ? '' : `${hour}h`,
          value: h?.sales ?? 0,
          was: old,
          text: `${hour} giờ: ${formatVnd(h?.sales ?? 0)}, ${h?.orders ?? 0} đơn${old === undefined ? '' : `, tuần trước ${formatVnd(old)}`}`,
        }
      })}
    />
  )
}
