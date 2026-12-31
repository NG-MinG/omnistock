import { Link } from '@tanstack/react-router'
import { CalendarDays, Inbox, NotebookPen, Phone, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  deletePilotRequest,
  type PilotRequestView,
  type PilotRequestViewOutcome,
  putPilotOutcome,
  useListPilotRequests,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { telLink } from '@/components/facts'
import { LabeledField } from '@/components/labeled-field'
import { SearchBox } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PlainPage } from '@/components/plain-page'
import { StatusPill } from '@/components/status-pill'
import { buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, searchKey } from '@/lib/format'
import { OperatorOnly } from './operator-only'

type Outcome = NonNullable<PilotRequestViewOutcome>

/** API trả tối đa bấy nhiêu, người chưa gọi trước. */
const SHOWN = 200
const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: 'INTERESTED', label: 'Muốn chạy thử' },
  { value: 'NO_ANSWER', label: 'Chưa gọi được' },
  { value: 'DECLINED', label: 'Không hợp' },
]
const TONES = { INTERESTED: 'busy', NO_ANSWER: 'attention', DECLINED: 'gone' } as const
const outcomeLabel = (outcome: Outcome) => OUTCOMES.find((o) => o.value === outcome)?.label

/** Người đăng ký chạy thí điểm từ trang giới thiệu (docs/specs/LND-1). */
export const PilotRequestsPage = () => (
  <OperatorOnly>
    <PilotRequests />
  </OperatorOnly>
)

function PilotRequests() {
  const [find, setFind] = useState('')
  const [calling, setCalling] = useState<PilotRequestView | null>(null)
  const [removing, setRemoving] = useState<PilotRequestView | null>(null)
  const requests = useListPilotRequests()
  const all = requests.data ?? []
  const key = searchKey(find.trim())
  const rows = all.filter((r) => searchKey(`${r.name} ${r.phone} ${r.trade}`).includes(key))
  const who = (r: PilotRequestView) => (
    <>
      <span className="line-clamp-2 whitespace-normal break-words font-medium" title={r.name}>
        {r.name}
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">{r.phone}</span>
    </>
  )
  const trade = (r: PilotRequestView) => (
    <span className="grid min-w-0">
      <span className="line-clamp-1 whitespace-normal break-words">{r.trade}</span>
      <span className="text-muted-foreground text-xs">{r.shopSize}</span>
    </span>
  )
  const note = (r: PilotRequestView) =>
    r.note && (
      <span className="line-clamp-2 min-w-0 max-w-80 whitespace-normal break-words" title={r.note}>
        {r.note}
      </span>
    )
  const outcome = (r: PilotRequestView) =>
    r.outcome && (
      <span className="grid min-w-0 max-w-64 justify-items-start gap-1 whitespace-normal">
        <StatusPill tone={TONES[r.outcome]}>{outcomeLabel(r.outcome)}</StatusPill>
        {r.outcomeNote && (
          <span className="line-clamp-2 min-w-0 break-words" title={r.outcomeNote}>
            {r.outcomeNote}
          </span>
        )}
      </span>
    )
  const sentAt = (r: PilotRequestView) => (
    <Meta icon={CalendarDays} label="Gửi lúc">
      {formatDateTime(r.createdAt)}
    </Meta>
  )
  const actions = (r: PilotRequestView) => (
    <MoreMenu
      label={`Việc với ${r.name}`}
      items={[
        {
          label: `Gọi ${r.phone}`,
          icon: Phone,
          onClick: () => location.assign(telLink(r.phone)),
        },
        { label: 'Ghi kết quả', icon: NotebookPen, onClick: () => setCalling(r) },
        { label: 'Xóa', icon: Trash2, onClick: () => setRemoving(r) },
      ]}
    />
  )
  return (
    <PlainPage
      title="Đăng ký mới"
      wide
      action={
        <Link to="/platform" className={buttonVariants({ variant: 'outline' })}>
          Cửa hàng và đại lý
        </Link>
      }
    >
      <div className="panel pad sheet overflow-clip">
        {all.length > 0 && (
          <div className="bleed pad flex border-b py-3">
            <SearchBox
              wide
              label="Tên, số điện thoại, ngành"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </div>
        )}
        {requests.isPending && <LoadingPage shape="rows" />}
        {requests.isError && !requests.data && (
          <LoadError error={requests.error} retry={() => void requests.refetch()} />
        )}
        {requests.data?.length === 0 && (
          <EmptyState
            icon={Inbox}
            title="Chưa có ai đăng ký"
            detail="Người điền form ở trang giới thiệu hiện ở đây."
          />
        )}
        {all.length > 0 && rows.length === 0 && (
          <p className="py-6 text-muted-foreground">Không có đăng ký nào khớp.</p>
        )}
        {rows.length > 0 && (
          <DataTable
            filter={find}
            label="Đăng ký chạy thí điểm"
            groups={[
              { key: 'waiting', title: 'Chưa gọi', rows: rows.filter((r) => !r.outcome) },
              { key: 'done', title: 'Đã gọi', rows: rows.filter((r) => r.outcome) },
            ].filter((g) => g.rows.length > 0)}
            columns={[
              { key: 'who', label: 'Người đăng ký', fixed: true, cell: who },
              { key: 'trade', label: 'Ngành', cell: trade },
              { key: 'note', label: 'Đang vướng', cell: note },
              { key: 'outcome', label: 'Kết quả', cell: outcome },
              { key: 'sent', label: 'Gửi lúc', cell: sentAt },
              { key: 'action', label: 'Việc', action: true, cell: actions },
            ]}
            phone={(r) => (
              <div className="flex items-center gap-3">
                <div className="grid min-w-0 flex-1 gap-1">
                  <span className="block min-w-0">{who(r)}</span>
                  {trade(r)}
                  {note(r)}
                  {sentAt(r)}
                  <span className="empty:hidden">{outcome(r)}</span>
                </div>
                {actions(r)}
              </div>
            )}
          />
        )}
        {all.length === SHOWN && (
          <p className="py-3 text-muted-foreground">Đang hiện {SHOWN} đăng ký, chưa gọi trước.</p>
        )}
      </div>
      {calling && <Result request={calling} onClose={() => setCalling(null)} />}
      {removing && (
        <ActionDialog
          title={`Xóa đăng ký của ${removing.name}`}
          description="Xóa hẳn, không lấy lại được."
          submitLabel="Xóa đăng ký"
          onClose={() => setRemoving(null)}
          onSubmit={async () => {
            await deletePilotRequest(removing.id)
            return undefined
          }}
        />
      )}
    </PlainPage>
  )
}

function Result({ request, onClose }: { request: PilotRequestView; onClose: () => void }) {
  const [outcome, setOutcome] = useState<Outcome | ''>(request.outcome ?? '')
  const [note, setNote] = useState(request.outcomeNote ?? '')
  return (
    <ActionDialog
      title={`${request.name}, ${request.phone}`}
      description={request.note ?? undefined}
      submitLabel="Lưu kết quả"
      onClose={onClose}
      onSubmit={async () => {
        if (!outcome) return 'Chọn kết quả trước'
        await putPilotOutcome(request.id, { outcome, note, version: request.version })
        return undefined
      }}
    >
      <ChoiceGrid
        legend="Kết quả"
        columns={3}
        options={OUTCOMES}
        value={outcome}
        onChange={setOutcome}
      />
      <LabeledField label="Ghi chú">
        {(c) => (
          <Textarea
            {...c}
            rows={3}
            maxLength={500}
            placeholder="Hẹn ghé cửa hàng sáng thứ Hai"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
