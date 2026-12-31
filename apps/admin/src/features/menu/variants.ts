import type { ProductView, VariantView } from '@/api/generated/api'
import { splitCodes } from '@/lib/barcode'

export type AxisDraft = { id: string; name: string; values: { id: string; text: string }[] }
/** `price` trống là theo giá chung của sản phẩm. `saved`: đã có trên máy chủ, không bỏ được. */
export type VariantDraft = {
  id: string
  price: number | null
  codes: string
  active: boolean
  saved: boolean
}
export type Drafts = Record<string, VariantDraft>
export type Row = { key: string; values: string[]; draft: VariantDraft }

const keyOf = (values: { id: string }[]) => values.map((v) => v.id).join('|')

/** Mọi tổ hợp giá trị, theo đúng thứ tự thuộc tính. */
export function combine(axes: AxisDraft[]): { id: string; text: string }[][] {
  return axes.reduce<{ id: string; text: string }[][]>(
    (rows, axis) =>
      rows.flatMap((row) => axis.values.filter((v) => v.text.trim()).map((v) => [...row, v])),
    [[]],
  )
}

/** Tổ hợp chưa có thì sinh mã một lần rồi giữ, để gửi lại không tạo biến thể thứ hai. */
export function withDrafts(axes: AxisDraft[], drafts: Drafts): Drafts {
  const next = { ...drafts }
  for (const values of combine(axes)) {
    next[keyOf(values)] ??= {
      id: crypto.randomUUID(),
      price: null,
      codes: '',
      active: true,
      saved: false,
    }
  }
  return next
}

export const rowsOf = (axes: AxisDraft[], drafts: Drafts): Row[] =>
  combine(axes).flatMap((values) => {
    const key = keyOf(values)
    const draft = drafts[key]
    return draft ? [{ key, values: values.map((v) => v.text.trim()), draft }] : []
  })

/** Loại mới mà tắt sẵn thì chưa cần tạo. */
export const toVariants = (rows: Row[], shared: number): VariantView[] =>
  rows
    .filter(({ draft }) => draft.saved || draft.active)
    .map(({ values, draft }) => ({
      id: draft.id,
      values,
      price: draft.price ?? shared,
      barcodes: splitCodes(draft.codes),
      active: draft.active,
    }))

export function readProduct(product: ProductView): {
  axes: AxisDraft[]
  drafts: Drafts
  price: number
} {
  const axes = product.axes.map((name, i) => ({
    id: crypto.randomUUID(),
    name,
    values: [...new Set(product.variants.map((v) => v.values[i] ?? ''))].map((text) => ({
      id: crypto.randomUUID(),
      text,
    })),
  }))
  const price = commonest(product.variants.map((v) => v.price))
  const known = new Map(product.variants.map((v) => [v.values.join('|'), v]))
  const drafts: Drafts = {}
  for (const values of combine(axes)) {
    const variant = known.get(values.map((v) => v.text).join('|'))
    drafts[keyOf(values)] = variant
      ? {
          id: variant.id,
          price: variant.price === price ? null : variant.price,
          codes: variant.barcodes.join(' '),
          active: variant.active,
          saved: true,
        }
      : { id: crypto.randomUUID(), price: null, codes: '', active: false, saved: false }
  }
  return { axes, drafts, price }
}

function commonest(prices: number[]): number {
  const count = new Map<number, number>()
  for (const p of prices) count.set(p, (count.get(p) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
}
