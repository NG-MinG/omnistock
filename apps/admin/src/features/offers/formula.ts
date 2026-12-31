import type { FormulaLine, ProgramRequest, ProgramView } from '@/api/generated/api'
import { formatDigits, formatVnd, shiftDay } from '@/lib/format'
import { DAYS } from '@/lib/hours'
import { say } from '@/lib/wording'

const MOST_PERMILLE = 200
/** Sau khi nhân, máy chủ không nhận mức nào quá 30%. */
const MOST_BOOSTED = 300
export const MOST_TIERS = 5
export const MOST_RATES = 200
export const MOST_BOOSTS = 20
export const LONGEST_BOOST = 92
export const FACTORS = [15, 20, 30, 50]
const STEP = 1000

/** 15 phần nghìn là "1,5". */
export const decimal = (tenths: number) => String(tenths / 10).replace('.', ',')
export const percentText = (permille: number) => `${decimal(permille)}%`
export const factorText = (tenths: number) => `×${decimal(tenths)}`
/** 100.000 đồng thì phần nghìn nào cũng ra số chẵn, không cần làm tròn. */
export const exampleText = (permille: number) =>
  permille === 0
    ? 'Không tích điểm'
    : `Mua ${formatVnd(100_000)} được ${formatDigits(permille * 100)} điểm`

/** "1,5" hay "1.5" là 15 phần nghìn; quá một số lẻ thì null. */
export function permilleOf(text: string): number | null {
  const typed = /^(\d{1,3})(?:[.,](\d))?$/.exec(text.trim())
  return typed ? Number(typed[1]) * 10 + Number(typed[2] ?? 0) : null
}
export const cleanPercent = (text: string) => text.replace(/[^\d.,]/g, '')

type Keyed = { key: string }
export type TierRow = Keyed & { name: string; minSpent: number | null; percent: string }
export type RateRow = Keyed & {
  itemId: string | null
  categoryId: string | null
  name: string
  percent: string
}
export type BoostRow = Keyed & {
  name: string
  tenths: number
  startsOn: string
  endsOn: string
  clock: { from: string; to: string } | null
  days: number[]
  /** Trống là mọi cửa hàng. */
  storeIds: string[] | null
}
export type Draft = {
  enabled: boolean
  months: string
  tiers: TierRow[]
  rates: RateRow[]
  boosts: BoostRow[]
  minBill: number | null
  maxPoints: number | null
  minUse: number | null
  maxUsePercent: string
}

const keyed = <T>(row: T): T & Keyed => ({ ...row, key: crypto.randomUUID() })

export const newTier = (): TierRow => keyed({ name: '', minSpent: null, percent: '' })
export const newBoost = (today: string): BoostRow =>
  keyed({
    name: '',
    tenths: 20,
    startsOn: today,
    endsOn: shiftDay(today, 6),
    clock: null,
    days: DAYS,
    storeIds: null,
  })
export const newRate = (row: Omit<RateRow, 'key' | 'percent'>): RateRow =>
  keyed({ ...row, percent: '' })

export const draftOf = (p: ProgramView): Draft => ({
  enabled: p.enabled,
  months: String(p.months),
  tiers: p.tiers.map((t) =>
    keyed({ name: t.name, minSpent: t.minSpent, percent: decimal(t.permille) }),
  ),
  rates: p.rates.map((r) =>
    keyed({
      itemId: r.itemId ?? null,
      categoryId: r.categoryId ?? null,
      name: r.name,
      percent: decimal(r.permille),
    }),
  ),
  boosts: p.boosts.map(({ boost: b }) =>
    keyed({
      name: b.name,
      tenths: b.tenths,
      startsOn: b.startsOn,
      endsOn: b.endsOn,
      clock: b.from && b.to ? { from: b.from.slice(0, 5), to: b.to.slice(0, 5) } : null,
      days: b.days,
      storeIds: b.storeIds.length > 0 ? b.storeIds : null,
    }),
  ),
  minBill: p.limits.minBill || null,
  maxPoints: p.limits.maxPoints ?? null,
  minUse: p.limits.minUse,
  maxUsePercent: String(p.limits.maxUsePercent),
})

/** Cả bộ luật: máy chủ thay trọn, nên phần không sửa cũng phải gửi lại. */
export const requestOf = (d: Draft, version: number | null | undefined): ProgramRequest => ({
  enabled: d.enabled,
  months: Number(d.months),
  tiers: d.tiers.map((t) => ({
    name: t.name.trim(),
    minSpent: t.minSpent ?? 0,
    permille: permilleOf(t.percent) ?? 0,
  })),
  rates: d.rates.map((r) => ({
    itemId: r.itemId,
    categoryId: r.categoryId,
    permille: permilleOf(r.percent) ?? 0,
  })),
  boosts: d.boosts.map((b) => ({
    name: b.name.trim(),
    tenths: b.tenths,
    startsOn: b.startsOn,
    endsOn: b.endsOn,
    from: b.clock?.from ?? null,
    to: b.clock?.to ?? null,
    days: b.days,
    storeIds: b.storeIds ?? [],
  })),
  limits: {
    minBill: d.minBill ?? 0,
    maxPoints: d.maxPoints,
    minUse: d.minUse ?? 0,
    maxUsePercent: Number(d.maxUsePercent),
  },
  version: version ?? null,
})

/** Báo đúng chỗ sai trước khi gửi; máy chủ vẫn kiểm lại. */
export function check(d: Draft): string | undefined {
  if (!(Number(d.months) >= 1 && Number(d.months) <= 36)) {
    return 'Điểm dùng được từ 1 tới 36 tháng'
  }
  return checkTiers(d.tiers) ?? checkRates(d.rates) ?? checkBoosts(d.boosts) ?? checkLimits(d)
}

const badPercent = (text: string) => {
  const permille = permilleOf(text)
  return permille === null || permille > MOST_PERMILLE
}

function checkTiers(rows: TierRow[]): string | undefined {
  for (const [i, r] of rows.entries()) {
    const name = r.name.trim()
    if (!name) return `Nhập tên hạng ${i + 1}`
    if (badPercent(r.percent)) return `${name}: tích từ 0 tới 20%, lẻ tới 0,1%`
    const lower = rows[i - 1]
    if (!lower) continue
    if ((r.minSpent ?? 0) <= (lower.minSpent ?? 0)) {
      return `${name}: phải mua nhiều hơn ${lower.name.trim()}`
    }
    if ((permilleOf(r.percent) ?? 0) < (permilleOf(lower.percent) ?? 0)) {
      return `${name}: không được tích ít hơn ${lower.name.trim()}`
    }
  }
  return undefined
}

function checkRates(rows: RateRow[]): string | undefined {
  const bad = rows.find((r) => badPercent(r.percent))
  return bad && `${bad.name}: tích từ 0 tới 20%, lẻ tới 0,1%`
}

function checkBoosts(rows: BoostRow[]): string | undefined {
  for (const [i, b] of rows.entries()) {
    const name = b.name.trim()
    if (!name) return `Nhập tên đợt ${i + 1}`
    if (b.endsOn < b.startsOn) return `${name}: ngày kết thúc phải sau ngày bắt đầu`
    if (b.endsOn >= shiftDay(b.startsOn, LONGEST_BOOST)) return `${name}: dài nhất 92 ngày`
    if (b.clock && !(b.clock.from && b.clock.to)) return `${name}: nhập đủ giờ`
    if (b.clock && b.clock.from === b.clock.to) return `${name}: hai giờ phải khác nhau`
    if (b.days.length === 0) return `${name}: chọn ít nhất một ngày trong tuần`
    if (b.storeIds?.length === 0) return say(`${name}: chọn ít nhất một cửa hàng`)
  }
  return undefined
}

function checkLimits(d: Draft): string | undefined {
  if (d.maxPoints === 0) return 'Trần mỗi bill phải lớn hơn 0, hoặc để trống'
  if (!d.minUse || d.minUse % STEP !== 0) return 'Dùng ít nhất theo nghìn: 1.000, 2.000…'
  const share = Number(d.maxUsePercent)
  return share >= 1 && share <= 100 ? undefined : 'Điểm trả được từ 1 tới 100% bill'
}

/** Mức cao nhất một bill có thể được, để chủ quán thấy trước khi lưu. */
export function highestText(d: Draft, today: string): string {
  if (!d.enabled) return 'Khách không tích thêm. Điểm cũ vẫn dùng được.'
  const rate = Math.max(...[...d.tiers, ...d.rates].map((r) => permilleOf(r.percent) ?? 0))
  const factor = Math.max(10, ...d.boosts.filter((b) => b.endsOn >= today).map((b) => b.tenths))
  const highest = Math.min((rate * factor) / 10, MOST_BOOSTED)
  const cap = d.maxPoints
    ? `nhiều nhất ${formatDigits(d.maxPoints)} điểm mỗi bill`
    : 'không có trần'
  return `Cao nhất ${percentText(Math.round(highest * 10) / 10)} tiền món, ${cap}.`
}

/** Vì sao món được chừng ấy: "Nhóm 5%, Tết ×2". */
export function reasonText(l: FormulaLine, tier: string | undefined): string {
  const from = {
    TIER: tier ? `Hạng ${tier}` : 'Theo hạng',
    ITEM: 'Mức riêng',
    CATEGORY: 'Theo nhóm',
  }
  const rate = `${from[l.basis]} ${percentText(l.permille)}`
  return l.boostName ? `${rate}, ${l.boostName} ${factorText(l.tenths)}` : rate
}
