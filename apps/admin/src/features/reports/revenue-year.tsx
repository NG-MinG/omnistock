import { useNavigate } from '@tanstack/react-router'
import { BellRing, Pencil, Store } from 'lucide-react'
import { useState } from 'react'
import { putRevenueMark, type RevenueYear, useGetRevenueYear } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { BarChart } from '@/components/bar-chart'
import { Figure, Figures } from '@/components/figures'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Section } from '@/components/section'
import { SelectMenu } from '@/components/select-menu'
import { Button } from '@/components/ui/button'
import { businessDay, formatDigits, formatVnd } from '@/lib/format'
import { markNotice, percentOf } from '@/lib/revenue-mark'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { ShareBar } from './share-bar'

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

export function RevenueYearPage({ year, onYear }: { year: number; onYear: (y: number) => void }) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const revenue = useGetRevenueYear(year)
  const [asking, setAsking] = useState(false)
  const now = Number(businessDay().slice(0, 4))
  return (
    <>
      <PageHeader
        title="Doanh thu cả năm"
        hint={say(
          'Cộng mọi cửa hàng và mọi kênh, theo ngày kinh doanh, chưa trừ tiền hoàn. Mức cần nhắc là do bạn nhập; hỏi kế toán để biết mức đúng với quán mình.',
        )}
        back={{
          label: 'Về Báo cáo',
          onClick: () =>
            void navigate({ to: '/shops/$tenantId/reports', params: { tenantId: tenant.id } }),
        }}
        action={
          <SelectMenu
            label="Năm"
            value={String(year)}
            options={[now, now - 1].map((y) => ({ key: String(y), label: String(y) }))}
            onChange={(y) => onYear(Number(y))}
          />
        }
      />
      {revenue.isPending ? (
        <LoadingPage shape="figures" />
      ) : !revenue.data ? (
        <LoadError error={revenue.error} retry={() => void revenue.refetch()} />
      ) : (
        <Year revenue={revenue.data} onMark={() => setAsking(true)} />
      )}
      {asking && revenue.data && (
        <MarkDialog revenue={revenue.data} onClose={() => setAsking(false)} />
      )}
    </>
  )
}

function Year({ revenue, onMark }: { revenue: RevenueYear; onMark: () => void }) {
  const { mark, counted, soldBefore, months, stores, sales } = revenue
  const notice = markNotice(revenue)
  const most = Math.max(1, ...stores.map((s) => s.sales))
  return (
    <>
      {notice && <Notice>{notice} Hỏi kế toán về hóa đơn, thuế.</Notice>}
      <Figures>
        <Figure
          label="Đã bán trong năm"
          main
          note={soldBefore > 0 && `gồm ${formatVnd(soldBefore)} bán trước khi dùng Omnistock`}
        >
          {formatVnd(counted)}
        </Figure>
        <Figure label="Mức cần nhắc">{mark == null ? 'Chưa đặt' : formatVnd(mark)}</Figure>
        <Figure label="Hoàn tiền">{formatVnd(revenue.refunded)}</Figure>
      </Figures>
      <div className="bleed pad flex flex-wrap items-center gap-x-4 gap-y-3 border-b py-4">
        {mark != null && (
          <div className="flex min-w-40 flex-1 items-center gap-3">
            <progress
              aria-label="Đã tới bao nhiêu của mức cần nhắc"
              className="bar"
              max={mark}
              value={Math.min(counted, mark)}
            />
            <span className="shrink-0 font-medium tabular-nums">
              {formatDigits(percentOf(counted, mark))}%
            </span>
          </div>
        )}
        <Button variant={mark == null ? 'default' : 'secondary'} onClick={onMark}>
          {mark == null ? <BellRing aria-hidden /> : <Pencil aria-hidden />}
          {mark == null ? 'Đặt mức cần nhắc' : 'Sửa mức'}
        </Button>
      </div>
      {sales > 0 && (
        <BarChart
          title="Bán theo tháng"
          bars={MONTHS.map((m) => {
            const row = months.find((r) => r.month === m)
            const value = row?.sales ?? 0
            return {
              key: String(m),
              label: `T${m}`,
              value,
              text: `Tháng ${m}: ${formatVnd(value)}, ${formatDigits(row?.orders ?? 0)} đơn`,
            }
          })}
        />
      )}
      {stores.length > 1 && (
        <Section title={say('Theo cửa hàng')}>
          <ul className="grid grid-cols-1 gap-4 py-4">
            {stores.map((s) => (
              <li key={s.storeId} className="grid grid-cols-1 gap-1.5">
                <span className="flex items-center gap-2">
                  <Store aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate font-medium" title={s.name}>
                    {s.name}
                  </span>
                  <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                    {formatDigits(s.orders)} đơn
                  </span>
                  <span className="ml-auto shrink-0 font-medium tabular-nums">
                    {formatVnd(s.sales)}
                  </span>
                </span>
                <ShareBar value={s.sales} most={most} total={sales} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}

function MarkDialog({ revenue, onClose }: { revenue: RevenueYear; onClose: () => void }) {
  const [mark, setMark] = useState<number | null>(revenue.mark ?? null)
  const [before, setBefore] = useState<number | null>(revenue.soldBefore || null)
  return (
    <ActionDialog
      title={`Mức cần nhắc năm ${revenue.year}`}
      description="Nhắc khi bán được 80% mức này và khi tới mức. Omnistock không biết mức đúng của bạn, hãy hỏi kế toán."
      submitLabel="Lưu mức"
      onClose={onClose}
      onSubmit={async () => {
        if (mark === 0) return 'Bỏ trống nếu không cần nhắc'
        await putRevenueMark(revenue.year, {
          mark,
          soldBefore: before ?? 0,
          version: revenue.version ?? null,
        })
        return undefined
      }}
    >
      <LabeledField label="Mức cả năm" hint="Bỏ trống là không nhắc">
        {(c) => <MoneyInput placeholder="Số kế toán đưa" {...c} value={mark} onChange={setMark} />}
      </LabeledField>
      <LabeledField
        label="Đã bán trước khi dùng Omnistock"
        hint={`Chỉ tính trong năm ${revenue.year}`}
      >
        {(c) => (
          <MoneyInput
            placeholder="Bỏ trống nếu không có"
            {...c}
            value={before}
            onChange={setBefore}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
