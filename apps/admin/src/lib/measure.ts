import type { ItemMeasure } from '@/api/generated/api'
import { isEan13 } from './barcode'
import { formatDigits } from './format'
import { formatQuantity } from './quantity'

export type Measure = NonNullable<ItemMeasure>

/** Sổ giữ gam, milimét, mililít; giá và ô nhập theo đơn vị lớn (docs/specs/CAT-12). */
export const MEASURES: Record<Measure, { unit: string; ask: string }> = {
  KILOGRAM: { unit: 'kg', ask: 'Số cân' },
  METER: { unit: 'm', ask: 'Số mét' },
  LITER: { unit: 'lít', ask: 'Số lít' },
}
const PER_UNIT = 1000
const MOST = 1_000_000

/** "/kg" đứng sau giá; mặt hàng thường thì không có gì. */
export const perUnit = (measure: ItemMeasure | undefined) =>
  measure ? `/${MEASURES[measure].unit}` : ''

/** 1250 -> "1,25 kg". Luôn theo đơn vị lớn để so được với giá. */
export function measuredText(measured: number, measure: ItemMeasure | undefined): string {
  if (!measure) return ''
  return formatQuantity(measured / PER_UNIT, MEASURES[measure].unit)
}

/** Tổng đã bán ở báo cáo: "12,5 kg", hoặc số phần với mặt hàng thường. */
export const soldText = (count: number, measured: number, measure: ItemMeasure | undefined) =>
  measure ? measuredText(measured, measure) : formatDigits(count)

/** "1,25" và "1.250" đều là một ký hai rưỡi: không ai cân nghìn ký một lần. */
export function parseMeasured(text: string): number | null {
  const plain = text.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,3})?$/.test(plain)) return null
  const measured = Math.round(Number(plain) * PER_UNIT)
  return measured >= 1 && measured <= MOST ? measured : null
}

/** Tem cân: số 2, sáu số mã hàng, năm số gam, số kiểm tra. */
export function readScaleLabel(code: string): { code: string; grams: number } | null {
  if (!code.startsWith('2') || !isEan13(code)) return null
  const grams = Number(code.slice(7, 12))
  return grams > 0 ? { code: code.slice(0, 7), grams } : null
}

type Coded = { measure?: ItemMeasure; goods?: { barcodes: string[] } | null }

/** Mã trùng nguyên vẹn thắng: mã nội bộ của cửa hàng cũng bắt đầu bằng 2. */
export function findScanned<T extends Coded>(items: T[], code: string) {
  const exact = items.find((i) => i.goods?.barcodes.includes(code))
  if (exact) return { item: exact }
  const label = readScaleLabel(code)
  const item =
    label && items.find((i) => i.measure === 'KILOGRAM' && i.goods?.barcodes.includes(label.code))
  return item ? { item, measured: label.grams } : undefined
}
