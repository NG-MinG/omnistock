import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Check } from 'lucide-react'
import { useState } from 'react'
import {
  type ConfigCopyOrder,
  type ConfigCopyPreview,
  type PartDifference,
  postConfigCopyPreview,
  putConfigCopy,
  type SettingView,
  type StoreView,
  useListSettings,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { ChangeList } from '@/components/change-list'
import { CheckGrid } from '@/components/check-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { useSaving } from '@/lib/use-saving'
import { say, servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import {
  CONFIG_NAMES,
  type ConfigKey,
  hasLongNumber,
  lineText,
  PRINTS,
  PROBLEMS,
} from './config-text'

type Choice =
  | 'LEVELS'
  | 'SERVICE_CHARGE'
  | 'DISCOUNT_LIMITS'
  | 'CASH_ROUNDING'
  | 'PRINTS'
  | 'WEB_SHOP'
  | 'TABLES'
const FOOD: Choice[] = ['SERVICE_CHARGE', 'TABLES']
const CHOICES: { value: Choice; label: string }[] = [
  { value: 'LEVELS', label: 'Mức nghiệp vụ' },
  { value: 'DISCOUNT_LIMITS', label: 'Mức tự giảm giá' },
  { value: 'SERVICE_CHARGE', label: 'Phí dịch vụ' },
  { value: 'CASH_ROUNDING', label: 'Làm tròn tiền mặt' },
  { value: 'PRINTS', label: 'Mẫu in' },
  { value: 'WEB_SHOP', label: 'Trang đặt hàng' },
  { value: 'TABLES', label: 'Bàn' },
]
const choiceOf = (part: ConfigKey): Choice =>
  part.startsWith('PRINT_') ? 'PRINTS' : (part as Choice)
const MOST = 10
const NO_SETTINGS: SettingView[] = []

type Props = {
  stores: StoreView[]
  /** Cửa hàng làm mẫu chọn sẵn. */
  from?: string
  /** Nơi nhận chọn sẵn, khi vừa tạo cửa hàng. */
  to?: string
  onClose: () => void
}
type Seen = { id: string; order: ConfigCopyOrder; preview: ConfigCopyPreview }

/** Chép thiết lập của một cửa hàng sang các cửa hàng khác (docs/specs/TEN-17). Chỉ chủ quán. */
export function CopySheet({ stores, from: asked, to, onClose }: Props) {
  const food = servesFood(useTenant().trade)
  const queries = useQueryClient()
  const settings = useListSettings().data ?? NO_SETTINGS
  const choices = CHOICES.filter((c) => food || !FOOD.includes(c.value))
  const [from, setFrom] = useState(asked || (stores.find((s) => s.id !== to)?.id ?? ''))
  const [targets, setTargets] = useState<string[]>(() => {
    if (to) return [to]
    const others = stores.filter((s) => s.id !== from)
    return others.length === 1 ? others.map((s) => s.id) : []
  })
  const [parts, setParts] = useState<string[]>(choices.map((c) => c.value))
  const [seen, setSeen] = useState<Seen>()
  const nameOf = (id: string) => stores.find((s) => s.id === id)?.name ?? ''

  async function look(wanted: string[]) {
    const order: ConfigCopyOrder = {
      fromStoreId: from,
      storeIds: targets,
      parts: wanted.flatMap((p) =>
        p === 'PRINTS' ? PRINTS.filter((k) => food || k !== 'PRINT_KITCHEN') : [p as ConfigKey],
      ),
    }
    const preview = await postConfigCopyPreview(order)
    setSeen({ id: crypto.randomUUID(), order, preview })
  }
  const blocked = seen?.preview.stores.some((s) => s.parts.some((p) => p.problem))
  const changing = seen?.preview.stores.filter((s) => s.parts.some((p) => p.changes.length)) ?? []

  const { saving, problem, submit } = useSaving(async () => {
    if (!seen) {
      if (targets.length === 0) return say('Chọn ít nhất một cửa hàng nhận')
      if (targets.length > MOST) return say(`Mỗi lần tối đa ${MOST} cửa hàng nhận`)
      if (parts.length === 0) return 'Chọn ít nhất một phần để chép'
      await look(parts)
      return undefined
    }
    if (changing.length === 0) {
      onClose()
      return undefined
    }
    if (blocked) return 'Bỏ phần chưa chép được rồi bấm lại'
    try {
      await putConfigCopy(seen.id, { order: seen.order, stamp: seen.preview.stamp })
    } catch (error) {
      // Có người vừa đổi: cho xem lại ngay, không bắt chọn từ đầu.
      if (error instanceof ApiError && error.code === 'CONFIG_CHANGED') await look(parts)
      throw error
    }
    toast.add({
      type: 'success',
      title: say(`Đã chép sang ${changing.length} cửa hàng`),
      description: 'Chép nhầm thì vào Lịch sử thiết lập để trả về.',
    })
    await queries.invalidateQueries()
    onClose()
    return undefined
  })
  const drop = useSaving(async () => {
    const left = parts.filter((p) => !blockedChoices(seen).includes(p as Choice))
    if (left.length === 0) {
      setSeen(undefined)
      return undefined
    }
    setParts(left)
    await look(left)
    return undefined
  })

  return (
    <EditorSheet
      title={say('Chép sang cửa hàng khác')}
      submitLabel={
        !seen
          ? 'Xem trước'
          : changing.length === 0
            ? 'Đóng'
            : say(`Chép sang ${changing.length} cửa hàng`)
      }
      dirty={!!seen && changing.length > 0}
      saving={saving || drop.saving}
      onSubmit={submit}
      onClose={onClose}
      notice={(problem ?? drop.problem) && <Problem>{problem ?? drop.problem}</Problem>}
    >
      {!seen ? (
        <>
          <FormSection>
            <LabeledField label="Lấy từ">
              {(c) => (
                <PickOne
                  {...c}
                  value={from}
                  options={stores.map((s) => ({ value: s.id, label: s.name }))}
                  onChange={(next) => {
                    setFrom(next)
                    setTargets((now) => now.filter((t) => t !== next))
                  }}
                />
              )}
            </LabeledField>
            <CheckGrid
              legend="Chép sang"
              options={stores
                .filter((s) => s.id !== from)
                .map((s) => ({ value: s.id, label: s.name }))}
              values={targets}
              onChange={setTargets}
            />
          </FormSection>
          <FormSection>
            <CheckGrid
              legend="Phần cần chép"
              options={choices}
              values={parts}
              onChange={setParts}
            />
            <p className="text-muted-foreground text-sm">
              {say(
                food
                  ? 'Không chép giá riêng, nhân viên, ngăn tiền, kho và mã QR của bàn.'
                  : 'Không chép giá riêng, nhân viên, ngăn tiền và kho.',
              )}
            </p>
          </FormSection>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Button type="button" variant="ghost" onClick={() => setSeen(undefined)}>
              <ArrowLeft aria-hidden />
              Chọn lại
            </Button>
            <p className="min-w-0 flex-1 text-muted-foreground text-sm">
              {changing.length > 0
                ? 'Nên chép lúc vắng khách: màn hình của nhân viên sẽ đổi theo.'
                : 'Hai nơi đã giống nhau, không có gì để chép.'}
            </p>
          </div>
          {seen.preview.stores.map((s) => (
            <FormSection key={s.storeId} title={nameOf(s.storeId)}>
              <StoreParts
                parts={s.parts}
                settings={settings}
                storeId={s.storeId}
                onDrop={drop.submit}
                busy={saving || drop.saving}
              />
            </FormSection>
          ))}
        </>
      )}
    </EditorSheet>
  )
}

const blockedChoices = (seen: Seen | undefined) =>
  seen?.preview.stores.flatMap((s) =>
    s.parts.filter((p) => p.problem).map((p) => choiceOf(p.part)),
  ) ?? []

function StoreParts(props: {
  parts: PartDifference[]
  settings: SettingView[]
  storeId: string
  onDrop: (e: { preventDefault: () => void }) => void
  busy: boolean
}) {
  const tenant = useTenant()
  const same = props.parts.filter((p) => p.changes.length === 0 && !p.problem)
  // Chín mẫu in đều giống thì nói một lần.
  const sameNames = [
    ...new Set(
      same.map((p) => (p.part.startsWith('PRINT_') ? 'Mẫu in' : say(CONFIG_NAMES[p.part]))),
    ),
  ].filter(
    (name) =>
      name !== 'Mẫu in' ||
      props.parts.every((p) => !p.part.startsWith('PRINT_') || same.includes(p)),
  )
  return (
    <>
      {props.parts
        .filter((p) => !same.includes(p))
        .map((p) => (
          <section key={p.part} aria-label={CONFIG_NAMES[p.part]} className="grid gap-2">
            <h4 className="font-medium text-sm">{CONFIG_NAMES[p.part]}</h4>
            {p.problem ? (
              <Problem tone="attention">
                <p>{PROBLEMS[p.problem]}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  <button
                    type="button"
                    disabled={props.busy}
                    onClick={props.onDrop}
                    className="min-h-6 font-medium underline underline-offset-4 pointer-coarse:min-h-11"
                  >
                    Bỏ phần này
                  </button>
                  {p.problem === 'STORE_PLACE_MISSING' && (
                    <Link
                      to="/shops/$tenantId/web-orders"
                      params={{ tenantId: tenant.id }}
                      search={{ store: props.storeId, setup: true }}
                      className="inline-flex min-h-6 items-center font-medium underline underline-offset-4 pointer-coarse:min-h-11"
                    >
                      Đặt vị trí
                    </Link>
                  )}
                </p>
              </Problem>
            ) : (
              <ChangeList
                label={CONFIG_NAMES[p.part]}
                rows={p.changes.map((line, i) => ({
                  key: `${line.field}${i}`,
                  ...lineText(p.part, line, props.settings, true),
                }))}
              />
            )}
            {hasLongNumber(p.part, p.changes) && (
              <Problem tone="attention">
                Chữ trên phiếu có dãy số dài. Xem lại nếu đó là số tài khoản nhận tiền.
              </Problem>
            )}
          </section>
        ))}
      {sameNames.length > 0 && (
        <p className="flex items-start gap-2 text-muted-foreground text-sm">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>Đã giống: {sameNames.join(', ')}</span>
        </p>
      )}
    </>
  )
}
