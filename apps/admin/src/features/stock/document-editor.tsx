import { ScanBarcode } from 'lucide-react'
import { useState } from 'react'
import {
  postStockPhoto,
  putStockDocument,
  type StockBatchView,
  type StockDocumentRequestReason,
  type StockDocumentViewKind,
  type StockLevelView,
  type StoreView,
  useListPurchaseOrders,
  useListStockBarcodes,
  useListStockDocuments,
  useListSuppliers,
} from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PhotoField, usePickedPhoto } from '@/components/photo-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { daysUntil } from '@/lib/expiry'
import { formatDateTime } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { NOTE_LIMIT, type ReasonChoice, reasonToSend, useReasonChoices } from '@/lib/reasons'
import { useSaving } from '@/lib/use-saving'
import { useScanner } from '@/lib/use-scanner'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { does, useTenant } from '@/session/tenant'
import { named } from './batches'
import { BillEditor } from './bill-editor'
import { useExpiries } from './expiry-input'
import { DOCUMENT_KIND, HAS_EVIDENCE, ISSUE_REASONS, REASON_ICON } from './labels'
import { type Item, QuantityList, useQuantityList } from './quantity-list'

type Reason = NonNullable<StockDocumentRequestReason>
type Props = {
  store: StoreView
  kind: StockDocumentViewKind
  items: StockLevelView[]
  /** Nhận theo đơn đặt này. */
  orderId?: string
  /** Xuất đúng đợt hàng này. */
  batch?: StockBatchView
  onClose: () => void
}

const HINTS: Record<StockDocumentViewKind, string> = {
  get ISSUE() {
    return say('Chỉ ghi hàng ra ngoài việc bán. Món bán đã tự trừ.')
  },
  RECEIPT: 'Ghi số thực nhận.',
  COUNT: 'Đếm tới đâu gửi tới đó. Hết sạch thì ghi 0; chưa đếm thì để trống.',
}

export function DocumentEditor({ store, kind, items, orderId, batch, onClose }: Props) {
  // Một mã cho cả lần mở phiếu: bấm lại khi mất mạng không tạo phiếu thứ hai.
  const [id] = useState(() => crypto.randomUUID())
  const [reason, setReason] = useState<ReasonChoice<Reason> | ''>(
    batch && daysUntil(batch.expiresOn) < 0 ? 'EXPIRED' : '',
  )
  const reasons = useReasonChoices('STOCK_ISSUE', ISSUE_REASONS)
  const [note, setNote] = useState('')
  const tenant = useTenant()
  const keeps = does(tenant, 'OWNER', 'MANAGER', 'WAREHOUSE')
  const receives = kind === 'RECEIPT'
  const suppliers = useListSuppliers(store.id, { query: { enabled: keeps } })
  const orders = useListPurchaseOrders(store.id, undefined, { query: { enabled: receives } })
  const documents = useListStockDocuments(store.id)
  // "don:<mã>" là nhận theo đơn, "ncc:<mã>" là lấy thẳng của nhà cung cấp, trống là mua lẻ.
  const [source, setSource] = useState(orderId ? `don:${orderId}` : '')
  const [sent, setSent] = useState(false)
  const open = orders.data?.filter((o) => o.status === 'OPEN') ?? []
  const order = open.find((o) => source === `don:${o.id}`)
  const ordered = new Map(order?.lines.map((l) => [l.stockItemId, l]))
  const supplierId = order?.supplierId ?? (source.startsWith('ncc:') ? source.slice(4) : null)
  const first = (itemId: string) => ordered.has(itemId) || itemId === batch?.stockItemId
  const list = useQuantityList({
    items: items
      .filter((i) => i.active || first(i.id))
      .sort((a, b) => Number(first(b.id)) - Number(first(a.id))),
    ...(batch?.left && { initial: [{ stockItemId: batch.stockItemId, quantity: batch.left }] }),
  })
  const expiries = useExpiries(receives ? items : [], list)
  const barcodes = useListStockBarcodes(store.id)
  const [scanned, setScanned] = useState<Item | string>()
  function count(code: string) {
    const found = barcodes.data?.find((b) => b.code === code)
    const item = found && list.items.find((i) => i.id === found.stockItemId)
    if (item) list.add(item, found.quantity)
    setScanned(
      item ??
        (barcodes.isError
          ? 'Chưa tải được bảng mã. Mở lại phiếu rồi quét.'
          : `Không có hàng nào mang mã ${code}`),
    )
  }
  useScanner(count, !barcodes.isPending)
  const photo = usePickedPhoto((jpeg) => postStockPhoto(store.id, jpeg))
  const showsPhoto = !!reason && HAS_EVIDENCE.has(reasonToSend(reason, note).reason)
  const { saving, problem, submit } = useSaving(async () => {
    const { lines, wrong } = list.read(kind === 'COUNT')
    if (wrong.length > 0) return `Xem lại số lượng: ${wrong.join(', ')}`
    if (lines.length === 0) return say('Nhập số lượng ít nhất một nguyên liệu')
    if (kind === 'ISSUE' && !reason) return 'Chọn lý do xuất'
    if (reason === 'RETURNED' && !supplierId) return 'Chọn nhà cung cấp'
    if (reason === 'OTHER' && !note.trim()) return 'Ghi rõ lý do'
    const { dated, wrong: undated, fault } = expiries.read(lines)
    if (undated.length > 0) return `Xem lại hạn dùng: ${named(items, undated)}`
    if (fault) return fault
    const { status } = await putStockDocument(store.id, id, {
      kind,
      ...(reason ? reasonToSend(reason, note) : { reason: null, note: note.trim() || null }),
      photoId: showsPhoto ? await photo.upload(null) : null,
      supplierId: receives || reason === 'RETURNED' ? supplierId : null,
      purchaseOrderId: order?.id ?? null,
      lines: dated,
    })
    toast.add({
      type: 'success',
      title:
        status === 'PENDING' ? 'Đã gửi, chờ người khác duyệt' : `${DOCUMENT_KIND[kind]}: đã ghi sổ`,
    })
    if (receives && can(tenant, 'PURCHASE')) setSent(true)
    else onClose()
    return undefined
  })

  // Quản lý tự nhận hàng thì giấy giao đang ở trên tay: ghi giá luôn, bỏ qua thì ghi sau.
  if (sent) {
    const receipt = documents.data?.find((d) => d.id === id)
    return receipt ? (
      <BillEditor
        store={store}
        document={receipt}
        suppliers={suppliers.data ?? []}
        onClose={onClose}
      />
    ) : null
  }

  const noteField = (
    <LabeledField label={reason === 'OTHER' ? 'Ghi rõ lý do' : 'Ghi chú'}>
      {(c) => (
        <Input
          placeholder="Ví dụ: giao thiếu 2 kg"
          {...c}
          maxLength={NOTE_LIMIT}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      )}
    </LabeledField>
  )

  return (
    <EditorSheet
      title={DOCUMENT_KIND[kind]}
      description={HINTS[kind]}
      submitLabel={kind === 'COUNT' ? 'Gửi số đếm' : DOCUMENT_KIND[kind]}
      dirty={
        list.dirty ||
        expiries.dirty ||
        (!!source && !orderId) ||
        !!reason ||
        !!note ||
        !!photo.picked
      }
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      asideFirst
      aside={
        kind !== 'COUNT' && (
          <FormSection>
            {kind === 'ISSUE' && (
              <ChoiceGrid
                legend="Lý do"
                columns={2}
                options={reasons
                  .filter((o) => o.value !== 'RETURNED' || keeps)
                  .map((o) => ({ ...o, icon: REASON_ICON[reasonToSend(o.value, '').reason] }))}
                value={reason}
                onChange={setReason}
              />
            )}
            {(receives || reason === 'RETURNED') && (
              <LabeledField label={receives ? 'Lấy từ' : 'Nhà cung cấp'}>
                {(c) => (
                  <PickOne
                    {...c}
                    value={source}
                    onChange={setSource}
                    placeholder="Chọn nhà cung cấp"
                    options={[
                      ...(receives ? [{ value: '', label: 'Mua lẻ, đi chợ' }] : []),
                      ...(receives ? open : []).map((o) => ({
                        value: `don:${o.id}`,
                        label: o.supplier,
                        detail: `Đặt ${formatDateTime(o.createdAt)}`,
                        group: 'Đơn đang chờ nhận',
                      })),
                      ...(suppliers.data ?? [])
                        .filter((s) => s.active)
                        .map((s) => ({
                          value: `ncc:${s.id}`,
                          label: s.name,
                          group: 'Nhà cung cấp',
                        })),
                    ]}
                  />
                )}
              </LabeledField>
            )}
            {showsPhoto && <PhotoField takeNow photo={photo} photoId={null} onRemove={() => {}} />}
            {noteField}
          </FormSection>
        )
      }
    >
      <FormSection title="Hàng trong phiếu">
        {!!barcodes.data?.length && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg bg-tint px-3 py-2.5 font-normal text-tint-ink tabular-nums"
          >
            <ScanBarcode aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 break-words">
              {typeof scanned === 'object'
                ? `${scanned.name}: ${list.shown(scanned)}`
                : (scanned ?? 'Quét mã vạch để cộng số lượng')}
            </span>
          </p>
        )}
        <QuantityList
          list={list}
          below={expiries.field}
          hint={(item) => {
            const asked = ordered.get(item.id)
            return asked && `đặt ${formatQuantity(asked.quantity, asked.unit)}`
          }}
        />
        {kind === 'COUNT' && noteField}
      </FormSection>
    </EditorSheet>
  )
}
