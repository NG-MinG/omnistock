import { type CartLine, MOST_GOODS } from '@omnistock/shared/cart'
import { useState } from 'react'
import {
  type CustomerMatch,
  type PriceGroupView,
  putQuote,
  type StoreMenu,
  type StoreView,
} from '@/api/generated/api'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Problem } from '@/components/problem'
import { Stepper } from '@/components/stepper'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { businessDay, formatVnd, shiftDay } from '@/lib/format'
import { useSaving } from '@/lib/use-saving'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { isManager } from './labels'
import { repriced } from './wholesale'

type Props = {
  store: StoreView
  menu: StoreMenu
  cart: CartLine[]
  buyer: CustomerMatch | null
  group: PriceGroupView | undefined
  onMade: (quoteId: string) => void
  onClose: () => void
}

const KEPT_DAYS = 7

/** Mỗi hàng một dòng, kể cả khi trong giỏ hai người cùng làm một dịch vụ. */
function merged(cart: CartLine[]): CartLine[] {
  const rows = new Map<string, CartLine>()
  for (const line of cart) {
    const same = rows.get(line.item.id)
    rows.set(line.item.id, { ...line, quantity: line.quantity + (same?.quantity ?? 0) })
  }
  return [...rows.values()]
}

/** Lập báo giá từ giỏ ở Quầy. Chỉ chủ, quản lý ghi được giá thấp hơn giá bán. */
export function QuoteSheet({ store, menu, cart, buyer, group, onMade, onClose }: Props) {
  const tenant = useTenant()
  const bargains = isManager(tenant.role) && can(tenant, 'DISCOUNT')
  const [id] = useState(() => crypto.randomUUID())
  const [first] = useState(() => merged(cart))
  const [picked, setPicked] = useState(first)
  const [agreed, setAgreed] = useState<Record<string, number | null>>({})
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [until, setUntil] = useState(() => shiftDay(businessDay(), KEPT_DAYS))
  const lines = repriced(picked, menu, 'DIRECT', group)
  const priceOf = (l: CartLine) => agreed[l.item.id] ?? l.item.price
  const total = lines.reduce((sum, l) => sum + priceOf(l) * l.quantity, 0)
  const { saving, problem, submit } = useSaving(async () => {
    if (!title.trim()) return 'Nhập tên công trình hoặc tên gọi'
    const above = lines.find((l) => priceOf(l) > l.item.price)
    if (above) return `Giá báo của ${above.item.name} đang cao hơn giá bán`
    await putQuote(store.id, id, {
      title: title.trim(),
      customerId: buyer?.id ?? null,
      note: note.trim() || null,
      validUntil: until,
      lines: lines.map((l) => ({
        itemId: l.item.id,
        quantity: l.quantity,
        ...(priceOf(l) < l.item.price && { price: priceOf(l) }),
      })),
    })
    onMade(id)
    return undefined
  })
  return (
    <EditorSheet
      title="Lập báo giá"
      submitLabel="Lập báo giá"
      dirty={!!title || !!note || picked !== first || Object.keys(agreed).length > 0}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={
        <>
          {problem && <Problem>{problem}</Problem>}
          <p className="flex items-baseline justify-between gap-3">
            Tạm tính
            <span className="display text-lg tabular-nums">{formatVnd(total)}</span>
          </p>
        </>
      }
    >
      <FormSection>
        <LabeledField label="Tên công trình" required hint="Đừng ghi số điện thoại ở đây">
          {(c) => (
            <Input
              {...c}
              placeholder="Nhà anh Tư, Bình Chánh"
              autoComplete="off"
              maxLength={40}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          )}
        </LabeledField>
        {buyer && (
          <p className="flex justify-between gap-3">
            <span className="text-muted-foreground">Khách</span>
            <span className="min-w-0 truncate font-normal" title={buyer.name}>
              {buyer.name}
            </span>
          </p>
        )}
        <LabeledField label="Giữ giá đến">
          {(c) => (
            <DayField
              id={c.id}
              label="Giữ giá đến"
              value={until}
              first={businessDay()}
              onChange={setUntil}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Hàng và giá">
        <ul className="divide-y">
          {lines.map((l) => (
            <li key={l.item.id} className="grid gap-2 py-3 first:pt-0 last:pb-0">
              <span className="flex items-start justify-between gap-3 font-normal">
                <ItemName name={l.item.name} />
                <span className="shrink-0 tabular-nums">{formatVnd(priceOf(l) * l.quantity)}</span>
              </span>
              <span className="flex items-center justify-between gap-3">
                {bargains ? (
                  <span className="min-w-0 max-w-44 flex-1">
                    <MoneyInput
                      aria-label={`Giá báo ${l.item.name}`}
                      placeholder={formatVnd(l.item.price)}
                      value={priceOf(l)}
                      onChange={(price) => setAgreed((now) => ({ ...now, [l.item.id]: price }))}
                    />
                  </span>
                ) : (
                  <span className="text-muted-foreground tabular-nums">
                    {formatVnd(l.item.price)}
                  </span>
                )}
                <Stepper
                  name={l.item.name}
                  value={l.quantity}
                  max={MOST_GOODS}
                  onChange={(quantity) =>
                    setPicked((now) =>
                      now.map((p) => (p.item.id === l.item.id ? { ...p, quantity } : p)),
                    )
                  }
                />
              </span>
              {bargains && priceOf(l) !== l.item.price && (
                <span
                  className={`text-xs tabular-nums ${priceOf(l) > l.item.price ? 'text-destructive' : 'text-muted-foreground'}`}
                >
                  Giá bán {formatVnd(l.item.price)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </FormSection>
      <FormSection>
        <LabeledField label="Ghi chú">
          {(c) => (
            <Textarea
              {...c}
              placeholder="Giao từng đợt theo tiến độ"
              rows={2}
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </LabeledField>
      </FormSection>
    </EditorSheet>
  )
}
