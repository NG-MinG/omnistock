import { formatVnd } from '@omnistock/shared/format'
import { CircleCheck, Flag } from 'lucide-react'
import { useRef, useState } from 'react'
import type { BillReportRequest, GuestBill } from '@/api/generated/api'
import { Button } from '@/components/button'
import { Choices, Pick, showFirst, TextField } from '@/components/fields'
import { Sheet } from '@/components/sheet'

const PROBLEMS: Record<BillReportRequest['problem'], string> = {
  WRONG_TOTAL: 'Bị đòi khác số ở đây',
  EXTRA_ITEMS: 'Có món tôi không gọi',
  ODD_ACCOUNT: 'Tài khoản nhận tiền không phải của quán',
  OTHER: 'Chuyện khác',
}

const timeOf = (iso: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso))

type ReportProps = { bill: GuestBill; onReport: () => void }

/** Đã báo thì thành một câu, vì mỗi lượt ngồi chỉ báo một lần. */
export function ReportLink({ bill, onReport }: ReportProps) {
  return bill.reported ? (
    <p className="flex min-h-11 items-center justify-center gap-2 text-muted-foreground text-sm">
      <CircleCheck aria-hidden className="size-4.5 text-primary" />
      Đã báo chủ quán bill này sai
    </p>
  ) : (
    <button
      type="button"
      onClick={onReport}
      className="mx-auto flex min-h-11 items-center gap-2 rounded-lg px-3 font-normal text-primary text-sm"
    >
      <Flag aria-hidden className="size-4.5" />
      Bill này sai?
    </button>
  )
}

/** Số quán đã ghi, để khách so với số mình vừa trả. */
export function ClosedBill({ bill, onReport }: ReportProps) {
  return (
    <section aria-label="Bill vừa đóng" className="sheet rise grid gap-1 p-4 text-center">
      <h2 className="font-medium">Quán ghi bill của bạn là</h2>
      <p className="display text-2xl tabular-nums">{formatVnd(bill.total)}</p>
      {bill.closedAt && (
        <p className="text-muted-foreground text-sm">Đóng bàn lúc {timeOf(bill.closedAt)}</p>
      )}
      <ReportLink bill={bill} onReport={onReport} />
    </section>
  )
}

type SheetProps = {
  bill: GuestBill
  busy: boolean
  /** Lỗi của lần gửi vừa rồi. */
  failure: string | undefined
  onSend: (id: string, report: BillReportRequest) => void
  onClose: () => void
}

export function ReportSheet({ bill, busy, failure, onSend, onClose }: SheetProps) {
  // Giữ nguyên khi bấm lại, nên gửi lại lúc đứt mạng không thành hai lần báo.
  const id = useRef(crypto.randomUUID())
  const form = useRef<HTMLDivElement>(null)
  const [problem, setProblem] = useState<BillReportRequest['problem']>()
  const [asked, setAsked] = useState('')
  const [message, setMessage] = useState('')
  const [wrong, setWrong] = useState<{ problem?: string; message?: string }>({})

  function send() {
    const found = {
      ...(!problem && { problem: 'Chọn chỗ sai' }),
      ...(problem === 'OTHER' && !message.trim() && { message: 'Ghi giúp quán chuyện gì sai' }),
    }
    setWrong(found)
    if (showFirst(form.current, ['problem', 'message'], found) || !problem) return
    onSend(id.current, {
      problem,
      asked: problem === 'WRONG_TOTAL' && asked ? Number(asked) : null,
      message: message.trim() || null,
    })
  }

  return (
    <Sheet
      title="Bill này sai ở đâu?"
      onClose={onClose}
      footer={
        <>
          {failure && (
            <p role="alert" className="text-destructive">
              {failure}
            </p>
          )}
          <p className="text-muted-foreground text-sm">
            Phục vụ và thu ngân không xem được lời báo này. Mỗi bill chỉ báo một lần.
          </p>
          <Button className="w-full" disabled={busy} onClick={send}>
            {busy ? 'Đang gửi…' : 'Báo chủ quán'}
          </Button>
        </>
      }
    >
      <div ref={form} className="grid gap-5 pt-3">
        <p className="flex items-baseline justify-between gap-4 rounded-lg bg-secondary px-3 py-2.5">
          Số ở đây
          <strong className="display text-lg tabular-nums">{formatVnd(bill.total)}</strong>
        </p>
        <Choices label="Chỗ sai" field="problem" problem={wrong.problem}>
          <div className="grid gap-2">
            {(Object.keys(PROBLEMS) as BillReportRequest['problem'][]).map((key) => (
              <Pick
                key={key}
                name="problem"
                checked={problem === key}
                onPick={() => {
                  setProblem(key)
                  setWrong({})
                }}
              >
                {PROBLEMS[key]}
              </Pick>
            ))}
          </div>
        </Choices>
        {problem === 'WRONG_TOTAL' && (
          <TextField
            label="Bạn bị đòi bao nhiêu"
            placeholder="Ví dụ: 180.000"
            inputMode="numeric"
            autoComplete="off"
            value={asked && new Intl.NumberFormat('vi-VN').format(Number(asked))}
            onText={(v) => setAsked(v.replace(/\D/g, '').slice(0, 9))}
          />
        )}
        <TextField
          field="message"
          label="Kể thêm"
          placeholder="Món nào, ai đưa bill"
          autoComplete="off"
          maxLength={300}
          value={message}
          problem={wrong.message}
          onText={setMessage}
        />
      </div>
    </Sheet>
  )
}
