import { useNavigate } from '@tanstack/react-router'
import {
  BellRing,
  BookOpen,
  CircleCheckBig,
  Eye,
  Lock,
  type LucideIcon,
  Mail,
  Moon,
  Phone,
  Plus,
  ShoppingBag,
  UserRound,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { invitePartnerShopOwner, type PartnerShop, useListPartnerShops } from '@/api/generated/api'
import { ROW_LINK } from '@/components/data-table'
import { IconTile } from '@/components/icon-tile'
import { type Filter, ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { StatusPill, type Tone } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { ContactDialog } from '@/features/people/contact-dialog'
import { OwnerInvitation } from '@/features/people/owner-invitation'
import { formatDate, formatDay, searchKey } from '@/lib/format'
import { useReloadTenant } from '@/session/tenant'
import { OpenShop } from './open-shop'
import { ShopSheet } from './shop-sheet'
import { isDue, STAGES, type Stage, stageOf } from './stage'

const STAGE: Record<Stage, { label: string; icon: LucideIcon; tone: Tone }> = {
  OWNER: { label: 'Chờ chủ cửa hàng nhận', icon: UserRound, tone: 'attention' },
  MENU: { label: 'Chưa có hàng bán', icon: BookOpen, tone: 'attention' },
  SHIFT: { label: 'Chưa mở ca', icon: Wallet, tone: 'attention' },
  SALE: { label: 'Chưa bán đơn nào', icon: ShoppingBag, tone: 'attention' },
  SELLING: { label: 'Đang bán', icon: CircleCheckBig, tone: 'busy' },
  QUIET: { label: 'Nghỉ bán', icon: Moon, tone: 'gone' },
}

type Show = Stage | 'ALL' | 'DUE'

export function PartnerShopsPage() {
  const shops = useListPartnerShops()
  const [find, setFind] = useState('')
  const [filter, setFilter] = useState<Show>('ALL')
  const [opening, setOpening] = useState(false)
  const [changingContact, setChangingContact] = useState(false)
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [inviting, setInviting] = useState<PartnerShop | null>(null)
  if (shops.isPending) return <LoadingPage />
  if (!shops.data) return <LoadError error={shops.error} retry={() => void shops.refetch()} />

  const all = shops.data.map((shop) => ({ shop, stage: stageOf(shop) }))
  const opened = all.find((s) => s.shop.id === openedId)
  const due = all.filter((s) => isDue(s.shop)).length
  const filters: Filter<Show>[] = [
    { key: 'ALL', label: 'Tất cả', count: all.length },
    ...(due > 0 || filter === 'DUE'
      ? [{ key: 'DUE' as const, label: 'Tới hẹn', icon: BellRing, count: due }]
      : []),
    ...(Object.keys(STAGE) as Stage[])
      .map((key) => ({
        key,
        label: STAGE[key].label,
        icon: STAGE[key].icon,
        count: all.filter((s) => s.stage === key).length,
      }))
      .filter((f) => f.count > 0 || f.key === filter),
  ]
  const shown = all.filter(
    ({ shop, stage }) =>
      (filter === 'ALL' || (filter === 'DUE' ? isDue(shop) : stage === filter)) &&
      searchKey(shop.name).includes(searchKey(find)),
  )
  return (
    <>
      <PageHeader
        title="Cửa hàng"
        hint="Bạn thấy cửa hàng đã mở tới bước nào. Doanh thu và dữ liệu bán hàng chỉ chủ cửa hàng thấy."
        action={
          <>
            <Button onClick={() => setOpening(true)}>
              <Plus aria-hidden />
              Mở cửa hàng
            </Button>
            <MoreMenu
              items={[
                {
                  label: 'Người liên hệ của đại lý',
                  icon: Phone,
                  onClick: () => setChangingContact(true),
                },
              ]}
            />
          </>
        }
      />
      {all.length === 0 ? (
        <p className="py-6 text-muted-foreground">
          Chưa có cửa hàng nào. Bấm “Mở cửa hàng” rồi gửi lời mời cho chủ cửa hàng.
        </p>
      ) : (
        <ListToolbar
          total={all.length}
          search={{ label: 'Tìm cửa hàng', value: find, onChange: setFind }}
          filters={filters}
          filter={filter}
          onFilter={setFilter}
        />
      )}
      {all.length > 0 && shown.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setFilter('ALL')
          }}
        />
      )}
      {shown.length > 0 && (
        <Paged rows={shown} label="cửa hàng" filter={`${filter}|${find}`}>
          {(rows) => (
            <ul className="rows border-b">
              {rows.map(({ shop, stage }) => (
                <ShopRow
                  key={shop.id}
                  shop={shop}
                  stage={stage}
                  onOpen={() => setOpenedId(shop.id)}
                  onInvite={() => setInviting(shop)}
                />
              ))}
            </ul>
          )}
        </Paged>
      )}
      {opened && (
        <ShopSheet
          shop={opened.shop}
          status={<Status shop={opened.shop} stage={opened.stage} />}
          onClose={() => setOpenedId(null)}
        />
      )}
      {changingContact && <ContactDialog onClose={() => setChangingContact(false)} />}
      {opening && <OpenShop onClose={() => setOpening(false)} />}
      {inviting && (
        <OwnerInvitation
          name={inviting.name}
          invite={(ownerEmail) => invitePartnerShopOwner(inviting.id, { ownerEmail })}
          onClose={() => setInviting(null)}
        />
      )}
    </>
  )
}

function Status({ shop, stage }: { shop: PartnerShop; stage: Stage }) {
  const { label, tone } = STAGE[stage]
  return (
    <StatusPill tone={shop.suspended ? 'gone' : tone} {...(shop.suspended && { icon: Lock })}>
      {shop.suspended ? 'Đang tạm khóa' : label}
    </StatusPill>
  )
}

type RowProps = { shop: PartnerShop; stage: Stage; onOpen: () => void; onInvite: () => void }

function ShopRow({ shop, stage, onOpen, onInvite }: RowProps) {
  return (
    <li className="pad group relative flex items-center gap-3 py-2.5 transition-colors hover:bg-accent/50">
      <IconTile icon={STAGE[stage].icon} />
      <div className="min-w-0 flex-1">
        <button type="button" className={ROW_LINK} title={shop.name} onClick={onOpen}>
          {shop.name}
        </button>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-muted-foreground text-sm">
          <Status shop={shop} stage={stage} />
          {shop.followUpOn ? (
            <span className="font-normal text-foreground tabular-nums">
              Hẹn {formatDay(shop.followUpOn)}
            </span>
          ) : (
            <span className="tabular-nums">
              {shop.lastSoldOn
                ? `Bán ${formatDay(shop.lastSoldOn)}`
                : `Mở ${formatDate(shop.openedAt)}`}
            </span>
          )}
        </p>
      </div>
      {shop.supportUntil && <Visit shop={shop} />}
      <Progress shop={shop} />
      {/* Giữ chỗ để các thanh tiến độ thẳng cột. */}
      <div className="relative z-1 w-10 shrink-0">
        {stage === 'OWNER' && !shop.suspended && (
          <MoreMenu
            label={`Việc với ${shop.name}`}
            items={[{ label: 'Tạo lại lời mời', icon: Mail, onClick: onInvite }]}
          />
        )}
      </div>
    </li>
  )
}

/** Chủ cửa hàng đang cho vào xem (docs/specs/PAR-2). */
function Visit({ shop }: { shop: PartnerShop }) {
  const reload = useReloadTenant()
  const navigate = useNavigate()
  return (
    <Button
      variant="secondary"
      size="sm"
      className="relative z-1 shrink-0"
      aria-label={`Vào xem ${shop.name}`}
      onClick={async () => {
        // Danh sách cửa hàng đang giữ có thể cũ hơn lúc chủ cửa hàng cho phép.
        await reload()
        await navigate({ to: '/shops/$tenantId', params: { tenantId: shop.id } })
      }}
    >
      <Eye aria-hidden />
      Vào xem
    </Button>
  )
}

function Progress({ shop }: { shop: PartnerShop }) {
  const reached = [shop.ownerJoinedAt, shop.menuAddedAt, shop.shiftOpenedAt, shop.firstSoldAt]
  const done = reached.filter(Boolean).length
  return (
    <div className="hidden w-32 shrink-0 sm:block">
      <div aria-hidden className="flex gap-1">
        {STAGES.map((stage, i) => (
          <span
            key={stage}
            className={`h-1.5 flex-1 rounded-full ${reached[i] ? 'bg-primary' : 'bg-secondary'}`}
          />
        ))}
      </div>
      <p className="pt-1 text-right text-muted-foreground text-xs tabular-nums">
        {done}/{STAGES.length} bước
      </p>
    </div>
  )
}
