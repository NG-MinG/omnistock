import { Ellipsis, type LucideIcon } from 'lucide-react'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type MoreItem = {
  label: string
  icon: LucideIcon
  onClick: () => void
  disabled?: boolean
}

/** Việc ít làm hơn của một màn. Trống thì không hiện nút. */
export function MoreMenu({ items, label = 'Việc khác' }: { items: MoreItem[]; label?: string }) {
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <Tip label={label}>
        <DropdownMenuTrigger render={<Button variant="secondary" size="icon" aria-label={label} />}>
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="min-w-52">
        {items.map(({ label: name, icon: Icon, onClick, disabled }) => (
          <DropdownMenuItem key={name} onClick={onClick} {...(disabled && { disabled })}>
            <Icon aria-hidden />
            {name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
