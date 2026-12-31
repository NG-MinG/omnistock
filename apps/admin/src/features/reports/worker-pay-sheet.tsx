import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import {
  putWorkerPayment,
  putWorkerPaymentVoided,
  type StoreView,
  useGetWorkerPaymentDraft,
  useListWorkerPayments,
  type WorkerPaymentView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoreMenu } from '@/components/more-menu'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { Problem } from '@/components/problem'
import { StatusPill } from '@/components/status-pill'
import { toast } from '@/components/ui/toast'
import { businessDay, formatDate, formatDay, formatDigits, formatVnd, shiftDay } from '@/lib/format'
import { useSaving } from '@/lib/use-saving'
import { LONGEST, type Period, periodText } from './period'

/** Ngày dạng năm-tháng-ngày nên so như chữ. */
const earliest = (...days: [string, ...string[]]) => days.toSorted()[0] ?? days[0]

type Props = {
  store: StoreView
  worker: { id: string; name: string }
  /** Kỳ đang xem ở báo cáo, để gợi ý cho lần chốt đầu tiên. */
  period: Period
  onClose: () => void
}

/** Chốt hoa hồng một kỳ. Số tiền do máy chủ tính, ở đây không gõ được. */
export function WorkerPaySheet({ store, worker, period, onClose }: Props) {
  const today = businessDay()
  const yesterday = shiftDay(today, -1)
  const [id] = useState(() => crypto.randomUUID())
  const [picked, setPicked] = useState<Period>(() => {
    const to = earliest(period.to, yesterday)
    return { from: earliest(period.from, to), to }
  })
  const [voiding, setVoiding] = useState<WorkerPaymentView | null>(null)
  const draft = useGetWorkerPaymentDraft(
    store.id,
    { workerId: worker.id, ...picked },
    { query: { placeholderData: (before) => before } },
  )
  const history = useListWorkerPayments(store.id, { workerId: worker.id })
  const now = draft.data
  const settled = now?.continues && now.from > yesterday
  const { saving, problem, submit } = useSaving(async () => {
    if (!now || draft.isPlaceholderData) return 'Đang tính hoa hồng, thử lại sau giây lát'
    if (settled) return 'Đã chốt hết hôm qua, chưa có ngày nào để chốt thêm'
    if (now.openOrder) return `Đóng đơn ${now.openOrder} rồi chốt`
    if (now.amount < 0) return 'Hoàn tiền nhiều hơn hoa hồng, chọn kỳ dài hơn'
    await putWorkerPayment(store.id, id, {
      workerId: worker.id,
      from: now.from,
      to: now.to,
      amount: now.amount,
    })
    toast.add({ type: 'success', title: `Đã ghi trả ${worker.name} ${formatVnd(now.amount)}` })
    onClose()
    return undefined
  })
  const lastDay = (from: string) => earliest(shiftDay(from, LONGEST - 1), yesterday)
  return (
    <>
      <EditorSheet
        title={`Hoa hồng của ${worker.name}`}
        submitLabel={now && !settled ? `Đã trả ${formatVnd(Math.max(0, now.amount))}` : 'Đã trả'}
        dirty={false}
        saving={saving}
        onSubmit={submit}
        onClose={onClose}
        notice={problem && <Problem>{problem}</Problem>}
      >
        <FormSection title="Kỳ này">
          {draft.error ? (
            <LoadError error={draft.error} retry={() => void draft.refetch()} />
          ) : !now ? (
            <LoadingPage shape="rows" />
          ) : settled ? (
            <p>Đã chốt hết ngày {formatDay(shiftDay(now.from, -1))}. Mai chốt tiếp được.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {now.continues ? (
                  <div className="flex flex-col gap-2">
                    <span className="font-normal text-sm">Từ ngày</span>
                    <span className="flex h-10 items-center tabular-nums">
                      {formatDay(now.from)}
                    </span>
                  </div>
                ) : (
                  <LabeledField label="Từ ngày">
                    {(c) => (
                      <DayField
                        {...c}
                        label="Từ ngày"
                        last={yesterday}
                        value={picked.from}
                        onChange={(from) =>
                          setPicked(({ to }) => {
                            const last = lastDay(from)
                            return { from, to: to < from ? from : earliest(to, last) }
                          })
                        }
                      />
                    )}
                  </LabeledField>
                )}
                <LabeledField label="Đến hết ngày">
                  {(c) => (
                    <DayField
                      {...c}
                      label="Đến hết ngày"
                      first={now.from}
                      last={lastDay(now.from)}
                      value={now.to}
                      onChange={(to) => setPicked({ from: now.from, to })}
                    />
                  )}
                </LabeledField>
              </div>
              <div
                aria-live="polite"
                className={draft.isPlaceholderData ? 'opacity-60' : undefined}
              >
                <p className="display text-2xl tabular-nums">{formatVnd(now.amount)}</p>
                <p className="text-muted-foreground tabular-nums">
                  {formatDigits(now.services)} lần, thu {formatVnd(now.paid)}
                </p>
              </div>
              {now.openOrder && (
                <Problem tone="attention">
                  Còn đơn chưa đóng: {now.openOrder}. Đóng đơn rồi mới chốt được.
                </Problem>
              )}
              <p className="text-muted-foreground text-xs">
                Chưa tính lương cứng và thuế. Trả bằng tiền trong két thì ghi thêm Chi khác ở ca.
              </p>
            </>
          )}
        </FormSection>
        {history.error ? (
          <LoadError error={history.error} retry={() => void history.refetch()} />
        ) : (
          history.data &&
          history.data.length > 0 && (
            <FormSection title="Đã trả">
              <Paged rows={history.data} label="Các lần trả">
                {(rows) => (
                  <ul className="divide-y">
                    {rows.map((p) => (
                      <li key={p.id} className="flex min-h-12 items-center gap-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block font-normal tabular-nums">
                            {periodText(p, today)}
                          </span>
                          <span
                            className="block truncate text-muted-foreground text-xs"
                            title={p.createdBy}
                          >
                            {formatDate(p.createdAt)}, {p.createdBy} ghi
                          </span>
                        </span>
                        {p.voidedAt && <StatusPill tone="gone">Đã hủy</StatusPill>}
                        <span
                          className={`shrink-0 font-medium tabular-nums ${p.voidedAt ? 'text-muted-foreground line-through' : ''}`}
                        >
                          {formatVnd(p.amount)}
                        </span>
                        {p.latest && (
                          <MoreMenu
                            label={`Việc khác của kỳ ${periodText(p, today)}`}
                            items={[
                              {
                                label: 'Hủy lần chốt này',
                                icon: Undo2,
                                onClick: () => setVoiding(p),
                              },
                            ]}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Paged>
            </FormSection>
          )
        )}
      </EditorSheet>
      {voiding && (
        <ActionDialog
          title={`Hủy lần chốt ${periodText(voiding, today)}`}
          description={`${formatVnd(voiding.amount)} thành chưa trả, chốt lại được từ ngày ${formatDay(voiding.from)}. Dòng này vẫn nằm trong danh sách.`}
          submitLabel="Hủy lần chốt"
          onClose={() => setVoiding(null)}
          onSubmit={async () => {
            await putWorkerPaymentVoided(store.id, voiding.id)
            return undefined
          }}
        />
      )}
    </>
  )
}
