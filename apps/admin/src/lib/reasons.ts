import { type ShopReasonsUsedFor, useListReasons } from '@/api/generated/api'

const OWN = 'own:'
/** Lý do có sẵn, hoặc lý do cửa hàng tự thêm ở Thiết lập. */
export type ReasonChoice<T extends string> = T | `own:${string}`

/** Chữ cửa hàng tự thêm cho một việc. Chưa tải được thì coi như không có: lý do có sẵn vẫn đủ dùng. */
export const useShopReasons = (use: ShopReasonsUsedFor): string[] =>
  useListReasons().data?.find((r) => r.usedFor === use)?.labels ?? []

/** Có sẵn trước, của cửa hàng sau, "Lý do khác" cuối cùng. */
export function useReasonChoices<T extends string>(
  use: ShopReasonsUsedFor,
  builtIn: Record<T, string>,
): { value: ReasonChoice<T>; label: string }[] {
  const own = useShopReasons(use)
  const known = (Object.keys(builtIn) as T[]).map((value) => ({ value, label: builtIn[value] }))
  return [
    ...known.filter((o) => o.value !== 'OTHER'),
    ...own.map((label) => ({ value: `own:${label}` as const, label })),
    ...known.filter((o) => o.value === 'OTHER'),
  ]
}

/** Máy chủ chỉ biết lý do có sẵn, nên lý do của cửa hàng gửi thành "khác" kèm đúng chữ đó. */
export function reasonToSend<T extends string>(
  choice: ReasonChoice<T>,
  note: string,
): { reason: T | 'OTHER'; note: string } {
  const written = note.trim()
  if (!choice.startsWith(OWN)) return { reason: choice as T, note: written }
  const label = choice.slice(OWN.length)
  return { reason: 'OTHER', note: written ? `${label}: ${written}` : label }
}

/** Máy chủ nhận 200 ký tự; chừa chỗ cho lý do của cửa hàng đứng trước. */
export const NOTE_LIMIT = 150

/** "Lý do khác" mà đã ghi rõ thì chỉ cần câu ghi rõ. */
export const sayReason = (label: string, said: { reason?: string | null; note?: string | null }) =>
  !said.note ? label : said.reason === 'OTHER' ? said.note : `${label}: ${said.note}`
