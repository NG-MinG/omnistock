import { useListMembers, useListPriceChanges, useListStores } from '@/api/generated/api'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { channelOf } from '@/lib/channels'
import { formatDateTime, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

export function PriceHistory({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const changes = useListPriceChanges(itemId)
  const stores = useListStores()
  const members = useListMembers({ query: { enabled: can(useTenant(), 'STAFF') } })
  const storeName = (id: string) =>
    stores.data?.find((s) => s.id === id)?.name ?? say('Cửa hàng khác')
  const person = (id: string) => {
    const member = members.data?.find((m) => m.userId === id)
    return member?.name ?? member?.email ?? 'Người ngoài danh sách của bạn'
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lịch sử giá</DialogTitle>
          <DialogDescription>
            100 lần đổi gần nhất, mới nhất trước. Không ai sửa hay xóa được.
          </DialogDescription>
        </DialogHeader>
        {changes.isPending && <LoadingPage shape="rows" />}
        {changes.isError && !changes.data && (
          <LoadError error={changes.error} retry={() => void changes.refetch()} />
        )}
        <div className="max-h-[60dvh] overflow-y-auto">
          <Paged rows={changes.data ?? []} label="lịch sử giá" inset>
            {(rows) => (
              <ol className="divide-y">
                {rows.map((c) => (
                  <li
                    key={`${c.changedAt}-${c.storeId}-${c.channel}`}
                    className="flex justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block font-normal">
                        {c.channel
                          ? `Giá trên ${channelOf(c.channel).label}${c.storeId ? `, ${storeName(c.storeId)}` : ''}`
                          : c.storeId
                            ? storeName(c.storeId)
                            : 'Giá chung'}
                      </span>
                      <span className="block break-words text-muted-foreground">
                        {formatDateTime(c.changedAt)} · {person(c.changedBy)}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {c.price == null ? 'Bỏ giá riêng' : formatVnd(c.price)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Paged>
        </div>
      </DialogContent>
    </Dialog>
  )
}
