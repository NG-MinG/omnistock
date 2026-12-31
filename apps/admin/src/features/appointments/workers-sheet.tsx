import { ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { putWorker, type StoreView, type WorkerView } from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { UnitInput } from '@/components/unit-input'
import { useSaving } from '@/lib/use-saving'
import { summaryOf, upcoming, WorkerDetails } from './worker-details'

type Props = { store: StoreView; workers: WorkerView[]; onClose: () => void }

const blank = (): WorkerView => ({
  id: crypto.randomUUID(),
  name: '',
  active: true,
  commissionPercent: 0,
  rates: [],
  weeklyOff: [],
  daysOff: [],
  version: null,
})

/** Phần gửi đi được của một người, để so xem có gì đổi không. */
const content = (w: WorkerView) =>
  JSON.stringify([
    w.name.trim(),
    w.active,
    w.commissionPercent ?? 0,
    w.rates ?? [],
    w.weeklyOff ?? [],
    upcoming(w.daysOff),
  ])

/** Danh sách người làm: sửa thẳng tên, tắt là không xếp khách nữa. */
export function WorkersSheet({ store, workers, onClose }: Props) {
  const [before] = useState(() => (workers.length > 0 ? workers : [blank()]))
  const [rows, setRows] = useState(before)
  const [opened, setOpened] = useState<string | null>(null)
  const change = (id: string, part: Partial<WorkerView>) =>
    setRows((now) => now.map((w) => (w.id === id ? { ...w, ...part } : w)))
  const { saving, problem, submit } = useSaving(async () => {
    if (rows.some((w) => w.version != null && !w.name.trim())) return 'Nhập tên người làm'
    const changed = rows.filter((w) => {
      const old = workers.find((o) => o.id === w.id)
      return old ? content(old) !== content(w) : w.name.trim() !== ''
    })
    // Người nghỉ ghi trước, để người mới dùng lại được tên đó. Gửi lại không sinh thêm gì.
    for (const w of changed.toSorted((a, b) => Number(a.active) - Number(b.active))) {
      await putWorker(store.id, w.id, {
        ...w,
        name: w.name.trim(),
        daysOff: upcoming(w.daysOff),
      })
    }
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title="Người làm"
      submitLabel="Lưu"
      dirty={JSON.stringify(rows) !== JSON.stringify(before)}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      <FormSection
        title="Tên và hoa hồng"
        action={<span className="text-muted-foreground">Đang làm</span>}
      >
        <ul className="flex flex-col gap-3">
          {rows.map((w, i) => (
            <li
              key={w.id}
              className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]"
            >
              <Input
                aria-label={`Tên người thứ ${i + 1}`}
                placeholder="Ví dụ: Hoa"
                autoComplete="off"
                maxLength={60}
                value={w.name}
                onChange={(e) => change(w.id, { name: e.target.value })}
              />
              <UnitInput
                aria-label={`Hoa hồng của ${w.name || `người thứ ${i + 1}`}`}
                unit="%"
                width="w-full"
                inputMode="numeric"
                placeholder="0"
                maxLength={3}
                value={w.commissionPercent ? `${w.commissionPercent}` : ''}
                onChange={(e) =>
                  change(w.id, {
                    commissionPercent: Math.min(100, Number(e.target.value.replace(/\D/g, ''))),
                  })
                }
              />
              <Switch
                aria-label={`${w.name || `Người thứ ${i + 1}`} đang làm`}
                checked={w.active}
                onCheckedChange={(active) => change(w.id, { active })}
              />
              {w.name.trim() && (
                <button
                  type="button"
                  aria-expanded={opened === w.id}
                  aria-label={`${summaryOf(w)} của ${w.name}`}
                  className="col-span-full -mt-2 flex min-h-8 items-center gap-1 justify-self-start rounded-md text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring pointer-coarse:min-h-11"
                  onClick={() => setOpened(opened === w.id ? null : w.id)}
                >
                  {summaryOf(w)}
                  <ChevronDown
                    aria-hidden
                    className={`size-4 transition-transform ${opened === w.id ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
              {opened === w.id && (
                <WorkerDetails
                  storeId={store.id}
                  worker={w}
                  onChange={(part) => change(w.id, part)}
                />
              )}
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => setRows((now) => [...now, blank()])}
        >
          <Plus aria-hidden />
          Thêm người
        </Button>
      </FormSection>
    </EditorSheet>
  )
}
