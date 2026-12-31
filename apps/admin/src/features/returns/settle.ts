import type { ReturnableLine, TrackedItem } from '@/api/generated/api'

/** Số phần khách trả của từng dòng. */
export type Chosen = Readonly<Record<string, number>>

export const leftOf = (l: ReturnableLine) => l.quantity - l.returned

/**
 * Tiền hoàn của từng dòng, theo đúng cách máy chủ tính (docs/specs/ORD-6, quy tắc 5 và 6). Số này
 * được gửi kèm phiếu; máy chủ tính lại và từ chối nếu khác, nên không bao giờ hoàn sai số đã hiện.
 */
export function settle(lines: ReturnableLine[], chosen: Chosen, available: number) {
  let left = available
  const amounts = new Map<string, number>()
  for (const l of lines) {
    const quantity = chosen[l.lineId] ?? 0
    if (quantity === 0) continue
    const share = Math.floor((l.paid * (l.returned + quantity)) / l.quantity)
    const amount = Math.min(Math.max(share - l.refunded, 0), left)
    left -= amount
    amounts.set(l.lineId, amount)
  }
  return { amounts, total: available - left }
}

/** Một loại máy đang được trả, kèm các serial chọn được. */
export type ComingBack = {
  itemId: string
  name: string
  /** Số máy về lần này. */
  quantity: number
  /** Số serial buộc phải chọn: khách chỉ còn giữ chừng ấy máy nên số còn lại phải theo hàng về. */
  required: number
  serials: { id: string; serial: string }[]
  picked: string[]
}

/** Theo đúng cách máy chủ kiểm (docs/specs/INV-11, quy tắc 10). Về hết thì chọn sẵn cả. */
export function comingBack(
  items: TrackedItem[],
  back: { itemId: string; quantity: number }[],
  chosen: readonly string[],
): ComingBack[] {
  return items.flatMap((item) => {
    const quantity = back
      .filter((b) => b.itemId === item.itemId)
      .reduce((sum, b) => sum + b.quantity, 0)
    const free = item.serials.filter((s) => !s.returning)
    if (quantity === 0 || free.length === 0) return []
    const pending = item.serials.length - free.length
    const kept = item.quantity - pending - quantity
    const required = Math.min(quantity, Math.max(0, free.length - kept))
    return [
      {
        itemId: item.itemId,
        name: item.name,
        quantity,
        required,
        serials: free.map((s) => ({ id: s.id, serial: s.serial })),
        picked:
          required === free.length
            ? free.map((s) => s.id)
            : free.filter((s) => chosen.includes(s.id)).map((s) => s.id),
      },
    ]
  })
}

export function serialProblem(machines: ComingBack[]): string | undefined {
  for (const m of machines) {
    if (m.picked.length < m.required) return `Chọn serial của ${m.name} khách đang trả`
    if (m.picked.length > m.quantity) return `Chỉ trả ${m.quantity} ${m.name}, bỏ bớt serial`
  }
  return undefined
}
