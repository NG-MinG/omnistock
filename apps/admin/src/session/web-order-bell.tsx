import { useEffect, useRef } from 'react'
import { useListStores, useListWebOrders } from '@/api/generated/api'
import { toast } from '@/components/ui/toast'

/**
 * Đơn web chờ quá lâu thì hết hạn, mà người bán thường đang ở màn khác. Báo một câu khi có đơn mới tới;
 * đơn có sẵn lúc mở trang thì thôi, số trên thanh bên đã nói.
 */
export function WebOrderBell({ store }: { store: string | undefined }) {
  const stores = useListStores()
  const id = store ?? stores.data?.[0]?.id ?? ''
  const orders = useListWebOrders(id, { query: { enabled: id !== '', refetchInterval: 15_000 } })
  const known = useRef<{ store: string; ids: Set<string> } | null>(null)
  useEffect(() => {
    if (!orders.data) return
    const waiting = orders.data.filter((o) => o.state === 'WAITING').map((o) => o.id)
    const before = known.current?.store === id ? known.current.ids : null
    known.current = { store: id, ids: new Set([...(before ?? []), ...waiting]) }
    const fresh = before ? waiting.filter((one) => !before.has(one)).length : 0
    if (fresh > 0) {
      toast.add({ type: 'info', title: `Có ${fresh} đơn web mới`, timeout: 15_000 })
    }
  }, [orders.data, id])
  return null
}
