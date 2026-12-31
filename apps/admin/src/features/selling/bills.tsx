import { Link } from '@tanstack/react-router'
import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import {
  type BillView,
  type ClosedBill,
  type FloorTable,
  type JoinedTable,
  type OrderLineView,
  type OrderView,
  putBillMove,
  putJoinedTable,
  putSessionSeparated,
  type SessionView,
  type StoreView,
  useGetFloor,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { Checkbox } from '@/components/ui/checkbox'
import { formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { byArea, withSurcharge } from './labels'
import { Portions } from './quantity-field'

const charged = (order: OrderView) => order.lines.filter((l) => l.status !== 'VOIDED')

/** Trong trang của một bàn thì bỏ tên bàn cho gọn: "Bàn 1, bill 2" thành "Bill 2". */
export function shortBill(bill: BillView | ClosedBill, tableName: string): string {
  if (bill.main) return 'Bill 1'
  const prefix = `${tableName}, b`
  return bill.label.startsWith(prefix) ? `B${bill.label.slice(prefix.length)}` : bill.label
}

type BarProps = {
  store: StoreView
  session: SessionView
  bills: BillView[]
  current: string
  onPick: (bill: BillView) => void
}

/** Chỉ hiện khi bàn từng có nhiều bill hoặc đang gộp; bàn thường không thấy gì thêm. */
export function BillBar({ store, session, bills, current, onPick }: BarProps) {
  const tenant = useTenant()
  const { joined, closedBills } = session
  const many = bills.length + closedBills.length > 1
  if (!many && joined.length === 0) return null
  return (
    <div className="bleed pad flex items-center gap-4 overflow-x-auto border-b py-2 [scrollbar-width:none] print:hidden">
      {many && (
        <fieldset aria-label="Các bill" className="flex shrink-0 gap-1.5">
          {bills.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={b.id === current}
              onClick={() => onPick(b)}
              className="chip"
            >
              {shortBill(b, session.tableName)}
              {b.total > 0 && b.due <= 0 ? (
                <>
                  <CircleCheck aria-hidden className="size-4.5" />
                  <span className="sr-only">đã thu đủ</span>
                </>
              ) : (
                <span className="chip-count">{formatVnd(b.due)}</span>
              )}
            </button>
          ))}
        </fieldset>
      )}
      {closedBills.length > 0 && (
        <ul aria-label="Bill đã đóng" className="flex shrink-0 gap-1.5">
          {closedBills.map((b) => (
            <li key={b.id}>
              <Link
                to="/shops/$tenantId/orders/$orderId"
                params={{ tenantId: tenant.id, orderId: b.id }}
                search={{ store: store.id }}
                className="chip text-muted-foreground"
              >
                <CircleCheck aria-hidden className="size-4.5" />
                {shortBill(b, session.tableName)} đã đóng
              </Link>
            </li>
          ))}
        </ul>
      )}
      {joined.length > 0 && (
        <p className="shrink-0 whitespace-nowrap text-muted-foreground">
          Đang gộp {joined.map((t) => t.tableName).join(', ')}
        </p>
      )}
    </div>
  )
}

type SplitProps = {
  store: StoreView
  order: OrderView
  onMoved: (billId: string) => void
  onClose: () => void
}

/** Chọn món, rồi chuyển sang bill mới hoặc bill có sẵn của bàn. */
export function SplitDialog({ store, order, onMoved, onClose }: SplitProps) {
  const [moveId] = useState(() => crypto.randomUUID())
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [target, setTarget] = useState('new')
  const others = order.bills.filter((b) => b.id !== order.id)
  const chosen = Object.entries(picked).filter(([, quantity]) => quantity > 0)
  const count = chosen.reduce((sum, [, quantity]) => sum + quantity, 0)
  const targetName = others.find((b) => b.id === target)?.label ?? 'bill mới'

  if (order.discounts.some((d) => !d.lineId)) {
    return (
      <ActionDialog
        title={`Tách ${order.label}`}
        description="Bill đang giảm giá toàn đơn. Bỏ khoản giảm trước, tách xong thì giảm lại cho từng bill."
        submitLabel="Đã hiểu"
        onClose={onClose}
        onSubmit={async () => undefined}
      />
    )
  }
  return (
    <ActionDialog
      title={`Tách ${order.label}`}
      submitLabel={`Chuyển ${count || ''} phần sang ${targetName}`}
      onClose={onClose}
      onSubmit={async () => {
        if (count === 0) return say('Chọn món cần chuyển')
        await putBillMove(store.id, order.id, moveId, {
          toOrderId: target === 'new' ? null : target,
          lines: chosen.map(([lineId, quantity]) => ({ lineId, quantity })),
        })
        onMoved(target === 'new' ? moveId : target)
        return undefined
      }}
    >
      <ul
        aria-label={say('Món cần chuyển')}
        className="-mx-1 max-h-[45dvh] divide-y overflow-y-auto px-1"
      >
        {charged(order).map((line) => (
          <PickLine
            key={line.id}
            line={line}
            quantity={picked[line.id] ?? 0}
            onChange={(quantity) => setPicked((now) => ({ ...now, [line.id]: quantity }))}
          />
        ))}
      </ul>
      {others.length > 0 && (
        <ChoiceGrid
          legend="Chuyển sang"
          options={[
            { value: 'new', label: 'Bill mới' },
            ...others.map((b) => ({ value: b.id, label: b.label })),
          ]}
          value={target}
          onChange={setTarget}
        />
      )}
    </ActionDialog>
  )
}

type PickProps = { line: OrderLineView; quantity: number; onChange: (quantity: number) => void }

function PickLine({ line, quantity, onChange }: PickProps) {
  const waiting = !!line.pendingCancel
  return (
    <li className="flex min-h-14 flex-wrap items-center gap-x-3 py-1.5">
      <label
        htmlFor={line.id}
        className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 has-disabled:cursor-default"
      >
        <Checkbox
          id={line.id}
          disabled={waiting}
          checked={quantity > 0}
          onCheckedChange={(on) => onChange(on ? line.quantity : 0)}
        />
        <span className="min-w-0 break-words">
          <span className="font-normal">
            {line.quantity}× {line.name}
          </span>
          <span className="block text-muted-foreground text-xs tabular-nums">
            {waiting ? 'Đang chờ duyệt hủy' : formatVnd(line.amount)}
          </span>
        </span>
      </label>
      {/* Món tặng chỉ chuyển được trọn. */}
      {quantity > 0 && line.quantity > 1 && !line.giftId && (
        <Portions
          label={`Số phần ${line.name}`}
          value={quantity}
          max={line.quantity}
          onChange={onChange}
        />
      )}
    </li>
  )
}

/** Dồn cả bill phụ về bill chính. */
export const pourInto = (store: StoreView, from: OrderView, toOrderId: string, moveId: string) =>
  putBillMove(store.id, from.id, moveId, {
    toOrderId,
    lines: charged(from).map((l) => ({ lineId: l.id, quantity: l.quantity })),
  })

type SessionProps = { store: StoreView; session: SessionView; onClose: () => void }

const describe = (t: FloorTable) =>
  t.sessionId
    ? `${t.name}, ${t.total > 0 ? formatVnd(t.total) : say('chưa có món')}`
    : `${withSurcharge(t)}, trống`

export function JoinDialog({ store, session, onClose }: SessionProps) {
  const floor = useGetFloor(store.id)
  // Giữ nguyên bàn như lúc chọn: máy chủ so lại, khác thì báo chứ không gộp nhầm.
  const [table, setTable] = useState<FloorTable>()
  const [bills, setBills] = useState<'one' | 'own'>('one')
  const others =
    floor.data?.filter(
      (t) => t.id !== session.tableId && t.sessionId !== session.id && !t.joinedTo,
    ) ?? []
  const paid = !!table && table.due !== table.total
  return (
    <ActionDialog
      title={`Gộp thêm bàn vào ${session.tableName}`}
      submitLabel={`Gộp ${table?.name ?? 'bàn'} vào ${session.tableName}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!table) return 'Chọn bàn cần gộp'
        await putJoinedTable(store.id, session.id, table.id, {
          sessionId: table.sessionId ?? null,
          oneBill: !paid && bills === 'one',
        })
        return undefined
      }}
    >
      {floor.data && others.length === 0 && <p>Không còn bàn nào khác.</p>}
      {others.length > 0 && (
        <div className="-m-1 grid max-h-[40dvh] gap-4 overflow-y-auto p-1">
          {byArea(others).map(([area, tables]) => (
            <ChoiceGrid
              key={area}
              legend={area}
              options={tables.map((t) => ({ value: t.id, label: describe(t) }))}
              value={table?.id ?? ''}
              onChange={(id) => setTable(tables.find((t) => t.id === id))}
            />
          ))}
        </div>
      )}
      {table && table.total > 0 && !paid && (
        <ChoiceGrid
          legend="Khách trả tiền"
          options={[
            { value: 'one', label: 'Chung một bill' },
            { value: 'own', label: 'Để riêng bill' },
          ]}
          value={bills}
          onChange={setBills}
        />
      )}
      {paid && <p>{table.name} đã thu tiền nên bill được để riêng.</p>}
    </ActionDialog>
  )
}

export function SeparateDialog(props: SessionProps & { table: JoinedTable; bills: BillView[] }) {
  const { store, session, table, onClose } = props
  // Bill chính ở lại; bill bàn khác mang vào thì để cho bàn đó.
  const taken = session.joined.filter((t) => t.sessionId !== table.sessionId).map((t) => t.orderId)
  const bills = props.bills.filter((b) => !b.main && !taken.includes(b.id))
  const [bill, setBill] = useState(bills.find((b) => b.id === table.orderId)?.id ?? 'none')
  // Bàn chính đã trả xong, chỉ còn bill sắp đi theo bàn kia.
  const takesLast = bill !== 'none' && props.bills.length === 1
  return (
    <ActionDialog
      title={`Tách ${table.tableName} khỏi ${session.tableName}`}
      description={
        bills.length === 0
          ? say(
              `${table.tableName} thành bàn trống, món ở lại ${session.tableName}. Muốn mang món theo thì tách bill trước.`,
            )
          : takesLast
            ? `${session.tableName} đã trả xong nên được trả bàn luôn.`
            : undefined
      }
      submitLabel={`Tách ${table.tableName}`}
      onClose={onClose}
      onSubmit={async () => {
        await putSessionSeparated(store.id, table.sessionId, {
          orderId: bill === 'none' ? null : bill,
        })
        return undefined
      }}
    >
      {bills.length > 0 && (
        <ChoiceGrid
          legend="Bill mang theo"
          options={[
            ...bills.map((b) => ({ value: b.id, label: `${b.label}, ${formatVnd(b.total)}` })),
            { value: 'none', label: 'Không, trả bàn trống' },
          ]}
          value={bill}
          onChange={setBill}
        />
      )}
    </ActionDialog>
  )
}
