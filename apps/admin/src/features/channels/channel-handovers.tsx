import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import type { StoreView } from '@/api/generated/api'
import { http } from '@/api/http'
import { type Column, DataTable } from '@/components/data-table'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import { useAction } from '@/lib/use-action'

type Handover = {
  id: string
  label: string
  code: string
  orderedAt: string
  dueAt: string
  overdue: boolean
}

/** Đơn TikTok chờ bàn giao và hạn giao theo quy tắc giờ cắt trong CHN-11. */
export function ChannelHandovers({ store }: { store: StoreView }) {
  const [busyId, setBusyId] = useState<string>()
  const rows = useQuery({
    queryKey: ['channel-handovers', store.id],
    queryFn: () => http<Handover[]>(`/api/v1/stores/${store.id}/channel-imports/handover`),
  })
  const { run } = useAction()
  if (rows.isPending) return <LoadingPage shape="rows" />
  if (rows.isError) return <LoadError error={rows.error} retry={() => void rows.refetch()} />
  const columns: Column<Handover>[] = [
    { key: 'code', label: 'Mã đơn', cell: (row) => row.code, fixed: true },
    { key: 'ordered', label: 'Đặt lúc', cell: (row) => formatDateTime(row.orderedAt), extra: true },
    {
      key: 'due',
      label: 'Hạn bàn giao',
      cell: (row) => (
        <span className={row.overdue ? 'text-destructive font-medium' : ''}>
          {formatDateTime(row.dueAt)}
          {row.overdue ? ' · Quá hạn' : ''}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'Thao tác',
      action: true,
      cell: (row) => (
        <Button
          size="sm"
          variant="soft"
          disabled={busyId === row.id}
          onClick={() => {
            setBusyId(row.id)
            void run(
              'Chưa cập nhật được trạng thái bàn giao',
              () =>
                http<void>(`/api/v1/stores/${store.id}/channel-imports/handover/${row.id}`, {
                  method: 'PUT',
                }),
              'Đã ghi nhận bàn giao',
            ).finally(() => setBusyId(undefined))
          }}
        >
          <Check aria-hidden />
          Đã bàn giao
        </Button>
      ),
    },
  ]
  return (
    <DataTable
      label="Đơn TikTok chờ bàn giao"
      columns={columns}
      groups={[
        {
          key: 'pending',
          title: 'Đơn chưa bàn giao',
          rows: rows.data,
          empty: 'Chưa có đơn TikTok nào cần bàn giao.',
        },
      ]}
      phone={(row) => (
        <div>
          <strong>{row.code}</strong>
          <p className={row.overdue ? 'text-destructive' : 'text-muted-foreground'}>
            Hạn {formatDateTime(row.dueAt)}
            {row.overdue ? ' · Quá hạn' : ''}
          </p>
        </div>
      )}
    />
  )
}
