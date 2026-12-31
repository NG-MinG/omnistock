import { Calculator, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import {
  type StoreView,
  useGetLoyaltyProgram,
  useGetMenu,
  useListStores,
  useListVouchers,
} from '@/api/generated/api'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { editsMenu, useTenant } from '@/session/tenant'
import { PriceGroups } from './price-groups'
import { PriceSchedules } from './price-schedules'
import { Program } from './program'
import { type Part, ProgramEditor } from './program-editor'
import { TrialSheet } from './trial-sheet'
import { VoucherEditor } from './voucher-editor'
import { Vouchers } from './vouchers'

export const OFFER_VIEWS = ['voucher', 'points', 'prices', 'groups'] as const
export type OfferView = (typeof OFFER_VIEWS)[number]

type Props = {
  store: StoreView
  view: OfferView
  onView: (view: OfferView) => void
  /** Phần công thức mở sẵn khi tới từ ô tìm. */
  part: Part | undefined
  onPartClosed: () => void
}

/** Voucher và luật tích điểm của cả quán. Chỉ chủ quán đổi được; quản lý xem và dừng voucher. */
export function OffersPage({ store, view: asked, onView, part: linked, onPartClosed }: Props) {
  const tenant = useTenant()
  const guests = can(tenant, 'CUSTOMERS')
  const view = guests || asked === 'groups' ? asked : 'prices'
  const owner = tenant.role === 'OWNER'
  // Giá theo lịch đổi giá mọi cửa hàng nên quản lý một chi nhánh không thấy.
  const pricing = editsMenu(tenant)
  const vouchers = useListVouchers({ query: { enabled: guests } })
  const program = useGetLoyaltyProgram()
  const stores = useListStores()
  // Phiếu tạo voucher và phần thử công thức cần thực đơn.
  const readsMenu = owner || can(tenant, 'MENU')
  const menu = useGetMenu({ query: { enabled: readsMenu } })
  const [making, setMaking] = useState(false)
  // Phiếu mở bằng nút thì không ghi lên URL: tải lại trang là đóng, như mọi phiếu khác.
  const [editing, setEditing] = useState<Part>()
  const part = editing ?? linked
  const [trying, setTrying] = useState(false)
  const tabs = (
    <TabsBar
      label="Phần của ưu đãi"
      tabs={[
        ...(guests
          ? [
              { key: 'voucher' as const, label: 'Voucher' },
              { key: 'points' as const, label: 'Tích điểm' },
            ]
          : []),
        ...(pricing
          ? [
              { key: 'prices' as const, label: 'Giá theo lịch' },
              { key: 'groups' as const, label: 'Giá theo nhóm' },
            ]
          : []),
      ]}
      current={view}
      onChange={onView}
    />
  )
  if (view === 'groups' && pricing) return <PriceGroups tabs={tabs} />
  if (view === 'prices' && pricing) return <PriceSchedules tabs={tabs} />
  const failed = [vouchers, program, stores, menu].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  if (!vouchers.data || !program.data || !stores.data || (readsMenu && !menu.data))
    return <LoadingPage />
  const storeNames = new Map(stores.data.map((s) => [s.id, s.name]))
  const add = owner && (
    <Button onClick={() => setMaking(true)}>
      <Plus aria-hidden />
      Tạo voucher
    </Button>
  )
  const setUp = owner && (
    <Button onClick={() => setEditing('tiers')}>
      <Pencil aria-hidden />
      Bật tích điểm
    </Button>
  )
  const trial = menu.data && (
    <Button variant="secondary" onClick={() => setTrying(true)}>
      <Calculator aria-hidden />
      Thử công thức
    </Button>
  )
  const started = program.data.enabled || program.data.outstanding > 0
  return (
    <>
      <PageHeader
        title="Ưu đãi"
        hint={say(
          'Voucher giảm giá theo mã. Tích điểm giữ khách quen: 1 điểm dùng được như 1 đồng ở lần mua sau, ở mọi cửa hàng của quán.',
        )}
        action={
          view !== 'points'
            ? vouchers.data.length > 0 && add
            : started && (program.data.enabled ? trial : setUp)
        }
      />
      {tabs}
      {view !== 'points' ? (
        <Vouchers store={store} stores={storeNames} vouchers={vouchers.data} add={add} />
      ) : (
        <Program
          program={program.data}
          started={started}
          setUp={setUp}
          stores={storeNames}
          menu={menu.data}
          onEdit={owner ? setEditing : undefined}
        />
      )}
      {making && menu.data && (
        <VoucherEditor stores={stores.data} menu={menu.data} onClose={() => setMaking(false)} />
      )}
      {trying && menu.data && (
        <TrialSheet
          program={program.data}
          menu={menu.data}
          stores={stores.data}
          store={store}
          onClose={() => setTrying(false)}
        />
      )}
      {view === 'points' && part && owner && menu.data && (
        <ProgramEditor
          part={part}
          original={program.data}
          menu={menu.data}
          stores={stores.data}
          store={store}
          onClose={() => {
            setEditing(undefined)
            if (linked) onPartClosed()
          }}
        />
      )}
    </>
  )
}
