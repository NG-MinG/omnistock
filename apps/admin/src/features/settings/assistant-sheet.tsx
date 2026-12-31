import { useQueryClient } from '@tanstack/react-query'
import {
  Armchair,
  ArrowLeft,
  Ban,
  Globe,
  Layers,
  type LucideIcon,
  Share2,
  ShoppingBag,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  getListSettingsQueryKey,
  listSettings,
  putDayClose,
  putSettings,
  putTrade,
  type SettingView,
  type StoreView,
  useListMembers,
  useListSettings,
  useListStores,
} from '@/api/generated/api'
import { ChangeList, type ChangeRow } from '@/components/change-list'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { type Line, lineName, TradeChoice, tradeOf } from '@/features/people/trade-choice'
import { errorText } from '@/lib/form'
import { formatHour } from '@/lib/format'
import type { PresetKey } from '@/lib/presets'
import { useSaving } from '@/lib/use-saving'
import { say } from '@/lib/wording'
import { useReloadTenant, useTenant } from '@/session/tenant'
import {
  type Answers,
  changesFor,
  type LevelStep,
  levelsFor,
  type Now,
  type Question,
  questionsFor,
  stepsFor,
} from './assistant'
import { levelLabel } from './parts'
import { sayValue } from './setting-row'

type Option<T extends string> = { value: T; label: string; icon?: LucideIcon }
const CREWS: Option<PresetKey>[] = [
  { value: 'lean', label: '1–3 người' },
  { value: 'standard', label: '4–9 người' },
  { value: 'strict', label: 'Có quản lý trực' },
]
const SEATING: Option<NonNullable<Answers['seating']>>[] = [
  { value: 'dine-in', label: 'Ngồi lại', icon: Armchair },
  { value: 'takeaway', label: 'Mang đi', icon: ShoppingBag },
  { value: 'both', label: 'Cả hai', icon: Layers },
]
const YES_NO: Option<'yes' | 'no'>[] = [
  { value: 'yes', label: 'Có' },
  { value: 'no', label: 'Không' },
]
const ONLINE: Option<NonNullable<Answers['online']>>[] = [
  { value: 'web', label: 'Trang web riêng', icon: Globe },
  { value: 'channels', label: 'Sàn, app giao hàng', icon: Share2 },
  { value: 'both', label: 'Cả hai', icon: Layers },
  { value: 'none', label: 'Không', icon: Ban },
]
const HOURS = [0, 2, 4, 6]

type Plan = { line: Line | null; close: number | null; levels: LevelStep[] }

/** Hỏi vài câu rồi điền sẵn thiết lập của cả quán (docs/specs/TEN-16). Chỉ chủ quán. */
export function AssistantSheet({ onClose }: { onClose: () => void }) {
  const settings = useListSettings()
  const stores = useListStores()
  if (settings.data && stores.data)
    return <Assistant all={settings.data} stores={stores.data} onClose={onClose} />
  const failed = [settings, stores].find((q) => q.isError)
  return (
    <EditorSheet
      title={say('Trợ lý dựng quán')}
      submitLabel="Xem thay đổi"
      dirty={false}
      saving
      onSubmit={(e) => e.preventDefault()}
      onClose={onClose}
    >
      {failed ? (
        <LoadError error={failed.error} retry={() => void failed.refetch()} />
      ) : (
        <LoadingPage shape="rows" />
      )}
    </EditorSheet>
  )
}

function Assistant(props: { all: SettingView[]; stores: StoreView[]; onClose: () => void }) {
  const { all, stores } = props
  const tenant = useTenant()
  const reload = useReloadTenant()
  const queries = useQueryClient()
  // Tải lại quán thì cả màn dựng lại và phiếu này mất theo, nên đợi tới lúc đóng.
  const applied = useRef(false)
  const onClose = () => {
    props.onClose()
    if (applied.current) void reload()
  }
  const members = useListMembers().data
  const [answers, setAnswers] = useState<Answers>({})
  const [plan, setPlan] = useState<Plan>()
  const [without, setWithout] = useState<string[]>([])
  const now: Now = {
    trade: tenant.trade,
    line: tenant.line ?? null,
    dayClosesAt: tenant.dayClosesAt,
  }
  // Đang áp dở thì ngành có thể vừa đổi; câu hỏi giữ theo lúc xem danh sách.
  const asked = questionsFor(now, all, answers)
  const set = <Q extends Question>(question: Q, value: NonNullable<Answers[Q]>) =>
    setAnswers((a) => ({ ...a, [question]: value }))
  const alone =
    answers.crew === 'strict' && !!members && !members.some((m) => m.active && m.role === 'MANAGER')

  const rows = plan ? rowsOf(plan, tenant) : []
  const count = rows.filter((r) => !without.includes(r.key)).length

  const { saving, problem, submit } = useSaving(async () => {
    if (!plan) {
      if (Object.keys(answers).length === 0) return 'Trả lời ít nhất một câu'
      // Có thể người khác vừa sửa: đọc lại ngay trước khi nói sẽ đổi gì.
      const fresh = await queries.fetchQuery({
        queryKey: getListSettingsQueryKey(),
        queryFn: () => listSettings(),
        staleTime: 0,
      })
      const close = asked.includes('close') && answers.close ? Number(answers.close) : null
      setWithout([])
      setPlan({
        line: (asked.includes('line') && answers.line) || null,
        close: close === tenant.dayClosesAt ? null : close,
        levels: stepsFor(fresh, levelsFor(fresh, asked, answers), stores),
      })
      return undefined
    }
    if (count === 0) {
      onClose()
      return undefined
    }
    return apply(plan)
  })

  /** Ba lệnh riêng. Lệnh nào xong thì bỏ khỏi danh sách, nên bấm lại chỉ gửi phần còn thiếu. */
  async function apply(wanted: Plan): Promise<string | undefined> {
    const on = (key: string) => !without.includes(key)
    const levels = wanted.levels.filter((l) => on(l.setting.name))
    const { line, close } = wanted
    const steps: { name: string; run: () => Promise<unknown>; left: (now: Plan) => Plan }[] = [
      ...(line && on('line')
        ? [
            {
              name: 'ngành hàng',
              run: () => putTrade({ trade: tradeOf(line), line }),
              left: (p: Plan) => ({ ...p, line: null }),
            },
          ]
        : []),
      ...(close !== null && on('close')
        ? [
            {
              name: 'giờ chốt ngày',
              run: () => putDayClose({ hour: close }),
              left: (p: Plan) => ({ ...p, close: null }),
            },
          ]
        : []),
      ...(levels.length > 0
        ? [
            {
              name: `${levels.length} mức`,
              run: async () => {
                // Đổi ngành là đổi mặc định, nên so lại với mức mới nhất.
                const changes = changesFor(await listSettings(), levels)
                if (changes.length > 0) await putSettings({ storeId: null, changes })
              },
              left: (p: Plan) => ({ ...p, levels: [] }),
            },
          ]
        : []),
    ]
    const done: string[] = []
    let left = wanted
    for (const [i, step] of steps.entries()) {
      try {
        await step.run()
      } catch (error) {
        setPlan(left)
        const rest = steps.slice(i).map((s) => s.name)
        return [
          errorText(error),
          done.length > 0 && `Đã áp: ${done.join(', ')}.`,
          `Chưa áp: ${rest.join(', ')}. Bấm lại để làm tiếp.`,
        ]
          .filter(Boolean)
          .join(' ')
      }
      done.push(step.name)
      applied.current = true
      left = step.left(left)
    }
    toast.add({ type: 'success', title: `Đã áp dụng ${count} mức` })
    onClose()
    return undefined
  }

  const hours = [...new Set([...HOURS, tenant.dayClosesAt])].sort((a, b) => a - b)
  return (
    <EditorSheet
      title={say('Trợ lý dựng quán')}
      submitLabel={!plan ? 'Xem thay đổi' : count === 0 ? 'Đóng' : `Áp dụng ${count} mức`}
      dirty={Object.keys(answers).length > 0 && !(plan && rows.length === 0)}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      {!plan ? (
        <>
          <p className="px-1 text-muted-foreground text-sm">
            Câu nào chưa chắc thì bỏ qua. Xem lại rồi mới áp dụng.
          </p>
          <FormSection>
            {asked.includes('line') && (
              <TradeChoice value={answers.line ?? ''} onChange={(v) => set('line', v)} />
            )}
            {asked.includes('crew') && (
              <ChoiceGrid
                legend="Mấy người làm một ca?"
                columns={3}
                options={CREWS}
                value={answers.crew ?? ''}
                onChange={(v) => set('crew', v)}
              />
            )}
            {alone && <NoManager />}
            {asked.includes('seating') && (
              <ChoiceGrid
                legend="Khách ngồi lại hay mang đi?"
                columns={3}
                options={SEATING}
                value={answers.seating ?? ''}
                onChange={(v) => set('seating', v)}
              />
            )}
            {asked.includes('bookings') && (
              <ChoiceGrid
                legend="Có nhận đặt bàn trước không?"
                options={YES_NO}
                value={answers.bookings ?? ''}
                onChange={(v) => set('bookings', v)}
              />
            )}
            <ChoiceGrid
              legend="Có nhận đơn từ web, từ sàn không?"
              options={ONLINE}
              value={answers.online ?? ''}
              onChange={(v) => set('online', v)}
            />
            <ChoiceGrid
              legend="Mấy giờ sáng thì hết một ngày bán?"
              columns={4}
              options={hours.map((h) => ({ value: String(h), label: formatHour(h) }))}
              value={answers.close ?? ''}
              onChange={(v) => set('close', v)}
            />
          </FormSection>
        </>
      ) : (
        <>
          <div>
            <Button type="button" variant="ghost" onClick={() => setPlan(undefined)}>
              <ArrowLeft aria-hidden />
              Sửa câu trả lời
            </Button>
          </div>
          <FormSection title={say('Áp cho cả quán')}>
            {rows.length === 0 ? (
              <p className="text-muted-foreground">
                {say('Không có gì đổi. Quán đang đúng như câu trả lời.')}
              </p>
            ) : (
              <ChangeList label="Sẽ đổi" rows={rows} kept={{ without, onChange: setWithout }} />
            )}
          </FormSection>
          {alone && <NoManager />}
        </>
      )}
    </EditorSheet>
  )
}

const NoManager = () => (
  <Problem tone="attention">
    {say('Quán chưa có quản lý nào: việc chờ duyệt sẽ dồn về chủ quán.')}
  </Problem>
)

function rowsOf(plan: Plan, tenant: Parameters<typeof lineName>[0] & { dayClosesAt: number }) {
  const rows: ChangeRow[] = []
  if (plan.line)
    rows.push({
      key: 'line',
      label: 'Ngành hàng',
      from: lineName(tenant),
      to: lineName({ line: plan.line, trade: tradeOf(plan.line) }),
      note: 'Đổi câu chữ và các mục hiện sẵn. Dữ liệu giữ nguyên.',
    })
  if (plan.close !== null)
    rows.push({
      key: 'close',
      label: 'Giờ chốt ngày',
      from: formatHour(tenant.dayClosesAt),
      to: formatHour(plan.close),
      note: 'Bán trước giờ này vẫn tính cho hôm trước. Nên đổi lúc đã đóng cửa.',
    })
  for (const { setting, from, to, apart } of plan.levels)
    rows.push({
      key: setting.name,
      label: levelLabel(setting.name),
      from: sayValue(setting, from),
      to: sayValue(setting, to),
      ...(apart.length > 0 && { note: `Giữ mức riêng: ${apart.join(', ')}` }),
    })
  return rows
}
