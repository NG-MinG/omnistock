import { useState } from 'react'
import {
  type ChannelAccount,
  putChannelPayout,
  type StoreView,
  useGetChannelAccount,
} from '@/api/generated/api'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { SearchBox } from '@/components/list-toolbar'
import { MoneyInput } from '@/components/money-input'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { Problem } from '@/components/problem'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { holderOf } from '@/lib/channels'
import { businessDay, formatDate, formatVnd } from '@/lib/format'
import { useSaving } from '@/lib/use-saving'
import { Late } from './owed'
import { feePercent, findOwed, sumOwed } from './owed-orders'

type Props = { store: StoreView; holder: ChannelAccount; onClose: () => void }

/** Chọn các đơn nằm trong một lần họ trả, rồi ghi số thật về tài khoản. */
export function SettleSheet({ store, holder, onClose }: Props) {
  const { label } = holderOf(holder)
  const account = useGetChannelAccount(store.id, holder.account)
  const [id] = useState(() => crypto.randomUUID())
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [find, setFind] = useState('')
  const [received, setReceived] = useState<number | null>(null)
  const [paidOn, setPaidOn] = useState(() => businessDay())
  const [note, setNote] = useState('')
  const all = account.data?.orders ?? []
  const shown = findOwed(all, find)
  const chosen = all.filter((o) => picked.has(o.orderId))
  const owed = sumOwed(chosen)
  const kept = received === null ? null : owed - received
  const allShown = shown.length > 0 && shown.every((o) => picked.has(o.orderId))

  const toggle = (ids: string[], on: boolean) =>
    setPicked((now) => {
      const next = new Set(now)
      for (const one of ids) {
        if (on) next.add(one)
        else next.delete(one)
      }
      return next
    })

  const { saving, problem, submit } = useSaving(async () => {
    if (chosen.length === 0) return `Chọn các đơn ${label} đã trả`
    if (received === null) return `Nhập số tiền ${label} trả`
    await putChannelPayout(store.id, id, {
      ...(holder.channel ? { channel: holder.channel } : { courierId: holder.account }),
      orderIds: chosen.map((o) => o.orderId),
      owed,
      received,
      paidOn,
      ...(note.trim() && { note: note.trim() }),
    })
    toast.add({ type: 'success', title: `Đã đối soát ${chosen.length} đơn ${label}` })
    onClose()
    return undefined
  })

  return (
    <EditorSheet
      title={`Đối soát ${label}`}
      submitLabel={chosen.length > 0 ? `Đối soát ${chosen.length} đơn` : 'Đối soát'}
      dirty={picked.size > 0 || received !== null}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      aside={
        <FormSection title={`${label} trả`}>
          <dl className="flex items-baseline justify-between gap-3">
            <dt>Phải trả</dt>
            <dd className="display text-2xl tabular-nums">{formatVnd(owed)}</dd>
          </dl>
          <LabeledField label="Thực nhận" required>
            {(c) => <MoneyInput {...c} value={received} onChange={setReceived} />}
          </LabeledField>
          {kept !== null && chosen.length > 0 && (
            <p role="status" className="flex justify-between gap-3 tabular-nums">
              <span>{`${holder.channel ? 'Sàn' : 'Họ'} ${kept < 0 ? 'trả thêm' : 'giữ lại'}`}</span>
              <span className="font-medium">
                {formatVnd(Math.abs(kept))}
                {kept > 0 && ` (${String(feePercent(owed, received ?? 0)).replace('.', ',')}%)`}
              </span>
            </p>
          )}
          <LabeledField label="Ngày nhận tiền">
            {(c) => <DayField {...c} label="Ngày nhận tiền" value={paidOn} onChange={setPaidOn} />}
          </LabeledField>
          <LabeledField label="Ghi chú">
            {(c) => (
              <Input
                placeholder="Ví dụ: kỳ 16–22/12"
                {...c}
                value={note}
                maxLength={200}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </LabeledField>
        </FormSection>
      }
    >
      <FormSection title="Đơn trong lần trả này">
        {account.isPending && <LoadingPage shape="rows" />}
        {account.isError && !account.data && (
          <LoadError error={account.error} retry={() => void account.refetch()} />
        )}
        {all.length > 0 && (
          <>
            <SearchBox
              wide
              label={`Tìm mã ${holder.channel ? 'đơn' : 'vận đơn'}, hoặc dán nhiều mã`}
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
            <Pick
              checked={allShown}
              onChange={(on) =>
                toggle(
                  shown.map((o) => o.orderId),
                  on,
                )
              }
            >
              <span className="flex-1 font-medium">Chọn cả {shown.length} đơn</span>
              <span className="font-medium tabular-nums">{formatVnd(sumOwed(shown))}</span>
            </Pick>
            <Paged rows={shown} label="đơn chờ đối soát" inset filter={find}>
              {(rows) => (
                <ul className="divide-y">
                  {rows.map((o) => (
                    <li key={o.orderId}>
                      <Pick
                        checked={picked.has(o.orderId)}
                        onChange={(on) => toggle([o.orderId], on)}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate" title={o.label}>
                            {o.label}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 text-muted-foreground text-xs tabular-nums">
                            {!holder.channel && <span>{o.code ?? 'Chưa có mã vận đơn'}</span>}
                            {o.owed < 0 ? 'Hoàn tiền sau' : formatDate(o.at)}
                            {o.late && <Late at={o.at} />}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums">{formatVnd(o.owed)}</span>
                      </Pick>
                    </li>
                  ))}
                </ul>
              )}
            </Paged>
            {shown.length === 0 && <p className="text-muted-foreground">Không có đơn nào khớp.</p>}
            {account.data?.more && (
              <p className="text-muted-foreground">
                Đang hiện 500 đơn lâu nhất. Đối soát xong phần này thì các đơn sau hiện ra.
              </p>
            )}
          </>
        )}
      </FormSection>
    </EditorSheet>
  )
}

function Pick(props: {
  checked: boolean
  onChange: (on: boolean) => void
  children: React.ReactNode
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: ô chọn của Base UI nằm bên trong
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-paper px-1 py-1.5 hover:bg-accent">
      <Checkbox checked={props.checked} onCheckedChange={props.onChange} />
      {props.children}
    </label>
  )
}
