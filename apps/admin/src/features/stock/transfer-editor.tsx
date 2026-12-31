import { useState } from 'react'
import {
  putStockTransfer,
  putStockTransferReceipt,
  type StockDestination,
  type StockLevelView,
  type StockTransferView,
  type StoreView,
} from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { formatDateTime } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { useSaving } from '@/lib/use-saving'
import { say } from '@/lib/wording'
import { named } from './batches'
import { useExpiries } from './expiry-input'
import { QuantityList, useQuantityList } from './quantity-list'

const problemNotice = (problem: string | undefined) => problem && <Problem>{problem}</Problem>

export function TransferEditor(props: {
  store: StoreView
  items: StockLevelView[]
  destinations: StockDestination[]
  onClose: () => void
}) {
  const { store, destinations, onClose } = props
  const [id] = useState(() => crypto.randomUUID())
  // Quán hai cửa hàng thì chỉ có một nơi để chuyển.
  const only = destinations.length === 1 ? (destinations[0]?.id ?? '') : ''
  const [to, setTo] = useState(only)
  const [note, setNote] = useState('')
  const list = useQuantityList({ items: props.items.filter((i) => i.active) })
  const { saving, problem, submit } = useSaving(async () => {
    const { lines, wrong } = list.read()
    if (!to) return say('Chọn cửa hàng nhận')
    if (wrong.length > 0) return `Xem lại số lượng: ${wrong.join(', ')}`
    if (lines.length === 0) return say('Nhập số lượng ít nhất một nguyên liệu')
    await putStockTransfer(store.id, id, { toStoreId: to, note: note.trim() || null, lines })
    toast.add({ type: 'success', title: 'Đã trừ kho, chờ nơi nhận xác nhận' })
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title="Chuyển kho"
      description={say('Lập lúc hàng rời cửa hàng. Kho trừ ngay.')}
      submitLabel="Chuyển đi"
      dirty={list.dirty || to !== only || !!note}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problemNotice(problem)}
      asideFirst
      aside={
        <FormSection>
          <LabeledField label="Chuyển đến">
            {(c) => (
              <PickOne
                {...c}
                value={to}
                onChange={setTo}
                placeholder={say('Chọn cửa hàng')}
                options={destinations.map((d) => ({ value: d.id, label: d.name }))}
              />
            )}
          </LabeledField>
          <LabeledField label="Ghi chú">
            {(c) => (
              <Input
                placeholder="Ví dụ: gửi kèm thùng đá"
                {...c}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </LabeledField>
        </FormSection>
      }
    >
      <FormSection title="Hàng chuyển đi">
        <QuantityList list={list} />
      </FormSection>
    </EditorSheet>
  )
}

/** Nơi nhận đếm từng thứ. Thủ kho không thấy số đã gửi vì API không trả. */
export function TransferReceipt(props: {
  store: StoreView
  items: StockLevelView[]
  transfer: StockTransferView
  onClose: () => void
}) {
  const { store, transfer, onClose } = props
  const packs = new Map(props.items.map((i) => [i.id, i.packs]))
  const list = useQuantityList({
    items: transfer.lines.map((l) => ({
      id: l.stockItemId,
      name: l.name,
      unit: l.unit,
      photoId: l.photoId ?? null,
      packs: packs.get(l.stockItemId) ?? [],
    })),
  })
  const expiries = useExpiries(props.items)
  const sent = new Map(transfer.lines.map((l) => [l.stockItemId, l.sent]))
  const { saving, problem, submit } = useSaving(async () => {
    const { lines, wrong } = list.read(true)
    if (wrong.length > 0) return `Xem lại số lượng: ${wrong.join(', ')}`
    const missing = list.items.filter((i) => !lines.some((l) => l.stockItemId === i.id))
    if (missing.length > 0) {
      return `Chưa ghi: ${missing.map((i) => i.name).join(', ')}. Không nhận được thì ghi 0`
    }
    const { dated, wrong: undated } = expiries.read(lines)
    if (undated.length > 0) return `Xem lại hạn dùng: ${named(list.items, undated)}`
    await putStockTransferReceipt(store.id, transfer.id, { lines: dated })
    toast.add({ type: 'success', title: 'Đã nhận hàng vào kho' })
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title={`Nhận hàng từ ${transfer.fromStore}`}
      description={`${transfer.sentBy} gửi ${formatDateTime(transfer.sentAt)}`}
      submitLabel="Nhận vào kho"
      dirty={list.dirty || expiries.dirty}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problemNotice(problem)}
    >
      <FormSection title="Đếm số thực nhận">
        {transfer.note && <p className="break-words text-muted-foreground">{transfer.note}</p>}
        <QuantityList
          list={list}
          below={expiries.field}
          hint={(item) => {
            const amount = sent.get(item.id)
            return amount == null ? undefined : `gửi ${formatQuantity(amount, item.unit)}`
          }}
        />
      </FormSection>
    </EditorSheet>
  )
}
