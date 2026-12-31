import { type LucideIcon, SlidersHorizontal } from 'lucide-react'
import { ChannelMark } from '@/components/channel-mark'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export type Option<K extends string = string> = {
  key: K
  label: string
  icon?: LucideIcon
  /** Kênh bán: biểu tượng nằm trên màu của kênh. */
  mark?: string | undefined
  /** Logo của hãng, thay cho biểu tượng. */
  logo?: string | undefined
  count?: number
}

type Props<K extends string> = {
  label: string
  value: K
  options: Option<K>[]
  onChange: (key: K) => void
  className?: string
  /** Điện thoại: chỉ còn biểu tượng, để đứng cùng hàng với ô tìm. */
  slim?: boolean
}

/** Ô chọn trên thanh công cụ: có biểu tượng, số đếm, dấu ở mục đang chọn. Trong phiếu thì dùng `PickOne`. */
export function SelectMenu<K extends string>(props: Props<K>) {
  const { label, value, options, onChange, className = '', slim } = props
  const current = options.find((o) => o.key === value)
  const using = value !== options[0]?.key
  const Face = current?.icon ?? SlidersHorizontal
  return (
    <Select value={value} onValueChange={(next) => next !== null && onChange(next as K)}>
      <SelectTrigger
        aria-label={label}
        className={`min-w-0 bg-card pr-2.5 pl-3 font-normal data-[size=default]:h-10 pointer-coarse:data-[size=default]:h-11 ${using ? 'border-primary bg-accent text-accent-foreground' : 'border-line-strong'} ${slim ? 'max-md:w-11 max-md:justify-center max-md:px-0 max-md:[&>[data-slot=select-value]]:justify-center max-md:[&>svg:last-child]:hidden' : ''} ${className}`}
      >
        <SelectValue className="min-w-0">
          {current?.mark ? (
            <ChannelMark icon={Face} mark={current.mark} logo={current.logo} small />
          ) : (
            (current?.icon || slim) && (
              <Face aria-hidden className={current?.icon ? '' : 'md:hidden'} />
            )
          )}
          <span className={`truncate ${slim ? 'max-md:sr-only' : ''}`}>{current?.label}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-52">
        <SelectGroup>
          {options.map(({ key, label: name, icon: Icon, mark, logo, count }) => (
            <SelectItem key={key} value={key} className="min-h-9 pl-2.5 pointer-coarse:min-h-11">
              <span className="flex flex-1 items-center gap-2.5">
                {Icon &&
                  (mark ? (
                    <ChannelMark icon={Icon} mark={mark} logo={logo} small />
                  ) : (
                    <Icon aria-hidden className="text-muted-foreground" />
                  ))}
                {name}
                {count !== undefined && (
                  <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{count}</span>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
