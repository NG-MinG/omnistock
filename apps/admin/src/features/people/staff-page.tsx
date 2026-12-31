import { useQueryClient } from '@tanstack/react-query'
import {
  Bike,
  Calculator,
  ChefHat,
  ConciergeBell,
  Crown,
  IdCard,
  type LucideIcon,
  Package,
  Phone,
  UserCog,
  UserMinus,
  UserPlus,
  UserX,
} from 'lucide-react'
import { useState } from 'react'
import {
  disableMember,
  type Member,
  type MemberRole,
  type StoreView,
  useListInvitations,
  useListMembers,
  useListShopRoles,
  useListStores,
} from '@/api/generated/api'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable } from '@/components/data-table'
import { telLink } from '@/components/facts'
import { type Filter, ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PersonIcon } from '@/components/person'
import { Problem } from '@/components/problem'
import { StatusPill } from '@/components/status-pill'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import { errorText } from '@/lib/form'
import { searchKey } from '@/lib/format'
import { say } from '@/lib/wording'
import { roleName, useTenant } from '@/session/tenant'
import { AccessEditor } from './access-editor'
import { PendingInvitations } from './pending-invitations'
import { RightsMatrix } from './rights-matrix'
import { ShopRoles } from './shop-roles'

type RoleFilter = MemberRole | 'ALL' | 'OFF'

export type StaffView = 'people' | 'rights'

export function StaffPage(props: { view: StaffView; onView: (view: StaffView) => void }) {
  const members = useListMembers()
  const invitations = useListInvitations()
  // Đại lý không có cửa hàng và không chia vai trò.
  const tenant = useTenant()
  const isShop = tenant.kind === 'SHOP'
  const stores = useListStores({ query: { enabled: isShop } })
  const own = useListShopRoles({ query: { enabled: isShop } })
  const [defining, setDefining] = useState(false)
  const [editing, setEditing] = useState<Member | 'new' | null>(null)
  const [leaving, setLeaving] = useState<Member | null>(null)
  const [find, setFind] = useState('')
  const [filter, setFilter] = useState<RoleFilter>('ALL')

  // Lời mời tải hỏng thì vẫn cho làm việc với nhân viên; lần tải sau sẽ hiện.
  if (members.isPending || (isShop && stores.isPending)) return <LoadingPage />
  if (!members.data || (isShop && !stores.data)) {
    const retry = () => {
      void members.refetch()
      void stores.refetch()
    }
    return <LoadError error={members.error ?? stores.error} retry={retry} />
  }

  const places = stores.data ?? []
  const working = members.data.filter((m) => m.active)
  const filters: Filter<RoleFilter>[] = [
    { key: 'ALL', label: 'Tất cả', count: members.data.length },
    ...(isShop ? (Object.keys(ROLE_ICONS) as MemberRole[]) : []).map((role) => ({
      key: role,
      label: roleName({ kind: tenant.kind, role }),
      icon: ROLE_ICONS[role],
      count: working.filter((m) => m.role === role).length,
    })),
    {
      key: 'OFF',
      label: 'Đã ngừng',
      icon: UserX,
      count: members.data.length - working.length,
    },
  ]
  const useful = filters.filter((f) => f.key === 'ALL' || f.key === filter || f.count > 0)
  const shown = [...members.data]
    .sort(byName)
    .filter(
      (m) =>
        searchKey(`${m.name ?? ''} ${m.email} ${m.profile.phone ?? ''}`).includes(
          searchKey(find),
        ) &&
        (filter === 'ALL' || (filter === 'OFF' ? !m.active : m.active && m.role === filter)),
    )
    .map((m): Row => ({ ...m, id: m.userId }))
  const who = (m: Row) => (
    <span className="flex min-w-0 items-center gap-3">
      <PersonIcon
        name={nameOf(m)}
        size="lg"
        quiet={!m.active}
        photo={m.photoId ? { userId: m.userId, photoId: m.photoId } : undefined}
      />
      <span className="min-w-0">
        <span className="block max-w-72 truncate font-medium" title={nameOf(m)}>
          {nameOf(m)}
        </span>
        {m.name && (
          <span className="block max-w-72 truncate text-muted-foreground text-xs" title={m.email}>
            {m.email}
          </span>
        )}
      </span>
    </span>
  )
  const roleOf = (m: Pick<Member, 'role' | 'shopRoleId'>) =>
    roleName({
      kind: tenant.kind,
      role: m.role,
      roleName: own.data?.find((r) => r.id === m.shopRoleId)?.name ?? null,
    })
  const role = (m: Row) => (
    <StatusPill tone={m.active ? 'busy' : 'plain'} icon={ROLE_ICONS[m.role]}>
      <span className="max-w-32 truncate sm:max-w-48" title={roleOf(m)}>
        {roleOf(m)}
      </span>
    </StatusPill>
  )
  const actions = (m: Row) =>
    m.active ? (
      <MoreMenu
        label={`Việc với ${nameOf(m)}`}
        items={[
          { label: 'Sửa tên, quyền', icon: UserCog, onClick: () => setEditing(m) },
          ...(m.profile.phone
            ? [{ label: `Gọi ${m.profile.phone}`, icon: Phone, onClick: () => call(m) }]
            : []),
          { label: 'Ngừng quyền', icon: UserMinus, onClick: () => setLeaving(m) },
        ]}
      />
    ) : (
      <StatusPill tone="gone" icon={UserX}>
        Đã ngừng
      </StatusPill>
    )
  const showsRights = isShop && props.view === 'rights'
  const pending = invitations.data ?? []
  const list = (
    <>
      {pending.length > 0 && !find && filter === 'ALL' && (
        <PendingInvitations invitations={pending} stores={places} roleOf={roleOf} />
      )}
      {members.data.length === 0 ? (
        <p className="py-6 text-muted-foreground">
          Chưa có nhân viên nào. Bấm “Mời nhân viên” để bắt đầu.
        </p>
      ) : (
        <ListToolbar
          total={members.data.length}
          search={{ label: 'Tìm nhân viên', value: find, onChange: setFind }}
          filters={useful}
          filter={filter}
          onFilter={setFilter}
        />
      )}
      {members.data.length > 0 && shown.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setFilter('ALL')
          }}
        />
      )}
      {shown.length > 0 && (
        <DataTable
          filter={`${filter}|${find}`}
          label="Nhân viên"
          groups={[{ key: 'all', title: 'Nhân viên', rows: shown }]}
          columns={[
            { key: 'name', label: 'Nhân viên', fixed: true, sort: nameOf, cell: who },
            ...(isShop
              ? [
                  {
                    key: 'role',
                    label: 'Vai trò',
                    sort: roleOf,
                    cell: role,
                  },
                  {
                    key: 'stores',
                    label: say('Cửa hàng'),
                    cell: (m: Row) => storeNames(m, places),
                  },
                ]
              : []),
            { key: 'action', label: 'Việc', action: true, cell: actions },
          ]}
          phone={(m) => (
            <div className="flex items-center gap-3">
              <div className="grid min-w-0 flex-1 gap-1.5">
                {who(m)}
                {isShop && (
                  <span className="flex min-w-0 items-center gap-2 pl-13 text-muted-foreground">
                    {role(m)}
                    <span className="truncate text-xs">{storeNames(m, places)}</span>
                  </span>
                )}
              </div>
              {actions(m)}
            </div>
          )}
        />
      )}
    </>
  )
  return (
    <>
      <PageHeader
        title="Nhân viên"
        hint="Mỗi người một tài khoản riêng, để biết ai đã làm gì."
        action={
          // Chỗ tập huấn chép người từ quán thật, không mời riêng (TEN-5).
          !tenant.trainingEndsAt &&
          (showsRights ? (
            tenant.role === 'OWNER' && (
              <Button onClick={() => setDefining(true)}>
                <IdCard aria-hidden />
                Vai trò riêng
              </Button>
            )
          ) : (
            <>
              <Button onClick={() => setEditing('new')}>
                <UserPlus aria-hidden />
                Mời nhân viên
              </Button>
              {isShop && tenant.role === 'OWNER' && (
                <MoreMenu
                  items={[
                    { label: 'Vai trò riêng', icon: IdCard, onClick: () => setDefining(true) },
                  ]}
                />
              )}
            </>
          ))
        }
      />
      {isShop && (
        <TabsBar
          label="Phần của trang nhân viên"
          tabs={[
            { key: 'people', label: 'Danh sách' },
            { key: 'rights', label: 'Phân quyền' },
          ]}
          current={props.view}
          onChange={props.onView}
        />
      )}
      {showsRights ? <RightsMatrix own={own.data ?? []} /> : list}
      {defining && <ShopRoles onClose={() => setDefining(false)} />}
      {editing && (
        <AccessEditor
          member={editing === 'new' ? null : editing}
          stores={places}
          onClose={() => setEditing(null)}
        />
      )}
      {leaving && <DisableDialog member={leaving} onClose={() => setLeaving(null)} />}
    </>
  )
}

const call = (m: Member) => location.assign(telLink(m.profile.phone ?? ''))

type Row = Member & { id: string }

const nameOf = (m: Member) => m.name ?? m.email
const byName = (a: Member, b: Member) => nameOf(a).localeCompare(nameOf(b), 'vi')

const ROLE_ICONS: Record<MemberRole, LucideIcon> = {
  OWNER: Crown,
  MANAGER: UserCog,
  CASHIER: Calculator,
  WAITER: ConciergeBell,
  KITCHEN: ChefHat,
  WAREHOUSE: Package,
  DRIVER: Bike,
}

function storeNames(member: Member, stores: StoreView[]) {
  if (member.role === 'OWNER') return say('Mọi cửa hàng')
  const names = stores.filter((s) => member.storeIds.includes(s.id)).map((s) => s.name)
  return names.join(', ') || say('Chưa có cửa hàng')
}

function DisableDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const queries = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function disable() {
    setBusy(true)
    try {
      await disableMember(member.userId)
      await queries.invalidateQueries()
      onClose()
    } catch (error) {
      setProblem(errorText(error))
      setBusy(false)
    }
  }

  return (
    <ConfirmDialog
      title={`Ngừng quyền của ${nameOf(member)}?`}
      detail="Người này không vào được nữa, có hiệu lực ngay. Những việc họ đã làm vẫn còn trong nhật ký. Muốn cho vào lại thì mời lại."
      stay="Giữ nguyên"
      go="Ngừng quyền"
      busy={busy}
      onStay={onClose}
      onGo={disable}
    >
      {problem && <Problem>{problem}</Problem>}
    </ConfirmDialog>
  )
}
