import { useQueryClient } from '@tanstack/react-query'
import { IdCard, Plus } from 'lucide-react'
import { useState } from 'react'
import {
  ShopRoleRequestRolesItem as Job,
  putShopRole,
  type ShopRoleView,
  useListShopRoles,
} from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { CheckGrid } from '@/components/check-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { EmptyState } from '@/components/empty-state'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { errorText } from '@/lib/form'
import { servesFood } from '@/lib/wording'
import { HOLDERS, type Right, withDependents } from '@/session/rights'
import { ROLE_NAMES, useTenant } from '@/session/tenant'
import { DutySwitches, dutiesOf } from './duty-switches'

const JOBS = [Job.CASHIER, Job.WAITER, Job.KITCHEN, Job.WAREHOUSE, Job.DRIVER, Job.MANAGER]

export const jobNames = (roles: readonly Job[]) => roles.map((r) => ROLE_NAMES[r]).join(', ')

/** Một dòng nói vai trò này là ai, bớt bao nhiêu; bớt gì thì xem ở phiếu. */
export const describeRole = (r: Pick<ShopRoleView, 'roles' | 'denied'>) =>
  `${jobNames(r.roles)}${r.denied.length > 0 ? `. Tắt ${r.denied.length} việc` : ''}`

/** Vai trò riêng của quán (docs/specs/TEN-11). Chỉ chủ quán mở. */
export function ShopRoles({ onClose }: { onClose: () => void }) {
  const roles = useListShopRoles()
  const [editing, setEditing] = useState<ShopRoleView | 'new' | null>(null)
  const sorted = [...(roles.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active))
  if (editing) {
    return (
      <RoleEditor
        original={editing === 'new' ? null : editing}
        onClose={() => {
          setEditing(null)
          void roles.refetch()
        }}
      />
    )
  }
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:sm:max-w-lg">
        <SheetHeader className="flex-row items-center gap-3 border-b px-5 pr-14">
          <SheetTitle className="display flex-1 text-lg">Vai trò riêng</SheetTitle>
          {sorted.length > 0 && (
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus aria-hidden />
              Thêm
            </Button>
          )}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5">
          {roles.isPending ? (
            <LoadingPage shape="rows" />
          ) : roles.isError && !roles.data ? (
            <LoadError error={roles.error} retry={() => void roles.refetch()} />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={IdCard}
              title="Một người làm nhiều việc?"
              detail="Gộp vài vai trò thành một, hoặc bớt quyền không muốn giao."
              action={<Button onClick={() => setEditing('new')}>Thêm vai trò</Button>}
            />
          ) : (
            <ul className="rows">
              {sorted.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 py-3 text-left"
                    onClick={() => setEditing(r)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" title={r.name}>
                        {r.name}
                      </span>
                      <span className="line-clamp-2 text-muted-foreground text-xs">
                        {describeRole(r)}
                      </span>
                    </span>
                    <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
                      {r.active ? `${r.people} người` : 'Đã ngừng'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function RoleEditor({ original, onClose }: { original: ShopRoleView | null; onClose: () => void }) {
  const { trade } = useTenant()
  const queries = useQueryClient()
  const [id] = useState(() => original?.id ?? crypto.randomUUID())
  const start = {
    name: original?.name ?? '',
    jobs: (original?.roles ?? []) as Job[],
    denied: (original?.denied ?? []) as Right[],
    active: original?.active ?? true,
  }
  const [draft, setDraft] = useState(start)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const { name, jobs, denied, active } = draft
  const noName = tried && !name.trim() ? 'Nhập tên vai trò' : undefined
  const noJob = tried && jobs.length === 0 ? 'Chọn ít nhất một việc' : undefined
  const off = withDependents(denied)
  const offers = (r: Right) => HOLDERS[r].some((j) => jobs.includes(j))
  const noDuty =
    jobs.length > 0 && dutiesOf(trade, jobs).every((d) => off.includes(d.right))
      ? 'Bật ít nhất một việc'
      : undefined
  const offered = JOBS.filter(
    (j) => servesFood(trade) || (j !== 'WAITER' && j !== 'KITCHEN') || start.jobs.includes(j),
  )

  /** Quản lý đứng một mình: chọn nó thì bỏ việc khác, và ngược lại. */
  const pick = (next: string[]) => {
    const wanted = next as Job[]
    const alone = wanted.includes('MANAGER') && !jobs.includes('MANAGER')
    setDraft({
      ...draft,
      jobs: alone
        ? ['MANAGER']
        : wanted.length > 1
          ? wanted.filter((j) => j !== 'MANAGER')
          : wanted,
    })
  }

  async function save() {
    setTried(true)
    if (!name.trim() || jobs.length === 0 || noDuty) return
    setSaving(true)
    setProblem(null)
    try {
      await putShopRole(id, {
        name,
        roles: jobs,
        denied: off.filter(offers),
        active,
        version: original?.version ?? null,
      })
      await queries.invalidateQueries()
      onClose()
    } catch (error) {
      setProblem(errorText(error))
      setSaving(false)
    }
  }

  return (
    <EditorSheet
      title={original ? 'Sửa vai trò' : 'Thêm vai trò'}
      submitLabel="Lưu"
      dirty={JSON.stringify(draft) !== JSON.stringify(start)}
      saving={saving}
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      <FormSection>
        <LabeledField label="Tên vai trò" required error={noName}>
          {(control) => (
            <Input
              {...control}
              placeholder="Thu ngân kiêm kho"
              maxLength={50}
              autoComplete="off"
              value={name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          )}
        </LabeledField>
        <CheckGrid
          legend="Làm được việc của"
          options={offered.map((j) => ({ value: j, label: ROLE_NAMES[j] }))}
          values={jobs}
          onChange={pick}
          error={noJob}
        />
        {jobs.includes('CASHIER') && jobs.includes('WAREHOUSE') && (
          <Problem tone="attention">Vừa thu tiền vừa giữ kho: nên để người khác kiểm kê.</Problem>
        )}
      </FormSection>
      {jobs.length > 0 && (
        <DutySwitches
          trade={trade}
          jobs={jobs}
          denied={denied}
          onChange={(next) => setDraft({ ...draft, denied: next })}
          error={noDuty}
        />
      )}
      {original && (
        <FormSection>
          {original.people > 0 ? (
            <p>
              <strong>{original.people} người</strong> đang giữ vai trò này sẽ đổi quyền ngay.
            </p>
          ) : (
            <ActiveField
              label="Đang dùng"
              hint="Tắt thì không giao cho ai được nữa."
              checked={active}
              onChange={(on) => setDraft({ ...draft, active: on })}
            />
          )}
        </FormSection>
      )}
    </EditorSheet>
  )
}
