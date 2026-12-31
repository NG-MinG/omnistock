import { useState } from 'react'
import {
  putPurchaseOrder,
  type StockLevelView,
  type StoreView,
  type SupplierDebtView,
} from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { useSaving } from '@/lib/use-saving'
import { say } from '@/lib/wording'
import { QuantityList, useQuantityList } from './quantity-list'

type Props = {
  store: StoreView
  suppliers: SupplierDebtView[]
  stock: StockLevelView[]
  onClose: () => void
}

/** Sắp hết đứng trước: thường đó là thứ cần đặt. */
const URGENCY = { OUT: 0, LOW: 1, OK: 2 }

export function PurchaseEditor({ store, suppliers, stock, onClose }: Props) {
  const [id] = useState(() => crypto.randomUUID())
  const [supplierId, setSupplierId] = useState('')
  const [note, setNote] = useState('')
  const [amounts, setAmounts] = useState<Record<string, number | null>>({})
  const list = useQuantityList({
    items: stock.filter((i) => i.active).sort((a, b) => URGENCY[a.state] - URGENCY[b.state]),
  })
  const { saving, problem, submit } = useSaving(async () => {
    if (!supplierId) return 'Chọn nhà cung cấp'
    const { lines, wrong } = list.read()
    if (wrong.length > 0) return `Xem lại số lượng: ${wrong.join(', ')}`
    if (lines.length === 0) return say('Nhập số lượng ít nhất một nguyên liệu')
    await putPurchaseOrder(store.id, id, {
      supplierId,
      note: note.trim() || null,
      lines: lines.map((l) => ({ ...l, amount: amounts[l.stockItemId] ?? null })),
    })
    toast.add({ type: 'success', title: 'Đã ghi đơn đặt' })
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title="Đặt hàng"
      description="Ghi lại để lúc nhận đối chiếu. Chưa đổi tồn, chưa thành nợ."
      submitLabel="Ghi đơn đặt"
      dirty={list.dirty || !!supplierId || !!note}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      asideFirst
      aside={
        <FormSection>
          <LabeledField required label="Nhà cung cấp">
            {(c) => (
              <PickOne
                {...c}
                value={supplierId}
                onChange={setSupplierId}
                placeholder="Chọn nhà cung cấp"
                options={suppliers
                  .filter((s) => s.active)
                  .map((s) => ({ value: s.id, label: s.name }))}
              />
            )}
          </LabeledField>
          <LabeledField label="Ghi chú">
            {(c) => (
              <Input
                {...c}
                maxLength={200}
                placeholder="Giao trước 7 giờ sáng"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </LabeledField>
        </FormSection>
      }
    >
      <FormSection title="Hàng trong phiếu">
        <QuantityList
          list={list}
          below={(item) => (
            <MoneyInput
              aria-label={`Giá hẹn ${item.name}`}
              placeholder="Thành tiền đã hẹn, nếu biết"
              value={amounts[item.id]}
              onChange={(amount) => setAmounts((now) => ({ ...now, [item.id]: amount }))}
            />
          )}
        />
      </FormSection>
    </EditorSheet>
  )
}
