import { Calculator, X } from 'lucide-react'
import { useState } from 'react'
import {
  type FormulaResult,
  type Menu,
  type ProgramRequest,
  type StoreView,
  tryLoyaltyProgram,
} from '@/api/generated/api'
import { DayField } from '@/components/day-field'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { errorText } from '@/lib/form'
import { businessDay } from '@/lib/format'
import { say } from '@/lib/wording'
import { FormulaLines } from './formula-result'
import { menuChoices } from './menu-choices'

type Bought = { id: string; name: string; paid: number | null }
type Props = {
  menu: Menu
  stores: StoreView[]
  store: StoreView
  /** Công thức đang gõ, chưa cần lưu. Trả một câu nếu còn chỗ sai. */
  program: () => ProgramRequest | string
  tiers: string[]
}

const clockNow = () =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())

/** Bill giả để xem khách được bao nhiêu điểm. Máy chủ tính, không ghi gì. */
export function FormulaTrial({ menu, stores, store, program, tiers }: Props) {
  const [tier, setTier] = useState('0')
  const [place, setPlace] = useState(store.id)
  const [day, setDay] = useState(() => businessDay())
  const [clock, setClock] = useState(clockNow)
  const [bought, setBought] = useState<Bought[]>([])
  const [answer, setAnswer] = useState<{ result: FormulaResult; tier: string }>()
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  // Đổi gì thì kết quả cũ không còn đúng.
  const fresh =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setAnswer(undefined)
      set(value)
    }
  const setLines = fresh(setBought)
  async function run() {
    const wanted = program()
    if (typeof wanted === 'string') return setProblem(wanted)
    if (bought.length === 0) return setProblem(say('Chọn ít nhất một món'))
    const items = bought.flatMap((b) => (b.paid ? [{ itemId: b.id, paid: b.paid }] : []))
    if (items.length < bought.length) return setProblem('Nhập số tiền lớn hơn 0')
    if (!clock) return setProblem('Nhập giờ trả tiền')
    setBusy(true)
    setProblem(undefined)
    try {
      const result = await tryLoyaltyProgram({
        program: wanted,
        tier: Math.min(Number(tier), wanted.tiers.length - 1),
        storeId: place,
        at: `${day}T${clock}:00`,
        items,
      })
      setAnswer({ result, tier: wanted.tiers[Number(tier)]?.name ?? '' })
    } catch (error) {
      setAnswer(undefined)
      setProblem(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <FormSection title="Thử công thức">
      <LabeledField label="Hạng của khách">
        {(c) => (
          <PickOne
            {...c}
            value={tier}
            onChange={fresh(setTier)}
            options={tiers.map((name, i) => ({
              value: String(i),
              label: name.trim() || `Hạng ${i + 1}`,
            }))}
          />
        )}
      </LabeledField>
      <LabeledField label={say('Khách mua món')}>
        {(c) => (
          <PickOne
            {...c}
            value=""
            placeholder={say('Chọn món')}
            options={menuChoices(menu, new Set(bought.map((b) => b.id)), false)}
            onChange={(id) => {
              const item = menu.items.find((i) => i.id === id)
              if (item) setLines([...bought, { id, name: item.name, paid: item.price || null }])
            }}
          />
        )}
      </LabeledField>
      {bought.map((b) => (
        <div key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <LabeledField label={b.name}>
            {(c) => (
              <MoneyInput
                {...c}
                placeholder="100.000"
                value={b.paid}
                onChange={(paid) =>
                  setLines(bought.map((x) => (x.id === b.id ? { ...x, paid } : x)))
                }
              />
            )}
          </LabeledField>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Bỏ ${b.name} khỏi bill thử`}
            onClick={() => setLines(bought.filter((x) => x.id !== b.id))}
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-3">
        <LabeledField label="Ngày trả tiền">
          {(c) => <DayField id={c.id} label="Ngày trả tiền" value={day} onChange={fresh(setDay)} />}
        </LabeledField>
        <LabeledField label="Lúc">
          {(c) => (
            <Input
              {...c}
              type="time"
              value={clock}
              onChange={(e) => fresh(setClock)(e.target.value)}
            />
          )}
        </LabeledField>
      </div>
      {stores.length > 1 && (
        <LabeledField label={say('Tại cửa hàng')}>
          {(c) => (
            <PickOne
              {...c}
              value={place}
              onChange={fresh(setPlace)}
              options={stores.map((s) => ({ value: s.id, label: s.name }))}
            />
          )}
        </LabeledField>
      )}
      <Button type="button" variant="secondary" disabled={busy} onClick={() => void run()}>
        <Calculator aria-hidden />
        Tính thử
      </Button>
      <div aria-live="polite" className="empty:hidden">
        {problem && <Problem>{problem}</Problem>}
        {!problem && answer && <FormulaLines result={answer.result} tier={answer.tier} />}
      </div>
    </FormSection>
  )
}
