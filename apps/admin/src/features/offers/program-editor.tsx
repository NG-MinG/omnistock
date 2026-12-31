import { useState } from 'react'
import { type Menu, type ProgramView, putLoyaltyProgram, type StoreView } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { EditorSheet } from '@/components/editor-sheet'
import { Problem } from '@/components/problem'
import { toast } from '@/components/ui/toast'
import { businessDay } from '@/lib/format'
import { say } from '@/lib/wording'
import { check, type Draft, draftOf, highestText, newBoost, requestOf } from './formula'
import { BoostFields } from './formula-boosts'
import { LimitFields } from './formula-limits'
import { RateFields } from './formula-rates'
import { TierFields } from './formula-tiers'
import { FormulaTrial } from './formula-trial'

export const PROGRAM_PARTS = ['tiers', 'rates', 'boosts', 'limits'] as const
export type ProgramPart = (typeof PROGRAM_PARTS)[number]
export type Part = ProgramPart
const TITLES: Record<Part, string> = {
  tiers: 'Hạng khách',
  rates: 'Mức riêng theo món',
  boosts: 'Đợt nhân điểm',
  limits: 'Giới hạn',
}

type Props = {
  part: Part
  original: ProgramView
  menu: Menu
  stores: StoreView[]
  store: StoreView
  onClose: () => void
}

/** Sửa một phần của công thức, thử ngay bên cạnh, rồi lưu cả bộ. */
export function ProgramEditor({ part, original, menu, stores, store, onClose }: Props) {
  const [today] = useState(() => businessDay())
  const [draft, setDraft] = useState<Draft>(() => {
    const d = draftOf(original)
    // Bấm "Bật tích điểm" thì công tắc bật sẵn; vào thêm đợt đầu tiên thì có sẵn một đợt.
    if (part === 'tiers') return { ...d, enabled: true }
    return part === 'boosts' && d.boosts.length === 0 ? { ...d, boosts: [newBoost(today)] } : d
  })
  const [dirty, setDirty] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [asking, setAsking] = useState(false)
  const change = (next: Partial<Draft>) => {
    setDirty(true)
    setProblem(undefined)
    setDraft((now) => ({ ...now, ...next }))
  }
  return (
    <EditorSheet
      title={say(TITLES[part])}
      submitLabel="Lưu luật"
      dirty={dirty}
      saving={false}
      onSubmit={(e) => {
        e.preventDefault()
        const wrong = check(draft)
        setProblem(wrong)
        setAsking(!wrong)
      }}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      aside={
        <FormulaTrial
          menu={menu}
          stores={stores}
          store={store}
          tiers={draft.tiers.map((t) => t.name)}
          program={() => check(draft) ?? requestOf(draft, original.version)}
        />
      }
    >
      {part === 'tiers' && (
        <TierFields draft={draft} windowDays={original.windowDays} onChange={change} />
      )}
      {part === 'rates' && (
        <RateFields menu={menu} rows={draft.rates} onChange={(rates) => change({ rates })} />
      )}
      {part === 'boosts' && (
        <BoostFields
          today={today}
          stores={stores}
          rows={draft.boosts}
          onChange={(boosts) => change({ boosts })}
        />
      )}
      {part === 'limits' && <LimitFields draft={draft} onChange={change} />}
      {asking && (
        <ActionDialog
          title={say('Áp dụng ngay cho mọi cửa hàng?')}
          description={say(highestText(draft, today))}
          submitLabel="Áp dụng"
          onClose={() => setAsking(false)}
          onDone={onClose}
          onSubmit={async () => {
            await putLoyaltyProgram(requestOf(draft, original.version))
            toast.add({
              type: 'success',
              title: draft.enabled ? 'Đã lưu công thức tích điểm' : 'Đã tắt tích điểm',
            })
            return undefined
          }}
        />
      )}
    </EditorSheet>
  )
}
