import { CalendarDays, Clock, Package, ReceiptText, Share2, Store } from 'lucide-react'
import type { VoucherSpec } from '@/api/generated/api'
import { Meta } from '@/components/meta'
import { formatDay } from '@/lib/format'
import {
  capText,
  channelsText,
  hoursText,
  itemsText,
  minimumText,
  offText,
  placesText,
} from './labels'

type Props = Pick<
  VoucherSpec,
  | 'code'
  | 'percent'
  | 'amount'
  | 'minSubtotal'
  | 'startsOn'
  | 'endsOn'
  | 'storeIds'
  | 'from'
  | 'to'
  | 'days'
  | 'itemIds'
  | 'categoryIds'
  | 'channels'
> & { stores: ReadonlyMap<string, string>; menu?: ReadonlyMap<string, string> | undefined }

/** Tờ voucher như khách cầm: giảm bao nhiêu đọc trước, mã đọc sau. */
export function VoucherTicket(v: Props) {
  const cap = capText(v)
  const hours = hoursText(v)
  const places = placesText(v, v.stores)
  const items = itemsText(v, v.menu)
  const channels = channelsText(v)
  return (
    <div className="overflow-hidden rounded-tile bg-tint text-tint-ink">
      <div className="grid gap-1 p-4">
        <p className="display break-words text-2xl tabular-nums">{offText(v)}</p>
        {cap && <p className="tabular-nums">{cap}</p>}
        <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs tabular-nums">
          <Meta icon={ReceiptText} label="điều kiện">
            {minimumText(v.minSubtotal)}
          </Meta>
          <Meta icon={CalendarDays} label="dùng từ">
            {formatDay(v.startsOn)} – {formatDay(v.endsOn)}
          </Meta>
          {items && (
            <Meta icon={Package} label="chỉ giảm">
              {items}
            </Meta>
          )}
          {hours && (
            <Meta icon={Clock} label="chỉ dùng">
              {hours}
            </Meta>
          )}
          {places && (
            <Meta icon={Store} label="chỉ ở">
              {places}
            </Meta>
          )}
          {channels && (
            <Meta icon={Share2} label="chỉ cho đơn">
              {channels}
            </Meta>
          )}
        </p>
      </div>
      <p className="break-all border-primary/30 border-t border-dashed px-4 py-3 text-center font-medium text-lg tracking-widest">
        {v.code || 'MÃ'}
      </p>
    </div>
  )
}
