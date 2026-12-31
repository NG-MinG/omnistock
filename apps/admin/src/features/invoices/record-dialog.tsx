import { useState } from 'react'
import { type InvoiceView, putInvoiceRecord, type StoreView } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { DayField } from '@/components/day-field'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'
import { businessDay, dayCloses, formatVnd } from '@/lib/format'
import { useStored } from '@/lib/use-stored'
import { numberOf } from './labels'

const SYMBOL = /^[1-9][CK]\d{2}[A-Z]{3}$/
const isSymbol = (v: string): v is string => SYMBOL.test(v)

/** Ngày trên lịch, không phải ngày kinh doanh. */
const TODAY = () => businessDay(Date.now() + dayCloses() * 3_600_000)

type Props = {
  store: StoreView
  request: InvoiceView
  /** Lần ghi đang có hiệu lực, khi đính chính. */
  corrects?: string | undefined
  onClose: () => void
}

/** Chép số của hóa đơn đã xuất ở phần mềm khác. */
export function RecordDialog({ store, request, corrects, onClose }: Props) {
  const [id] = useState(() => crypto.randomUUID())
  // Cả năm dùng một ký hiệu, nên lần sau chỉ gõ số.
  const [last, keep] = useStored(`ky-hieu.${store.id}`, '', isSymbol)
  const [symbol, setSymbol] = useState(request.invoice?.symbol ?? last)
  const [number, setNumber] = useState(corrects ? String(request.invoice?.number ?? '') : '')
  const [issuedOn, setIssuedOn] = useState(request.invoice?.issuedOn ?? TODAY())
  const [reason, setReason] = useState('')
  return (
    <ActionDialog
      title={corrects ? 'Đính chính số hóa đơn' : 'Ghi số hóa đơn'}
      description={
        corrects && request.invoice
          ? `Đang ghi ${numberOf(request.invoice)}. Số cũ vẫn giữ trong lịch sử.`
          : `${request.buyer.name}, ${formatVnd(request.amount ?? 0)}. Ghi rồi thì không xóa được.`
      }
      submitLabel={corrects ? 'Ghi đính chính' : 'Ghi số'}
      onClose={onClose}
      onSubmit={async () => {
        const n = Number(number)
        if (!isSymbol(symbol)) return 'Ký hiệu có 7 ký tự, như 1C26TAA'
        if (!Number.isInteger(n) || n < 1 || n > 99_999_999) return 'Số hóa đơn từ 1 đến 99999999'
        if (corrects && !reason.trim()) return 'Ghi lý do đính chính'
        await putInvoiceRecord(store.id, request.id, id, {
          invoice: { symbol, number: n, issuedOn },
          ...(corrects && { corrects, reason: reason.trim() }),
        })
        keep(symbol)
        return undefined
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <LabeledField label="Ký hiệu" required>
          {(c) => (
            <Input
              {...c}
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase().trim())}
              maxLength={7}
              autoComplete="off"
              placeholder="1C26TAA"
            />
          )}
        </LabeledField>
        <LabeledField label="Số" required>
          {(c) => (
            <Input
              {...c}
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              maxLength={8}
              autoComplete="off"
              placeholder="00000125"
            />
          )}
        </LabeledField>
      </div>
      <LabeledField label="Ngày hóa đơn" required>
        {({ id: field }) => (
          <DayField
            id={field}
            label="Ngày hóa đơn"
            value={issuedOn}
            last={TODAY()}
            onChange={setIssuedOn}
          />
        )}
      </LabeledField>
      {corrects && (
        <LabeledField label="Lý do" required>
          {(c) => (
            <Input
              {...c}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              autoComplete="off"
              placeholder="Gõ nhầm số"
            />
          )}
        </LabeledField>
      )}
    </ActionDialog>
  )
}
