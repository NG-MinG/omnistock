import {
  type StoreRules,
  useGetMyShift,
  useGetStoreRules,
  useListStores,
} from '@/api/generated/api'
import { type Page, pagesOf } from './pages'
import { can } from './rights'
import { does, useTenant } from './tenant'

/** Mặc định của máy chủ; chỉ dùng trong lúc chờ tải (docs/specs/TEN-9). */
const STANDARD: StoreRules = {
  kitchenUndoMinutes: 2,
  bookingShownHours: 3,
  returnDays: 30,
  expirySoonDays: 7,
  webOrderWaitsMinutes: 30,
  guestDetailsKeptDays: 30,
  pettyCash: 0,
  cookStart: true,
  serveFirst: false,
  closeWhenPaid: true,
  guestInvoiceHours: 0,
  hidden: ['SHOW_APPOINTMENTS', 'SHOW_QUOTES', 'SHOW_BUFFET'],
}

/** Các mức đang áp ở một cửa hàng, để màn hình nói đúng con số. */
export function useRules(storeId: string): StoreRules {
  const rules = useGetStoreRules(storeId, { query: { enabled: storeId !== '' } })
  return rules.data ?? STANDARD
}

/** Mục của người này ở cửa hàng đang mở, đã bỏ phần cửa hàng không dùng. */
export const useMyPages = (store: string | undefined): Page[] => useKnownPages(store).pages

/** Trang mở đầu. Chưa biết phần nào đang ẩn thì chờ, kẻo dẫn vào đúng phần đó. */
export function useHome(): Page['to'] | null {
  const { pages, known } = useKnownPages(undefined)
  return known ? (pages[0]?.to ?? '/shops/$tenantId/menu') : null
}

function useKnownPages(store: string | undefined) {
  const tenant = useTenant()
  const isShop = tenant.kind === 'SHOP' && !tenant.supportUntil
  const stores = useListStores({ query: { enabled: isShop } })
  const id = isShop ? (store ?? stores.data?.[0]?.id ?? '') : ''
  const rules = useGetStoreRules(id, { query: { enabled: id !== '' } })
  const mine = useGetMyShift(id, {
    query: { enabled: id !== '' && does(tenant, 'MANAGER', 'CASHIER') && !can(tenant, 'SHIFT') },
  })
  const hidden = rules.data?.hidden ?? []
  return {
    pages: pagesOf(tenant, !!mine.data?.shift).filter(
      (p) => !('feature' in p) || !hidden.includes(p.feature),
    ),
    // Hỏi không được thì vẫn phải vào được trang nào đó.
    known: !isShop || stores.isError || stores.data?.length === 0 || !!rules.data || rules.isError,
  }
}
