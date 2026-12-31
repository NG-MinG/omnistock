import { Printer, ScanBarcode, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import {
  type OrderView,
  putWarranty,
  putWarrantyVoided,
  type StoreView,
  type TrackedItem,
  useGetOrderWarranties,
} from '@/api/generated/api'
import { LoadError } from '@/components/page-states'
import { Section } from '@/components/section'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { businessDay, formatDay } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useScanner } from '@/lib/use-scanner'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

const missing = (item: TrackedItem) => item.quantity - item.serials.length

/** Số máy đã giao trong đơn này và hạn bảo hành từng máy (docs/specs/INV-11). */
export function Serials({ store, order }: { store: StoreView; order: OrderView }) {
  const found = useGetOrderWarranties(store.id, order.id)
  if (found.isError && !found.data) {
    return <LoadError error={found.error} retry={() => void found.refetch()} />
  }
  if (!found.data) return null
  const { items } = found.data
  const waiting = items.filter((i) => missing(i) > 0)
  return (
    <div className="print:hidden">
      <Section title="Serial và bảo hành">
        <ul className="grid gap-5 lg:grid-cols-2 lg:gap-x-10">
          {items.map((item) => (
            <Machine
              key={item.itemId}
              store={store}
              orderId={order.id}
              item={item}
              // Còn hai loại máy trở lên thì không đoán được mã vừa quét là của máy nào.
              scans={waiting.length === 1 && waiting[0] === item}
            />
          ))}
        </ul>
        {order.status === 'COMPLETED' && items.some((i) => i.serials.length > 0) && (
          <Button variant="secondary" className="mt-4" onClick={() => window.print()}>
            <Printer aria-hidden />
            In phiếu kèm serial
          </Button>
        )}
      </Section>
    </div>
  )
}

type MachineProps = { store: StoreView; orderId: string; item: TrackedItem; scans: boolean }

function Machine({ store, orderId, item, scans }: MachineProps) {
  const { run, busy } = useAction()
  const writes = can(useTenant(), 'ORDER', 'COUNTER')
  const today = businessDay()
  return (
    <li className="grid min-w-0 content-start gap-2">
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 break-words font-normal">{item.name}</span>
        <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
          {item.serials.length}/{item.quantity} máy
        </span>
      </p>
      {item.serials.length > 0 && (
        <ul className="divide-y">
          {item.serials.map((s) => (
            <li key={s.id} className="flex min-h-12 items-center gap-3 py-1.5">
              <ShieldCheck aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block break-all font-normal tabular-nums">{s.serial}</span>
                <span className="block text-muted-foreground text-xs tabular-nums">
                  {!s.validUntil
                    ? 'Không bảo hành'
                    : s.validUntil < today
                      ? `Hết bảo hành từ ${formatDay(s.validUntil)}`
                      : `Bảo hành tới ${formatDay(s.validUntil)}`}
                  {s.returning && ', đang chờ duyệt trả'}
                </span>
              </span>
              {s.removable && writes && (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={`Bỏ serial ${s.serial}`}
                  onClick={() =>
                    run(
                      'Chưa bỏ được serial',
                      () => putWarrantyVoided(store.id, s.id),
                      `Đã bỏ serial ${s.serial}`,
                    )
                  }
                >
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {missing(item) > 0 && writes && (
        <SerialInput
          name={item.name}
          scans={scans}
          busy={busy}
          onSubmit={(id, serial) =>
            run(
              'Chưa ghi được serial',
              () => putWarranty(store.id, orderId, id, { itemId: item.itemId, serial }),
              `Đã ghi serial cho ${item.name}`,
            )
          }
        />
      )}
    </li>
  )
}

const blank = (text = '') => ({ id: crypto.randomUUID(), text })

function SerialInput(props: {
  name: string
  scans: boolean
  busy: boolean
  onSubmit: (id: string, serial: string) => Promise<boolean>
}) {
  // Mỗi số một mã: bấm lại vì mất mạng thì không ghi hai lần, gõ số khác thì là lần ghi khác.
  const [draft, setDraft] = useState(blank)
  async function save(next: typeof draft) {
    if (next.text.trim() && (await props.onSubmit(next.id, next.text))) setDraft(blank())
  }
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        void save(draft)
      }}
    >
      {props.scans && (
        <Scanner
          onCode={(code) => {
            const next = blank(code)
            setDraft(next)
            void save(next)
          }}
        />
      )}
      <InputGroup>
        <InputGroupAddon aria-hidden>
          <ScanBarcode />
        </InputGroupAddon>
        <InputGroupInput
          aria-label={`Serial của ${props.name}`}
          placeholder="Quét hoặc gõ serial, IMEI"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={100}
          value={draft.text}
          onChange={(e) => setDraft(blank(e.target.value))}
        />
      </InputGroup>
      <Button type="submit" variant="secondary" disabled={props.busy || !draft.text.trim()}>
        Ghi
      </Button>
    </form>
  )
}

function Scanner({ onCode }: { onCode: (code: string) => void }) {
  useScanner(onCode)
  return null
}
