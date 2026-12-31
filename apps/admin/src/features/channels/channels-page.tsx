import { FileUp, Plus } from 'lucide-react'
import { useState } from 'react'
import { type StoreView, useListCouriers } from '@/api/generated/api'
import { PageHeader } from '@/components/page-header'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import type { Period } from '@/features/reports/period'
import { PeriodPicker } from '@/features/reports/period-picker'
import { can, type Right } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { ChannelGoods } from './channel-goods'
import { ChannelHandovers } from './channel-handovers'
import { ChannelStock } from './channel-stock'
import { Couriers } from './couriers'
import { ImportSheet } from './import-sheet'
import { Owed } from './owed'
import { Payouts } from './payouts'

export const CHANNEL_VIEWS = ['owed', 'payouts', 'couriers', 'prices', 'handover', 'stock'] as const
export type ChannelView = (typeof CHANNEL_VIEWS)[number]

type Props = {
  store: StoreView
  view: ChannelView
  period: Period
  onView: (view: ChannelView) => void
  onPeriod: (period: Period) => void
}

const TABS: { key: ChannelView; label: string; needs: Right[] }[] = [
  { key: 'owed', label: 'Đang giữ tiền', needs: ['PAYOUT'] },
  { key: 'prices', label: 'Hàng bán', needs: ['MENU', 'STORE_PRICE'] },
  { key: 'payouts', label: 'Đã đối soát', needs: ['PAYOUT'] },
  { key: 'couriers', label: 'Đơn vị giao', needs: ['WEB_SHOP'] },
  { key: 'handover', label: 'Bàn giao TikTok', needs: ['CHANNEL_IMPORT'] },
  { key: 'stock', label: 'Tồn theo kênh', needs: ['CHANNEL_IMPORT'] },
]

/** Sàn, đơn vị giao hàng thu tiền khách rồi trả sau: ai còn nợ, đã trả, đã giữ lại bao nhiêu. */
export function ChannelsPage({ store, view: asked, period, onView, onPeriod }: Props) {
  const tenant = useTenant()
  const tabs = TABS.filter((t) => can(tenant, ...t.needs))
  const view = tabs.find((t) => t.key === asked)?.key ?? tabs[0]?.key ?? asked
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  const couriers = useListCouriers()
  // Người không xem được tiền sàn giữ thì nút nằm ở phần đầu tiên họ thấy.
  const imports =
    can(tenant, 'CHANNEL_IMPORT') &&
    view === (tabs.some((t) => t.key === 'owed') ? 'owed' : (tabs[0]?.key ?? asked))
  return (
    <>
      <PageHeader
        title="Kênh bán"
        hint="Đơn do sàn hoặc đơn vị giao hàng thu hộ nằm ở đây tới khi bạn đối soát. Đây là ghi chép của bạn theo báo cáo của họ, chưa phải xác nhận từ ngân hàng."
        {...(view === 'payouts' && {
          action: <PeriodPicker period={period} onPeriod={onPeriod} />,
        })}
        {...(imports && {
          action: (
            <Button onClick={() => setImporting(true)}>
              <FileUp aria-hidden />
              Nhập đơn từ file
            </Button>
          ),
        })}
        // Danh sách trống thì nút nằm ở giữa trang.
        {...(view === 'couriers' &&
          !!couriers.data?.length && {
            action: (
              <Button onClick={() => setAdding(true)}>
                <Plus aria-hidden />
                Thêm đơn vị
              </Button>
            ),
          })}
      />
      <TabsBar label="Phần của kênh bán" tabs={tabs} current={view} onChange={onView} />
      {tabs.length > 0 && view === 'owed' && <Owed store={store} />}
      {view === 'payouts' && <Payouts store={store} period={period} />}
      {view === 'couriers' && <Couriers store={store} adding={adding} onAdding={setAdding} />}
      {view === 'prices' && <ChannelGoods store={store} />}
      {view === 'handover' && <ChannelHandovers store={store} />}
      {view === 'stock' && <ChannelStock store={store} />}
      {importing && <ImportSheet store={store} onClose={() => setImporting(false)} />}
    </>
  )
}
