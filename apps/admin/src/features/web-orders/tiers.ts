import type { DistanceFee } from '@/api/generated/api'

export type TierForm = { id: string; km: string; fee: number | null }

export const MOST_TIERS = 10
export const FURTHEST_KM = 50
const DEAREST = 1_000_000

export const tierForms = (fees: DistanceFee[]): TierForm[] =>
  fees.map((f) => ({ id: crypto.randomUUID(), km: String(f.km), fee: f.fee }))

export const newTier = (): TierForm => ({ id: crypto.randomUUID(), km: '', fee: null })

/** Câu báo sai đầu tiên, hoặc không có gì. */
export function wrongTiers(tiers: TierForm[]): string | undefined {
  if (tiers.length === 0) return 'Thêm ít nhất một bậc phí'
  let before = 0
  for (const t of tiers) {
    const km = Number(t.km)
    if (!t.km || t.fee === null) return 'Nhập đủ số km và phí của từng bậc'
    if (km < 1 || km > FURTHEST_KM) return `Số km từ 1 tới ${FURTHEST_KM}`
    if (km <= before) return 'Bậc sau phải xa hơn bậc trước'
    if (t.fee > DEAREST) return 'Phí mỗi bậc tối đa 1.000.000 ₫'
    before = km
  }
  return undefined
}

export const feesOf = (tiers: TierForm[]): DistanceFee[] =>
  tiers.map((t) => ({ km: Number(t.km), fee: t.fee ?? 0 }))

/** Phí của quãng đường này; trống là xa hơn bậc cuối. Khớp với cách máy chủ tính. */
export const feeAt = (fees: DistanceFee[], metres: number) =>
  fees.find((f) => metres <= f.km * 1000)?.fee
