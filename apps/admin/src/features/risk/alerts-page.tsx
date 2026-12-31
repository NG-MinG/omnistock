import { Link } from '@tanstack/react-router'
import {
  BadgePercent,
  CircleX,
  Clock,
  Coins,
  FileDown,
  Flag,
  HandCoins,
  ListFilter,
  type LucideIcon,
  MessageSquareText,
  PackageMinus,
  ReceiptText,
  Scale,
  ShieldCheck,
  Tags,
  Ticket,
  TimerOff,
  Undo2,
  User,
} from 'lucide-react'
import { useState } from 'react'
import {
  type ConclusionRequestOutcome,
  getListConcludedAlertsQueryKey,
  listConcludedAlerts,
  putRiskConclusion,
  type RiskAlertView,
  type RiskAlertViewRule,
  type StoreView,
  useListRiskAlerts,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { LabeledField } from '@/components/labeled-field'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { OlderRows } from '@/components/older-rows'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { PickOne } from '@/components/pick-one'
import { Section } from '@/components/section'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, searchKey } from '@/lib/format'
import { useBatches } from '@/lib/use-batches'
import { useTenant } from '@/session/tenant'
import { AlertFigure } from './alert-figure'
import { describeAlert, RULE_TITLES } from './alert-text'

export const OUTCOMES: Record<ConclusionRequestOutcome, string> = {
  FALSE_ALARM: 'Không có vấn đề',
  CONFIRMED: 'Đúng là có vấn đề',
  UNCLEAR: 'Chưa rõ',
}

const ICONS: Record<RiskAlertViewRule, LucideIcon> = {
  CANCEL_AFTER_BILL: ReceiptText,
  CANCEL_RATE: CircleX,
  CASH_DIFFERENCE: Scale,
  DISCOUNT_AFTER_BILL: BadgePercent,
  STOCK_LOSS: PackageMinus,
  POINTS_OFTEN: Coins,
  STAFF_TIP: MessageSquareText,
  REFUND_WITHOUT_GOODS: Undo2,
  GUEST_REPORT: Flag,
  CLOCK_STOPPED_EARLY: TimerOff,
  DEPOSIT_ELSEWHERE: HandCoins,
  GROUP_PRICE_OFTEN: Tags,
  TICKETS_SHORT: Ticket,
  CHANNEL_PRICE_LOW: FileDown,
}

export function AlertsPage({ store }: { store: StoreView }) {
  const alerts = useListRiskAlerts(store.id, { query: { refetchInterval: 60_000 } })
  const [find, setFind] = useState('')
  const [rule, setRule] = useState<RiskAlertViewRule | 'ALL'>('ALL')
  const concluded = useBatches<RiskAlertView[], RiskAlertView>(
    getListConcludedAlertsQueryKey(store.id),
    (slice) => listConcludedAlerts(store.id, slice),
    (page) => page,
  )
  if (alerts.isPending || concluded.query.isPending) return <LoadingPage />
  if (!alerts.data || !concluded.rows) {
    const failed = alerts.data ? concluded.query : alerts
    return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  }
  const all = [...alerts.data.filter((a) => !a.conclusion), ...concluded.rows]
  const shown = all.filter(
    (a) =>
      (rule === 'ALL' || a.rule === rule) &&
      searchKey(`${RULE_TITLES[a.rule]} ${a.people.join(' ')}`).includes(searchKey(find)),
  )
  const open = shown.filter((a) => !a.conclusion)
  const done = shown.filter((a) => a.conclusion)
  const kinds = (Object.keys(ICONS) as RiskAlertViewRule[])
    .map((key) => ({
      key,
      label: RULE_TITLES[key],
      icon: ICONS[key],
      count: all.filter((a) => a.rule === key).length,
    }))
    .filter((k) => k.count > 0 || k.key === rule)
  return (
    <>
      <PageHeader
        title="Cảnh báo"
        hint="Cảnh báo chỉ nêu việc lạ, chưa phải kết luận ai sai. Hỏi người liên quan trước khi quyết định."
      />
      <ListToolbar
        total={all.length}
        search={{ label: 'Tìm việc, người liên quan', value: find, onChange: setFind }}
        selects={[
          {
            label: 'Loại cảnh báo',
            value: rule,
            options: [
              { key: 'ALL', label: 'Mọi loại', icon: ListFilter, count: all.length },
              ...kinds,
            ],
            onChange: (key) => setRule(key as RiskAlertViewRule | 'ALL'),
          },
        ]}
      />
      {all.length > 0 && shown.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setRule('ALL')
          }}
        />
      )}
      {open.length === 0 && (all.length === 0 || shown.length > 0) && (
        <EmptyState icon={ShieldCheck} title="Không có cảnh báo nào cần xem." />
      )}
      {open.length > 0 && (
        <Paged rows={open} label="cảnh báo cần xem" filter={`${rule}|${find}`}>
          {(rows) => (
            <ul className="rows border-b">
              {rows.map((a) => (
                <OpenAlert key={a.id} store={store} alert={a} />
              ))}
            </ul>
          )}
        </Paged>
      )}
      {done.length > 0 && (
        <Section title="Đã kết luận" count={done.length}>
          <Paged rows={done} label="cảnh báo đã kết luận" filter={`${rule}|${find}`}>
            {(rows) => (
              <ul className="divide-y">
                {rows.map((a) => (
                  <li key={a.id} className="py-3">
                    <Facts store={store} alert={a} level="h3" />
                    {a.conclusion && (
                      <p className="break-words pt-1">
                        <strong>{OUTCOMES[a.conclusion.outcome]}</strong>
                        {a.conclusion.note && `: ${a.conclusion.note}`}{' '}
                        <span className="text-muted-foreground">
                          ({a.conclusion.by}, {formatDateTime(a.conclusion.at)})
                        </span>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        </Section>
      )}
      <OlderRows query={concluded.query} loaded={concluded.rows.length} />
    </>
  )
}

function Facts(props: { store: StoreView; alert: RiskAlertView; level: 'h2' | 'h3' }) {
  const { alert: a, level: Heading } = props
  const tenant = useTenant()
  return (
    <>
      <Heading className="display text-sm">{RULE_TITLES[a.rule]}</Heading>
      <AlertFigure alert={a} />
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1.5 text-muted-foreground">
        {(a.rule === 'STAFF_TIP' || a.people.length > 0) && (
          <Meta icon={User} label="Người liên quan:">
            {a.people.join(', ') || 'Người gửi giấu tên'}
          </Meta>
        )}
        <Meta icon={Clock} label="lúc">
          {formatDateTime(a.raisedAt)}
        </Meta>
        {a.orderId && (
          <Link
            to="/shops/$tenantId/orders/$orderId"
            params={{ tenantId: tenant.id, orderId: a.orderId }}
            search={{ store: props.store.id }}
            className="inline-flex items-center gap-1.5 text-primary underline underline-offset-4 pointer-coarse:min-h-11"
          >
            <ReceiptText aria-hidden className="size-4" />
            <span className="sr-only">Xem đơn </span>
            {a.orderLabel}
          </Link>
        )}
      </p>
    </>
  )
}

function OpenAlert({ store, alert }: { store: StoreView; alert: RiskAlertView }) {
  const [deciding, setDeciding] = useState(false)
  return (
    <li className="pad grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="flex min-w-0 gap-4">
        <IconTile icon={ICONS[alert.rule]} />
        <div className="min-w-0 flex-1">
          <Facts store={store} alert={alert} level="h2" />
        </div>
      </div>
      <Button variant="secondary" onClick={() => setDeciding(true)}>
        Ghi kết luận
      </Button>
      {deciding && (
        <ConclusionDialog store={store} alert={alert} onClose={() => setDeciding(false)} />
      )}
    </li>
  )
}

function ConclusionDialog(props: { store: StoreView; alert: RiskAlertView; onClose: () => void }) {
  const [outcome, setOutcome] = useState<ConclusionRequestOutcome | ''>('')
  const [note, setNote] = useState('')
  return (
    <ActionDialog
      title={RULE_TITLES[props.alert.rule]}
      description="Hỏi người liên quan trước. Kết luận không sửa lại được và được ghi vào nhật ký."
      submitLabel="Ghi kết luận"
      onClose={props.onClose}
      onSubmit={async () => {
        if (!outcome) return 'Chọn kết luận'
        await putRiskConclusion(props.store.id, props.alert.id, { outcome, note })
        return undefined
      }}
    >
      <p className="whitespace-pre-line break-words rounded-lg bg-secondary px-3 py-2">
        {describeAlert(props.alert)}
      </p>
      <LabeledField label="Kết luận" required>
        {(c) => (
          <PickOne
            {...c}
            value={outcome}
            onChange={setOutcome}
            placeholder="Chọn kết luận"
            options={Object.entries(OUTCOMES).map(([value, label]) => ({
              value: value as ConclusionRequestOutcome,
              label,
            }))}
          />
        )}
      </LabeledField>
      <LabeledField label="Đã tìm hiểu được gì">
        {(c) => (
          <Textarea
            placeholder="Ví dụ: khách đổi ý, có quản lý chứng kiến"
            {...c}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
