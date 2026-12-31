import { useQuery } from '@tanstack/react-query'
import { Download, LockKeyhole, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { StoreView } from '@/api/generated/api'
import { http } from '@/api/http'
import { type Column, DataTable } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { SalesChannel } from '@/lib/channels'
import { downloadCsv } from '@/lib/csv'
import { formatDateTime } from '@/lib/format'
import { useAction } from '@/lib/use-action'

type StockRow = {
  id: string
  code: string
  label: string
  itemId: string
  itemName: string
  pieces: number
  sellableItems: number
  reservedItems: number
  buffer: number
  exportQuantity: number
}
type Reservation = {
  id: string
  channel: SalesChannel
  itemId: string
  itemName: string
  quantity: number
  until: string
}
type Snapshot = {
  channel: SalesChannel
  buffer: number
  bufferVersion: number | null
  rows: StockRow[]
  reservations: Reservation[]
}
const path = (storeId: string, channel: SalesChannel) =>
  `/api/v1/stores/${storeId}/channel-stock/${channel}`

/** Xuất lượng hàng an toàn theo SKU và giữ riêng tồn Flash Sale cho Shopee/TikTok. */
export function ChannelStock({ store }: { store: StoreView }) {
  const [channel, setChannel] = useState<SalesChannel>('SHOPEE')
  const [buffer, setBuffer] = useState('1')
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [until, setUntil] = useState(() =>
    new Date(Date.now() + 3_600_000 + 7 * 3_600_000).toISOString().slice(0, 16),
  )
  const [reservationId, setReservationId] = useState(() => crypto.randomUUID())
  const { run, busy } = useAction()
  const query = useQuery({
    queryKey: ['channel-stock', store.id, channel],
    queryFn: () => http<Snapshot>(path(store.id, channel)),
  })
  useEffect(() => {
    if (query.data) setBuffer(String(query.data.buffer))
  }, [query.data?.channel, query.data?.buffer])
  if (query.isPending) return <p className="p-5 text-muted-foreground">Đang tải tồn theo kênh…</p>
  if (query.isError)
    return (
      <div className="p-5">
        <p>Chưa tải được tồn theo kênh.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          Tải lại
        </Button>
      </div>
    )
  const data = query.data
  const rows = data.rows.map((row) => ({ ...row, id: row.itemId }))
  const columns: Column<StockRow>[] = [
    { key: 'sku', label: 'Mã sàn', cell: (row) => row.code, fixed: true },
    { key: 'item', label: 'Mặt hàng', cell: (row) => row.itemName },
    { key: 'sellable', label: 'Tồn có thể bán', cell: (row) => row.sellableItems, number: true },
    {
      key: 'reserved',
      label: 'Đang giữ',
      cell: (row) => row.reservedItems,
      number: true,
      extra: true,
    },
    { key: 'export', label: 'Số lượng xuất', cell: (row) => row.exportQuantity, number: true },
  ]
  const selected = data.rows.flatMap((row) => {
    const quantity = Number(quantities[row.itemId] || 0)
    return quantity > 0 ? [{ itemId: row.itemId, quantity }] : []
  })
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Kênh
          <select
            className="h-10 rounded-lg border border-input bg-card px-3"
            value={channel}
            onChange={(event) => setChannel(event.target.value as SalesChannel)}
          >
            <option value="SHOPEE">Shopee</option>
            <option value="TIKTOK_SHOP">TikTok Shop</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Vùng đệm
          <select
            className="h-10 rounded-lg border border-input bg-card px-3"
            value={buffer}
            onChange={(event) => setBuffer(event.target.value)}
          >
            {[0, 1, 2, 3, 5, 10].map((n) => (
              <option key={n} value={n}>
                {n} phần
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={busy}
          variant="outline"
          onClick={() =>
            void run(
              'Chưa lưu được vùng đệm',
              () =>
                http<Snapshot>(`${path(store.id, channel)}/buffer`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ quantity: Number(buffer), version: data.bufferVersion }),
                }),
              'Đã lưu vùng đệm',
            )
          }
        >
          Lưu vùng đệm
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv(
              `ton-${channel.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`,
              [
                [
                  'Mã sàn',
                  'Mặt hàng',
                  'Hệ số quy đổi',
                  'Tồn có thể bán',
                  'Đang giữ',
                  'Vùng đệm',
                  'Số lượng xuất',
                ],
                ...data.rows.map((row) => [
                  row.code,
                  row.itemName,
                  row.pieces,
                  row.sellableItems,
                  row.reservedItems,
                  row.buffer,
                  row.exportQuantity,
                ]),
              ],
            )
          }
        >
          <Download aria-hidden />
          Xuất CSV
        </Button>
      </div>
      <DataTable
        label="Tồn theo kênh"
        columns={columns}
        groups={[
          {
            key: channel,
            title: channel === 'SHOPEE' ? 'Shopee' : 'TikTok Shop',
            rows,
            empty: 'Chưa có mã hàng đã ghép và đang bán ở kênh này.',
          },
        ]}
        phone={(row) => (
          <div>
            <strong>{row.label}</strong>
            <p className="text-muted-foreground">
              Có thể xuất {row.exportQuantity} · đang giữ {row.reservedItems}
            </p>
          </div>
        )}
      />
      <div className="rounded-xl border border-border p-4 space-y-3">
        <h2 className="font-medium">Giữ tồn Flash Sale</h2>
        <p className="text-sm text-muted-foreground">
          Chọn số phần theo từng mặt hàng. Lượng giữ bị trừ khỏi tồn bán được cho đơn mới cho tới
          khi hết hạn hoặc đóng đợt.
        </p>
        <div className="grid gap-2">
          {data.rows.map((row) => (
            <div
              key={row.itemId}
              className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm"
            >
              <span>
                {row.label}{' '}
                <span className="text-muted-foreground">· còn {row.exportQuantity}</span>
              </span>
              <Input
                aria-label={`Giữ ${row.itemName}`}
                className="max-w-28"
                type="number"
                min="0"
                max={row.exportQuantity}
                value={quantities[row.itemId] ?? ''}
                onChange={(event) =>
                  setQuantities((current) => ({ ...current, [row.itemId]: event.target.value }))
                }
              />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1 text-sm">
            <span>Giữ đến (giờ Việt Nam)</span>
            <Input
              type="datetime-local"
              value={until}
              onChange={(event) => setUntil(event.target.value)}
            />
          </div>
          <Button
            disabled={busy || selected.length === 0}
            onClick={() =>
              void run(
                'Chưa giữ được tồn Flash Sale',
                () =>
                  http<Snapshot>(`${path(store.id, channel)}/reservations/${reservationId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      until: new Date(`${until}:00+07:00`).toISOString(),
                      lines: selected,
                    }),
                  }),
                'Đã giữ tồn Flash Sale',
              ).then((ok) => {
                if (ok) {
                  setQuantities({})
                  setReservationId(crypto.randomUUID())
                }
              })
            }
          >
            <LockKeyhole aria-hidden />
            Giữ tồn
          </Button>
        </div>
      </div>
      {!!data.reservations.filter((r) => r.channel === channel).length && (
        <div className="space-y-2">
          <h2 className="font-medium">Các đợt đang giữ</h2>
          {data.reservations
            .filter((r) => r.channel === channel)
            .map((r) => (
              <div
                key={`${r.id}-${r.itemId}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"
              >
                <span>
                  {r.itemName}: {r.quantity} phần · đến {formatDateTime(r.until)}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      'Chưa đóng được đợt giữ',
                      () =>
                        http<Snapshot>(`${path(store.id, channel)}/reservations/${r.id}/close`, {
                          method: 'PUT',
                        }),
                      'Đã đóng đợt giữ',
                    )
                  }
                >
                  <X aria-hidden />
                  Đóng đợt
                </Button>
              </div>
            ))}
        </div>
      )}
    </section>
  )
}
