import { UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import type { CustomerMatch, PriceGroupView } from '@/api/generated/api'
import { PersonIcon } from '@/components/person'
import { Button } from '@/components/ui/button'
import { CustomerDialog } from '@/features/customers/customer-dialog'

type Props = {
  buyer: CustomerMatch | null
  group: PriceGroupView | undefined
  /** Đơn đã nằm trên máy chủ với khách này. */
  locked: boolean
  onChange: (buyer: CustomerMatch | null) => void
}

/** Chọn khách trước khi thu: giỏ đổi theo giá nhóm của khách. Thu ngân không chọn nhóm. */
export function Buyer({ buyer, group, locked, onChange }: Props) {
  const [picking, setPicking] = useState(false)
  return (
    <div className="pt-3">
      {buyer ? (
        <div className="flex items-center gap-3 rounded-lg bg-tint px-3 py-2 text-tint-ink">
          <PersonIcon name={buyer.name} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium" title={buyer.name}>
              {buyer.name}
            </span>
            <span className="block truncate text-xs">
              {group ? `Giá ${group.name}` : (buyer.phone ?? 'Giá thường')}
            </span>
          </span>
          {!locked && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Bỏ ${buyer.name}`}
              onClick={() => onChange(null)}
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
      ) : (
        !locked && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => setPicking(true)}
          >
            <UserPlus aria-hidden />
            Chọn khách
          </Button>
        )
      )}
      {picking && (
        <CustomerDialog
          title="Khách mua"
          submitLabel="Chọn khách này"
          onChosen={onChange}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}
