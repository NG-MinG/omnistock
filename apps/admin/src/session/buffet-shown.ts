import { useQueries } from '@tanstack/react-query'
import { getGetStoreRulesQueryOptions, useListStores } from '@/api/generated/api'
import { servesFood } from '@/lib/wording'
import { useTenant } from './tenant'

/** Có cửa hàng nào bán vé buffet không, cho màn hình không gắn với cửa hàng nào. */
export function useSellsBuffet(): boolean {
  const food = servesFood(useTenant().trade)
  const stores = useListStores({ query: { enabled: food } })
  const rules = useQueries({
    queries: food ? (stores.data ?? []).map((s) => getGetStoreRulesQueryOptions(s.id)) : [],
  })
  return rules.some((r) => r.data && !r.data.hidden.includes('SHOW_BUFFET'))
}
