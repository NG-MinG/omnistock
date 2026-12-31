import { useState } from 'react'
import {
  type Buffet,
  type BuffetOffer,
  type Item,
  type OrderView,
  putBuffetChange,
  putBuffetExtension,
  putBuffetSale,
  type SessionView,
  type StoreMenu,
  type StoreView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { LabeledField } from '@/components/labeled-field'
import { Problem } from '@/components/problem'
import { Stepper } from '@/components/stepper'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'
import { NOTE_LIMIT } from '@/lib/reasons'
import { say } from '@/lib/wording'
import { orderedBefore, ticketsOf } from './buffet'

const MOST_TICKETS = 200
const MOST_ADDED = 120

type SaleProps = {
  store: StoreView
  session: SessionView
  /** Bill nhận vé. */
  order: OrderView
  menu: StoreMenu
  buffet: Buffet | null
  /** Thay mọi vé của bàn sang loại khác. */
  changing: boolean
  onClose: () => void
}

/** Bán vé lần đầu, bán thêm cho người tới sau, hoặc đổi cả bàn sang loại khác. */
export function TicketDialog(props: SaleProps) {
  const { store, session, order, menu, buffet, changing, onClose } = props
  const [id] = useState(() => crypto.randomUUID())
  const plans = menu.buffets.filter((b) =>
    changing ? b.id !== buffet?.planId : !buffet || b.id === buffet.planId,
  )
  const [planId, setPlanId] = useState(plans.length === 1 ? (plans[0]?.id ?? '') : '')
  const [counts, setCounts] = useState<Record<string, number>>({})
  /** Trống là chưa ai sửa: điền sẵn theo số vé. */
  const [typed, setTyped] = useState<string>()
  const plan = plans.find((p) => p.id === planId)
  const tickets = plan ? ticketsOf(menu, plan.id) : []
  const picked = tickets.flatMap((t) => {
    const quantity = counts[t.id] ?? 0
    return quantity > 0 ? [{ ticket: t, quantity }] : []
  })
  const count = picked.reduce((sum, p) => sum + p.quantity, 0)
  const total = picked.reduce((sum, p) => sum + p.quantity * p.ticket.price, 0)
  const seated = session.guests ?? 0
  const expected = Math.max(seated, (buffet?.tickets ?? 0) + count)
  const guests = typed ?? (expected ? `${expected}` : '')
  const before = plan && !buffet ? orderedBefore(order.lines, menu, plan.categoryIds) : []
  return (
    <ActionDialog
      title={
        changing
          ? `Đổi loại vé, ${session.tableName}`
          : buffet
            ? `Bán thêm vé ${buffet.plan}`
            : `Bán vé buffet, ${session.tableName}`
      }
      {...(changing && {
        description: say('Thay mọi vé của bàn. Giờ ăn giữ nguyên, món đã gọi không tính lại.'),
      })}
      submitLabel={
        changing
          ? count > 0
            ? `Đổi sang ${count} vé`
            : 'Đổi loại vé'
          : count > 0
            ? `Bán ${count} vé`
            : 'Bán vé'
      }
      onClose={onClose}
      onSubmit={async () => {
        if (!plan) return 'Chọn loại vé'
        if (count === 0) return 'Chọn số vé'
        const body = {
          planId: plan.id,
          tickets: picked.map((p) => ({ itemId: p.ticket.id, quantity: p.quantity })),
        }
        if (changing) {
          await putBuffetChange(store.id, order.id, id, body)
          return undefined
        }
        const people = Number(guests)
        if (!Number.isInteger(people) || people < 1) return 'Nhập số khách của bàn'
        await putBuffetSale(store.id, order.id, id, { ...body, guests: people })
        return undefined
      }}
    >
      {plans.length > 1 && (
        <ChoiceGrid
          legend="Loại vé"
          options={plans.map((p) => ({ value: p.id, label: p.name }))}
          value={planId}
          onChange={(next) => {
            setPlanId(next)
            setCounts({})
          }}
        />
      )}
      {plan && (
        <>
          <Tickets
            plan={plan}
            tickets={tickets}
            counts={counts}
            onCount={(ticket, quantity) => setCounts((now) => ({ ...now, [ticket]: quantity }))}
          />
          {!changing && (
            <LabeledField label="Số khách của bàn" required>
              {(c) => (
                <UnitInput
                  {...c}
                  unit="khách"
                  min={1}
                  max={MOST_TICKETS}
                  maxLength={3}
                  placeholder="4"
                  value={guests}
                  onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))}
                />
              )}
            </LabeledField>
          )}
          {count > 0 && (
            <p className="flex items-baseline justify-between border-t pt-3">
              <span>Tạm tính</span>
              <span className="display text-lg tabular-nums">{formatVnd(total)}</span>
            </p>
          )}
        </>
      )}
      {before.length > 0 && (
        <Problem tone="attention">
          {say('Món gọi trước khi mua vé vẫn tính tiền: ')}
          {[...new Set(before.map((l) => l.name))].join(', ')}.
        </Problem>
      )}
    </ActionDialog>
  )
}

function Tickets(props: {
  plan: BuffetOffer
  tickets: Item[]
  counts: Record<string, number>
  onCount: (ticketId: string, quantity: number) => void
}) {
  const { plan, tickets, counts, onCount } = props
  return (
    <fieldset className="min-w-0">
      <legend className="flex w-full justify-between gap-3 pb-1 text-sm">
        <span className="min-w-0 truncate">{plan.name}</span>
        <span className="shrink-0 text-muted-foreground">
          {plan.minutes ? `${plan.minutes} phút` : 'Không giới hạn giờ'}
        </span>
      </legend>
      <ul className="divide-y">
        {tickets.map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 font-medium">{t.name}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {formatVnd(t.price)}
              </span>
            </span>
            {t.soldOut ? (
              <span className="shrink-0 text-muted-foreground">Ngừng bán</span>
            ) : (
              <Stepper
                name={t.name}
                value={counts[t.id] ?? 0}
                min={0}
                max={MOST_TICKETS}
                onChange={(next) => onCount(t.id, next)}
              />
            )}
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

const LATE = {
  get SLOW() {
    return say('Món ra chậm')
  },
  ASKED: 'Khách xin thêm',
  OTHER: 'Lý do khác',
}
type Late = keyof typeof LATE

export function ExtendDialog(props: {
  store: StoreView
  orderId: string
  buffet: Buffet
  onClose: () => void
}) {
  const { store, orderId, buffet, onClose } = props
  const [id] = useState(() => crypto.randomUUID())
  const left = MOST_ADDED - buffet.extendedMinutes
  const steps = ['10', '15', '30', '60'].filter((m) => Number(m) <= left)
  const [minutes, setMinutes] = useState(steps.includes('15') ? '15' : (steps[0] ?? ''))
  const [reason, setReason] = useState<Late | ''>('')
  const [note, setNote] = useState('')
  return (
    <ActionDialog
      title="Thêm giờ ăn"
      description={
        steps.length === 0
          ? `Bàn này đã thêm ${buffet.extendedMinutes} phút, không thêm được nữa.`
          : `Mỗi bàn thêm tối đa ${MOST_ADDED} phút${buffet.extendedMinutes > 0 ? `, đã thêm ${buffet.extendedMinutes}` : ''}. Không tính thêm tiền.`
      }
      submitLabel={steps.length === 0 ? 'Đã hiểu' : `Thêm ${minutes} phút`}
      onClose={onClose}
      onSubmit={async () => {
        if (steps.length === 0) return undefined
        if (!reason) return 'Chọn lý do'
        const written = reason === 'OTHER' ? note.trim() : LATE[reason]
        if (!written) return 'Ghi rõ lý do'
        await putBuffetExtension(store.id, orderId, id, {
          minutes: Number(minutes),
          reason: written,
        })
        return undefined
      }}
    >
      {steps.length > 0 && (
        <>
          <ChoiceGrid
            legend="Thêm"
            columns={4}
            options={steps.map((m) => ({ value: m, label: `${m} phút` }))}
            value={minutes}
            onChange={setMinutes}
          />
          <Reasons
            reasons={LATE}
            value={reason}
            onChange={setReason}
            note={note}
            onNote={setNote}
          />
        </>
      )}
    </ActionDialog>
  )
}

const SHORT = {
  LEFT: 'Khách về trước, không ăn',
  MISCOUNTED: 'Ghi nhầm số khách',
  OTHER: 'Lý do khác',
}
type Short = keyof typeof SHORT

/** Máy chủ từ chối đóng vì ít vé hơn số khách từng ghi: hỏi lý do rồi đóng lại. */
export function ShortDialog(props: {
  tableName: string
  close: (reason: string) => Promise<unknown>
  onClose: () => void
  onDone: () => void
}) {
  const [reason, setReason] = useState<Short | ''>('')
  const [note, setNote] = useState('')
  return (
    <ActionDialog
      title={`${props.tableName} thiếu vé buffet`}
      description="Số vé ít hơn số khách đã ghi. Vẫn đóng được, lý do được ghi vào nhật ký."
      submitLabel="Vẫn đóng"
      onClose={props.onClose}
      onDone={props.onDone}
      onSubmit={async () => {
        if (!reason) return 'Chọn lý do'
        const written = reason === 'OTHER' ? note.trim() : SHORT[reason]
        if (!written) return 'Ghi rõ lý do'
        await props.close(written)
        return undefined
      }}
    >
      <Reasons reasons={SHORT} value={reason} onChange={setReason} note={note} onNote={setNote} />
    </ActionDialog>
  )
}

function Reasons<T extends string>(props: {
  reasons: Record<T, string>
  value: T | ''
  onChange: (reason: T) => void
  note: string
  onNote: (note: string) => void
}) {
  const { reasons, value, onChange, note, onNote } = props
  return (
    <>
      <ChoiceGrid
        legend="Lý do"
        options={(Object.keys(reasons) as T[]).map((key) => ({ value: key, label: reasons[key] }))}
        value={value}
        onChange={onChange}
      />
      {value === 'OTHER' && (
        <LabeledField label="Ghi rõ" required>
          {(c) => (
            <Input
              placeholder="Ví dụ: chủ quán mời"
              {...c}
              value={note}
              maxLength={NOTE_LIMIT}
              onChange={(e) => onNote(e.target.value)}
            />
          )}
        </LabeledField>
      )}
    </>
  )
}
