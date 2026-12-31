import type { SettingView, SettingViewName } from '@/api/generated/api'

/** Trống là cả cửa hàng. */
export type Scope = string

/** `null`: trả về mức bên trên. `''`: người dùng vừa xóa trắng ô. Không có tên: chưa đụng tới. */
export type Draft = Partial<Record<SettingViewName, number | null | ''>>

/** Mức đặt riêng ở đúng nơi đang mở. */
export const ownOf = (s: SettingView, scope: Scope): number | null =>
  (scope ? s.stores.find((o) => o.storeId === scope)?.value : s.shop) ?? null

/** Mức đang dùng khi nơi này không đặt gì. */
export const inheritedOf = (s: SettingView, scope: Scope): number =>
  (scope ? s.shop : null) ?? s.standard

export function levelOf(s: SettingView, scope: Scope, draft: Draft): number | '' {
  const typed = draft[s.name]
  const own = typed === undefined ? ownOf(s, scope) : typed
  return own ?? inheritedOf(s, scope)
}

/** Gõ trở lại số cũ thì không còn là thay đổi; gõ đúng mức chung thì thôi đặt riêng. */
export function changed(
  draft: Draft,
  s: SettingView,
  scope: Scope,
  value: number | null | '',
): Draft {
  const { [s.name]: _, ...rest } = draft
  const next = value === inheritedOf(s, scope) ? null : value
  return next === ownOf(s, scope) ? rest : { ...rest, [s.name]: next }
}

export const isWrong = (s: SettingView, value: number | '') =>
  value === '' || value < s.min || value > s.max
