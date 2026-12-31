import { Printer } from 'lucide-react'
import type { ShiftView, StoreView } from '@/api/generated/api'
import { Button } from '@/components/ui/button'
import { usePrinting } from '@/features/printing/printing'
import { ShiftSlip } from '@/features/printing/slips'

/** Đếm xong mới có gì để in; ca đang mở thì không hiện. */
export function PrintShift({ store, shift }: { store: StoreView; shift: ShiftView }) {
  const { print, busy } = usePrinting()
  if (!shift.closedAt) return null
  return (
    <Button
      variant="secondary"
      className="mt-2"
      disabled={busy}
      onClick={() =>
        void print({
          store,
          kind: 'SHIFT',
          documentId: shift.id,
          body: () => <ShiftSlip shift={shift} />,
        })
      }
    >
      <Printer aria-hidden />
      In phiếu đóng ca<span className="sr-only"> của {shift.cashier}</span>
    </Button>
  )
}
