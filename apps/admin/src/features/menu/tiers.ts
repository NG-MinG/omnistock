import type { QuantityPrice } from '@/api/generated/api'

export const MAX_TIERS = 5

/** Một dòng đang gõ: ô có thể còn trống. */
export type TierDraft = { id: string; from: number | null; price: number | null }

export const toDrafts = (tiers: QuantityPrice[] | null | undefined): TierDraft[] =>
  (tiers ?? []).map((t) => ({ ...t, id: crypto.randomUUID() }))

/** Dòng bỏ trống cả hai ô coi như không có. */
const filled = (drafts: TierDraft[]) => drafts.filter((t) => t.from != null || t.price != null)

export const toTiers = (drafts: TierDraft[]): QuantityPrice[] =>
  filled(drafts).map((t) => ({ from: t.from ?? 0, price: t.price ?? 0 }))

/** Câu báo mức nào chưa đúng; undefined là lưu được. Cùng quy tắc với máy chủ. */
export function tiersProblem(drafts: TierDraft[], price: number | null | undefined) {
  let before: TierDraft | undefined
  for (const tier of filled(drafts)) {
    if (tier.from == null || tier.price == null) return 'Giá sỉ: nhập đủ số lượng và giá'
    if (!Number.isInteger(tier.from) || tier.from < 2 || tier.from > 99_999) {
      return 'Giá sỉ: số lượng từ 2 tới 99.999'
    }
    if (price != null && tier.price >= price) return 'Giá sỉ phải thấp hơn giá bán'
    if (before?.from != null && tier.from <= before.from) return 'Giá sỉ: số lượng phải tăng dần'
    if (before?.price != null && tier.price >= before.price) {
      return 'Giá sỉ: mua nhiều hơn thì giá phải thấp hơn'
    }
    before = tier
  }
  return undefined
}
