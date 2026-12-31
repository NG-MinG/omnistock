import { TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import {
  putSupplierBill,
  type StockDocumentLineView,
  type StockDocumentView,
  type StoreView,
  type SupplierDebtView,
} from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FoodTile } from '@/components/food-tile'
import { FormSection } from '@/components/form-section'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { StatusPill } from '@/components/status-pill'
import { toast } from '@/components/ui/toast'
import { formatVnd } from '@/lib/format'
import { formatQuantity, unitPrice } from '@/lib/quantity'
import { useSaving } from '@/lib/use-saving'

/** Lệch bằng này so với giá bình quân thì nêu ra: giá đổi mạnh, hoặc gõ thừa số 0. */
const ODD = 0.1

type Props = {
  store: StoreView
  document: StockDocumentView
  suppliers: SupplierDebtView[]
  onClose: () => void
}

/** Chép thành tiền từng dòng trên giấy giao hàng. Có nhà cung cấp thì thành nợ. */
export function BillEditor({ store, document, suppliers, onClose }: Props) {
  const [id] = useState(() => crypto.randomUUID())
  const [supplierId, setSupplierId] = useState(document.supplierId ?? '')
  const [amounts, setAmounts] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(
      document.lines.map((l) => [l.stockItemId, l.amount ?? l.expectedAmount ?? null]),
    ),
  )
  const [dirty, setDirty] = useState(false)
  const returning = document.kind === 'ISSUE'
  const total = document.lines.reduce((sum, l) => sum + (amounts[l.stockItemId] ?? 0), 0)
  const { saving, problem, submit } = useSaving(async () => {
    const lines: { stockItemId: string; amount: number }[] = []
    for (const l of document.lines) {
      const amount = amounts[l.stockItemId]
      if (amount == null) return `Nhập thành tiền ${l.name}, hàng tặng thì ghi 0`
      lines.push({ stockItemId: l.stockItemId, amount })
    }
    if (returning && !supplierId) return 'Chọn nhà cung cấp nhận lại hàng'
    await putSupplierBill(store.id, document.id, id, {
      supplierId: supplierId || null,
      replaces: document.billId ?? null,
      lines,
    })
    toast.add({ type: 'success', title: `Đã ghi giá ${formatVnd(total)}` })
    onClose()
    return undefined
  })
  const verb = returning ? 'Ghi giảm nợ' : supplierId ? 'Ghi nợ' : 'Ghi giá'
  return (
    <EditorSheet
      title={document.billId ? 'Sửa giá' : 'Ghi giá'}
      description={
        document.billId
          ? 'Sổ nợ ghi thêm một dòng bằng phần chênh.'
          : 'Chép thành tiền từng dòng trên giấy giao hàng.'
      }
      submitLabel={`${verb} ${formatVnd(total)}`}
      dirty={dirty}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      <FormSection>
        <LabeledField required label="Nhà cung cấp">
          {(c) => (
            <PickOne
              {...c}
              value={supplierId}
              onChange={(next) => {
                setDirty(true)
                setSupplierId(next)
              }}
              options={[
                { value: '', label: 'Mua lẻ, đã trả tiền ngay' },
                ...suppliers
                  .filter((s) => s.active || s.id === document.supplierId)
                  .map((s) => ({ value: s.id, label: s.name, group: 'Nhà cung cấp' })),
              ]}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Hàng trong phiếu">
        <ul className="-my-2.5 divide-y">
          {document.lines.map((l) => (
            <PricedLine
              key={l.stockItemId}
              line={l}
              amount={amounts[l.stockItemId] ?? null}
              compare={!document.billId && !returning}
              onAmount={(amount) => {
                setDirty(true)
                setAmounts((now) => ({ ...now, [l.stockItemId]: amount }))
              }}
            />
          ))}
        </ul>
      </FormSection>
    </EditorSheet>
  )
}

function PricedLine(props: {
  line: StockDocumentLineView
  amount: number | null
  compare: boolean
  onAmount: (amount: number | null) => void
}) {
  const { line: l, amount } = props
  const short = l.orderedQuantity != null && l.orderedQuantity !== l.quantity
  const off = props.compare && amount && l.usualAmount ? amount / l.usualAmount - 1 : 0
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_9rem] items-center gap-3 py-2.5">
      <FoodTile kind="stock" size="sm" name={l.name} photoId={l.photoId} />
      <span className="min-w-0">
        <ItemName className="font-normal" name={l.name} />
        <span className="block text-muted-foreground text-xs tabular-nums">
          {formatQuantity(l.quantity, l.unit)}
          {short && ` / đặt ${formatQuantity(l.orderedQuantity ?? 0, l.unit)}`}
        </span>
      </span>
      <MoneyInput
        placeholder="Theo hóa đơn"
        aria-label={`Thành tiền ${l.name}`}
        value={amount}
        onChange={(value) => props.onAmount(value)}
      />
      {!!amount && (
        <span className="col-span-2 col-start-2 -mt-1.5 flex flex-wrap items-center justify-end gap-2 text-muted-foreground text-xs tabular-nums">
          {unitPrice(amount, l.quantity, l.unit)}
          {Math.abs(off) >= ODD && (
            <StatusPill
              tone={off > 0 ? 'attention' : 'busy'}
              icon={off > 0 ? TrendingUp : TrendingDown}
            >
              {`${off > 0 ? 'đắt' : 'rẻ'} hơn mọi khi ${Math.round(Math.abs(off) * 100)}%`}
            </StatusPill>
          )}
        </span>
      )}
    </li>
  )
}
