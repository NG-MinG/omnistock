import { useState } from 'react'
import type { OrderLineView, OrderView, StoreView } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { formatTime } from '@/lib/format'
import { usePrinting } from './printing'
import { KitchenSlip } from './slips'

export type Round = { id: string; sentAt: string; lines: OrderLineView[] }

/** Các lượt gọi còn món phải nấu, mới nhất trước. */
export function roundsOf(order: OrderView): Round[] {
  const rounds = new Map<string, Round>()
  for (const l of order.lines) {
    if (l.goods || l.status === 'VOIDED') continue
    const round = rounds.get(l.roundId) ?? { id: l.roundId, sentAt: l.sentAt, lines: [] }
    round.lines.push(l)
    rounds.set(l.roundId, round)
  }
  return [...rounds.values()].sort((a, b) => b.sentAt.localeCompare(a.sentAt))
}
export const stationsOf = (lines: { station?: string | null }[]) =>
  [...new Set(lines.flatMap((l) => l.station ?? []))].sort((a, b) => a.localeCompare(b, 'vi'))
/** Món chưa chia khu thì phiếu khu nào cũng có, như trên màn Bếp. */
export const atStation = <L extends { station?: string | null }>(lines: L[], station?: string) =>
  lines.filter((l) => !station || !l.station || l.station === station)

type Props = { store: StoreView; order: OrderView; rounds: Round[]; onClose: () => void }

export function KitchenPrintDialog({ store, order, rounds, onClose }: Props) {
  const { print } = usePrinting()
  const [picked, setPicked] = useState(rounds[0]?.id ?? '')
  const [station, setStation] = useState('')
  const round = rounds.find((r) => r.id === picked) ?? rounds[0]
  if (!round) return null
  const stations = stationsOf(round.lines)
  const part = stations.includes(station) ? station : undefined
  return (
    <ActionDialog
      title={`In phiếu bếp, ${order.label}`}
      submitLabel="In phiếu bếp"
      onClose={onClose}
      onSubmit={async () => {
        const sent = await print({
          store,
          kind: 'KITCHEN',
          documentId: round.id,
          part,
          body: () => (
            <KitchenSlip
              label={order.label}
              sentAt={round.sentAt}
              station={part}
              lines={atStation(round.lines, part)}
            />
          ),
        })
        return sent ? undefined : 'Chưa in được. Bấm lại để thử lần nữa.'
      }}
    >
      <LabeledField label="Lượt gọi">
        {(c) => (
          <PickOne
            {...c}
            value={round.id}
            onChange={setPicked}
            options={rounds.map((r) => ({
              value: r.id,
              label: `${formatTime(r.sentAt)}, ${r.lines.reduce((sum, l) => sum + l.quantity, 0)} món`,
            }))}
          />
        )}
      </LabeledField>
      {stations.length > 1 && (
        <LabeledField label="Khu">
          {(c) => (
            <PickOne
              {...c}
              value={part ?? 'ALL'}
              onChange={(v) => setStation(v === 'ALL' ? '' : v)}
              options={[
                { value: 'ALL', label: 'Tất cả' },
                ...stations.map((s) => ({ value: s, label: s })),
              ]}
            />
          )}
        </LabeledField>
      )}
    </ActionDialog>
  )
}
