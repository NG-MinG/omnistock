import { Coins, HandPlatter, Percent } from 'lucide-react'
import { useGetCashRounding, useGetDiscountPolicy, useGetServiceCharge } from '@/api/generated/api'
import { Meta } from '@/components/meta'
import { formatVnd } from '@/lib/format'

/** Thiết lập của một cửa hàng, chỉ để đọc: đại lý vào xem không có nút sửa (docs/specs/PAR-2). */
export function StoreSettings({ storeId }: { storeId: string }) {
  const charge = useGetServiceCharge(storeId).data
  const rounding = useGetCashRounding(storeId).data
  const limits = useGetDiscountPolicy(storeId).data
  return (
    <span className="grid shrink-0 justify-items-end gap-0.5 text-sm">
      {charge && (
        <Meta icon={HandPlatter} label="Phí dịch vụ">
          {charge.percent}%
        </Meta>
      )}
      {limits && (
        <Meta icon={Percent} label="Thu ngân, quản lý giảm tối đa">
          {limits.cashierPercent}% / {limits.managerPercent}%
        </Meta>
      )}
      {rounding && (
        <Meta icon={Coins} label="Làm tròn tiền mặt">
          {rounding.unit ? formatVnd(rounding.unit) : 'Không'}
        </Meta>
      )}
    </span>
  )
}
