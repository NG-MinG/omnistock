import {
  Building2,
  ChevronRight,
  CircleX,
  Copy,
  FileCheck,
  Hash,
  Mail,
  MapPin,
  Pencil,
  ReceiptText,
} from 'lucide-react'
import { useState } from 'react'
import {
  type InvoiceView,
  putInvoiceCancelled,
  type StoreView,
  useGetInvoice,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { Facts } from '@/components/facts'
import { LabeledField } from '@/components/labeled-field'
import { MoreMenu } from '@/components/more-menu'
import { StatusPill } from '@/components/status-pill'
import { SuggestInput } from '@/components/suggest-input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/components/ui/toast'
import { formatDateTime, formatDay, formatVnd } from '@/lib/format'
import { billingText } from '@/lib/profile'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { InvoiceAsk } from './invoice-ask'
import { numberOf, STATUS } from './labels'
import { RecordDialog } from './record-dialog'

type Props = { store: StoreView; request: InvoiceView; onClose: () => void }

/** Một yêu cầu: người mua, số tiền, số hóa đơn đã ghi và mọi lần đính chính. */
export function InvoiceDialog({ store, request: r, onClose }: Props) {
  const tenant = useTenant()
  const keeps = can(tenant, 'INVOICE')
  const [doing, setDoing] = useState<'edit' | 'cancel' | 'record' | null>(null)
  const history = useGetInvoice(store.id, r.id, {
    query: { enabled: keeps && r.status === 'RECORDED' },
  }).data?.records
  const current = history?.[0]
  const editable = r.status === 'WAITING' || r.status === 'HELD'
  const asks = editable && can(tenant, 'INVOICE_ASK')
  if (doing === 'edit') {
    return <InvoiceAsk store={store} orderId={r.orderId} original={r} onClose={onClose} />
  }
  if (doing === 'record') {
    return <RecordDialog store={store} request={r} corrects={current?.id} onClose={onClose} />
  }
  if (doing === 'cancel') return <CancelRequest store={store} request={r} onClose={onClose} />
  const { buyer: b } = r
  const copy = async () => {
    await navigator.clipboard.writeText(
      billingText({
        companyName: b.name,
        taxCode: b.taxCode ?? null,
        billingAddress: b.address ?? null,
        email: b.email ?? null,
      }),
    )
    toast.add({ title: 'Đã chép thông tin hóa đơn' })
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="display pr-8 break-words text-lg leading-snug">
            {b.name}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {r.amount != null && (
            <span className="display text-2xl tabular-nums">{formatVnd(r.amount)}</span>
          )}
          <StatusPill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusPill>
          {r.changed && <StatusPill tone="attention">Đơn đã đổi</StatusPill>}
        </div>
        {r.changed && (
          <p className="text-sm">
            Đơn đã hoàn tiền sau khi ghi yêu cầu. Xem lại đơn trước khi xuất hóa đơn.
          </p>
        )}
        <Facts
          facts={[
            { icon: Building2, label: 'Mã số thuế', value: b.taxCode },
            { icon: MapPin, label: 'Địa chỉ', value: b.address },
            { icon: Mail, label: 'Email', value: b.email },
            {
              icon: ReceiptText,
              label: 'Đơn',
              value: `${r.orderTitle}, số ${r.orderNumber}, bán ngày ${formatDay(r.day)}`,
            },
            {
              icon: Pencil,
              label: 'Người ghi',
              value: `${r.askedBy ?? 'Khách tự điền'}, ${formatDateTime(r.askedAt)}`,
            },
            ...(r.invoice
              ? [
                  {
                    icon: Hash,
                    label: 'Số hóa đơn',
                    value: `${numberOf(r.invoice)}, ngày ${formatDay(r.invoice.issuedOn)}`,
                  },
                ]
              : []),
          ]}
        />
        {!!history && history.length > 1 && (
          <section aria-label="Các lần ghi số">
            <h3 className="display pb-1 text-sm">Các lần ghi số</h3>
            <ul className="divide-y border-y">
              {history.map((h) => (
                <li key={h.id} className="py-2">
                  <span className="block tabular-nums">{numberOf(h.invoice)}</span>
                  {h.reason && <span className="block break-words">Đính chính: {h.reason}</span>}
                  <span className="block text-muted-foreground text-xs">
                    {formatDateTime(h.recordedAt)}, {h.recordedBy}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex gap-2">
          {keeps && r.status === 'WAITING' && (
            <Button className="flex-1" onClick={() => setDoing('record')}>
              Ghi số hóa đơn
            </Button>
          )}
          <Button
            variant="secondary"
            className="flex-1"
            aria-label="Chép thông tin người mua"
            onClick={copy}
          >
            <Copy aria-hidden />
            Chép
          </Button>
          <MoreMenu
            items={[
              ...(asks
                ? [
                    { label: 'Sửa thông tin', icon: Pencil, onClick: () => setDoing('edit') },
                    { label: 'Hủy yêu cầu', icon: CircleX, onClick: () => setDoing('cancel') },
                  ]
                : []),
              ...(current
                ? [
                    {
                      label: 'Đính chính số hóa đơn',
                      icon: Pencil,
                      onClick: () => setDoing('record'),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function CancelRequest({ store, request, onClose }: Props) {
  const [reason, setReason] = useState('')
  return (
    <ActionDialog
      title="Hủy yêu cầu hóa đơn"
      description={`${request.buyer.name}. Đơn trở lại danh sách chưa có hóa đơn.`}
      submitLabel="Hủy yêu cầu"
      onClose={onClose}
      onSubmit={async () => {
        if (!reason.trim()) return 'Ghi lý do hủy'
        await putInvoiceCancelled(store.id, request.id, { reason: reason.trim() })
        return undefined
      }}
    >
      <LabeledField label="Lý do" required>
        {(c) => (
          <SuggestInput
            {...c}
            value={reason}
            onChange={setReason}
            maxLength={200}
            placeholder="Khách không lấy nữa"
            suggestions={['Khách không lấy nữa', 'Ghi nhầm đơn']}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

/** Trên đơn: đã có yêu cầu của ai, tới đâu. */
export function OrderInvoiceRow({ store, request: r }: Omit<Props, 'onClose'>) {
  const [open, setOpen] = useState(false)
  return (
    <section aria-label="Hóa đơn" className="pad border-t py-2 lg:bleed lg:mt-5">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <FileCheck aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">
          <span className="sr-only">Hóa đơn cho </span>
          {r.buyer.name}
        </span>
        <StatusPill tone={r.changed ? 'attention' : STATUS[r.status].tone}>
          {r.changed ? 'Đơn đã đổi' : STATUS[r.status].label}
        </StatusPill>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </button>
      {open && <InvoiceDialog store={store} request={r} onClose={() => setOpen(false)} />}
    </section>
  )
}
