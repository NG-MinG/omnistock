import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Hourglass, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { type CustomerMatch, lookupCustomers } from '@/api/generated/api'
import { LabeledField } from '@/components/labeled-field'
import { PersonIcon } from '@/components/person'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { errorText } from '@/lib/form'
import { formatVnd } from '@/lib/format'
import { useSettled } from '@/lib/use-settled'

const SHORTEST = 3

type Props = {
  value: CustomerMatch | null
  onChange: (customer: CustomerMatch | null) => void
  /** Con số cần biết trước khi chọn: còn được nợ bao nhiêu, hay đang nợ bao nhiêu. */
  figure?: 'creditLeft' | 'debt'
  /** Có thì thêm được khách ngay khi tìm không thấy; nhận chữ đang gõ. */
  onAdd?: (typed: string) => void
}

const FIGURE = { creditLeft: 'Được nợ thêm', debt: 'Đang nợ' }

/** Tìm khách theo tên hoặc số. Không lướt được cả danh sách: phải biết khách là ai. */
export function CustomerPick({ value, onChange, figure, onAdd }: Props) {
  const [text, setText] = useState('')
  const query = useSettled(text.trim())
  const ready = query.length >= SHORTEST
  const found = useQuery({
    queryKey: ['customers', 'lookup', query],
    queryFn: () => lookupCustomers({ query }),
    enabled: ready && !value,
    placeholderData: keepPreviousData,
  })
  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-tint px-3 py-2.5 text-tint-ink">
        <Face customer={value} {...(figure && { figure })} />
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>
          Đổi<span className="sr-only"> khách</span>
        </Button>
      </div>
    )
  }
  const matches = ready ? found.data : undefined
  return (
    <div className="grid gap-2">
      <LabeledField label="Khách" required hint="Gõ từ 3 ký tự của tên hoặc số điện thoại">
        {(c) => (
          <Input
            placeholder="Tên hoặc số điện thoại"
            {...c}
            type="search"
            autoComplete="off"
            maxLength={100}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        )}
      </LabeledField>
      <div role="status">
        {ready && found.isError && <p className="text-destructive">{errorText(found.error)}</p>}
        {matches?.length === 0 && (
          <p className="text-muted-foreground">
            Không thấy khách này.{!onAdd && ' Nhờ quản lý thêm.'}
          </p>
        )}
      </div>
      {onAdd && matches?.length === 0 && (
        <Button type="button" variant="secondary" onClick={() => onAdd(query)}>
          <UserPlus aria-hidden />
          Thêm khách mới
        </Button>
      )}
      {!!matches?.length && (
        <ul
          aria-label="Khách tìm thấy"
          className="max-h-60 divide-y overflow-y-auto rounded-lg border"
        >
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => onChange(m)}
              >
                <Face customer={m} {...(figure && { figure })} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Face({ customer: c, figure }: { customer: CustomerMatch; figure?: Props['figure'] }) {
  return (
    <>
      <PersonIcon name={c.name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium" title={c.name}>
          {c.name}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          {figure && (
            <span className="whitespace-nowrap">
              {FIGURE[figure]} {formatVnd(c[figure])}
            </span>
          )}
          {c.phone && <span className="text-muted-foreground">{c.phone}</span>}
          {c.overdue && (
            <StatusPill tone="attention" icon={Hourglass}>
              Quá hạn
            </StatusPill>
          )}
        </span>
      </span>
    </>
  )
}
