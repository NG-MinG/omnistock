import { keepPreviousData } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  CalendarDays,
  HandCoins,
  Handshake,
  Inbox,
  Lock,
  LockOpen,
  Mail,
  Percent,
  Phone,
  Plus,
  ReceiptText,
} from 'lucide-react'
import { useState } from 'react'
import {
  inviteTenantOwner,
  type PlatformTenant,
  putSuspension,
  useFindTenants,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { DataTable } from '@/components/data-table'
import { telLink } from '@/components/facts'
import { LabeledField } from '@/components/labeled-field'
import { SearchBox } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PlainPage } from '@/components/plain-page'
import { StatusPill } from '@/components/status-pill'
import { buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { OwnerInvitation } from '@/features/people/owner-invitation'
import { formatDate } from '@/lib/format'
import { PlanPill } from '@/session/plan-bar'
import { CommissionDialog } from './commission-dialogs'
import { OperatorOnly } from './operator-only'
import { PlanSheet } from './plan-sheet'

/** API trả tối đa bấy nhiêu cửa hàng, mới mở nhất trước. */
const SHOWN = 50

export const TenantsPage = () => (
  <OperatorOnly>
    <Tenants />
  </OperatorOnly>
)

function Tenants() {
  const [find, setFind] = useState('')
  const [inviting, setInviting] = useState<PlatformTenant | null>(null)
  const [changing, setChanging] = useState<PlatformTenant | null>(null)
  const [paying, setPaying] = useState<PlatformTenant | null>(null)
  const [commission, setCommission] = useState<{
    partner: PlatformTenant
    what: 'rate' | 'payout'
  } | null>(null)
  const tenants = useFindTenants({ q: find }, { query: { placeholderData: keepPreviousData } })
  const name = (t: PlatformTenant) => (
    <>
      <span className="line-clamp-2 whitespace-normal break-words font-medium" title={t.name}>
        {t.name}
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">{t.taxCode}</span>
    </>
  )
  const state = (t: PlatformTenant) =>
    t.suspended ? (
      <span className="grid min-w-0 max-w-72 justify-items-start gap-1 whitespace-normal">
        <StatusPill tone="gone" icon={Lock}>
          Đang khóa
        </StatusPill>
        <span className="line-clamp-2 min-w-0 break-words" title={t.suspendedReason ?? ''}>
          {t.suspendedReason}
        </span>
      </span>
    ) : (
      t.kind === 'PARTNER' && (
        <StatusPill tone="busy" icon={Handshake}>
          Đại lý
        </StatusPill>
      )
    )
  const opened = (t: PlatformTenant) =>
    t.createdAt && (
      <Meta icon={CalendarDays} label="Mở ngày">
        {formatDate(t.createdAt)}
      </Meta>
    )
  const partner = (t: PlatformTenant) =>
    t.partnerName && (
      <Meta icon={Handshake} label="Đại lý">
        {t.partnerName}
      </Meta>
    )
  const plan = (t: PlatformTenant) =>
    t.planEndsOn && (
      <span className="grid min-w-0 justify-items-start gap-0.5">
        <span className="line-clamp-1 min-w-0 whitespace-normal break-words">{t.planName}</span>
        <PlanPill state={t.planState} endsOn={t.planEndsOn} />
      </span>
    )
  const actions = (t: PlatformTenant) => (
    <MoreMenu
      label={`Việc với ${t.name}`}
      items={[
        ...(t.contact.phone
          ? [
              {
                label: `Gọi ${t.contact.person ?? t.contact.phone}`,
                icon: Phone,
                onClick: () => location.assign(telLink(t.contact.phone ?? '')),
              },
            ]
          : []),
        ...(t.kind === 'SHOP'
          ? [{ label: 'Gói cước', icon: ReceiptText, onClick: () => setPaying(t) }]
          : [
              {
                label: 'Trả hoa hồng',
                icon: HandCoins,
                onClick: () => setCommission({ partner: t, what: 'payout' }),
              },
              {
                label: 'Mức hoa hồng',
                icon: Percent,
                onClick: () => setCommission({ partner: t, what: 'rate' }),
              },
            ]),
        {
          label: t.suspended ? 'Mở lại' : 'Tạm khóa',
          icon: t.suspended ? LockOpen : Lock,
          onClick: () => setChanging(t),
        },
        { label: 'Tạo lại lời mời', icon: Mail, onClick: () => setInviting(t) },
      ]}
    />
  )
  return (
    <PlainPage
      title="Cửa hàng và đại lý"
      wide
      action={
        <span className="flex shrink-0 gap-2">
          <Link
            to="/platform/new-partner"
            className={buttonVariants({ variant: 'outline', className: 'max-sm:px-3' })}
          >
            <Handshake aria-hidden className="max-sm:hidden" />
            Mở đại lý
          </Link>
          <Link to="/platform/new-shop" className={buttonVariants({ className: 'max-sm:px-3' })}>
            <Plus aria-hidden className="max-sm:hidden" />
            Mở cửa hàng
          </Link>
        </span>
      }
    >
      <div className="panel pad sheet overflow-clip">
        <div className="bleed pad flex gap-2 border-b py-3">
          <SearchBox
            wide
            label="Tên, mã số thuế"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <Link
            to="/platform/pilot-requests"
            className={buttonVariants({ variant: 'secondary', className: 'ml-auto shrink-0' })}
          >
            <Inbox aria-hidden className="max-sm:hidden" />
            Đăng ký mới
          </Link>
        </div>
        {tenants.isPending && <LoadingPage shape="rows" />}
        {tenants.isError && !tenants.data && (
          <LoadError error={tenants.error} retry={() => void tenants.refetch()} />
        )}
        {tenants.data?.length === 0 && (
          <p className="py-6 text-muted-foreground">
            {find ? 'Không có cửa hàng nào khớp.' : 'Chưa mở cửa hàng nào.'}
          </p>
        )}
        {!!tenants.data?.length && (
          <DataTable
            filter={find}
            label="Cửa hàng và đại lý"
            groups={[{ key: 'all', title: 'Tất cả', rows: tenants.data }]}
            columns={[
              { key: 'name', label: 'Tên', fixed: true, cell: name },
              { key: 'state', label: 'Trạng thái', cell: state },
              { key: 'plan', label: 'Gói cước', cell: plan },
              { key: 'partner', label: 'Đại lý', cell: partner },
              { key: 'opened', label: 'Mở ngày', cell: opened },
              { key: 'action', label: 'Việc', action: true, cell: actions },
            ]}
            phone={(t) => (
              <div className="flex items-center gap-3">
                <div className="grid min-w-0 flex-1 gap-1">
                  <span className="block min-w-0">{name(t)}</span>
                  {opened(t)}
                  {partner(t)}
                  <span className="empty:hidden">{plan(t)}</span>
                  <span className="empty:hidden">{state(t)}</span>
                </div>
                {actions(t)}
              </div>
            )}
          />
        )}
        {tenants.data?.length === SHOWN && (
          <p className="py-3 text-muted-foreground">
            Đang hiện {SHOWN} dòng mới nhất. Tìm theo tên để thấy phần còn lại.
          </p>
        )}
      </div>
      {inviting && (
        <OwnerInvitation
          name={inviting.name}
          invite={(ownerEmail) => inviteTenantOwner(inviting.id, { ownerEmail })}
          onClose={() => setInviting(null)}
        />
      )}
      {paying && <PlanSheet tenant={paying} onClose={() => setPaying(null)} />}
      {commission && <CommissionDialog {...commission} onClose={() => setCommission(null)} />}
      {changing && <Suspension tenant={changing} onClose={() => setChanging(null)} />}
    </PlainPage>
  )
}

function Suspension({ tenant, onClose }: { tenant: PlatformTenant; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const suspend = !tenant.suspended
  return (
    <ActionDialog
      title={`${suspend ? 'Tạm khóa' : 'Mở lại'} ${tenant.name}`}
      description={
        suspend
          ? tenant.kind === 'PARTNER'
            ? 'Người của đại lý bị chặn ngay. Cửa hàng của họ vẫn bán bình thường.'
            : 'Nhân viên và khách của cửa hàng bị chặn ngay, kể cả khi đang bán. Dữ liệu giữ nguyên.'
          : 'Làm việc lại được ngay.'
      }
      submitLabel={`${suspend ? 'Tạm khóa' : 'Mở lại'} ${tenant.kind === 'PARTNER' ? 'đại lý' : 'cửa hàng'}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!reason.trim()) return 'Ghi lý do trước'
        await putSuspension(tenant.id, { suspended: suspend, reason })
        return undefined
      }}
    >
      <LabeledField label="Lý do" required hint="Chỉ người vận hành thấy.">
        {(c) => (
          <Textarea
            placeholder="Ví dụ: chủ cửa hàng báo mất điện thoại"
            {...c}
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
