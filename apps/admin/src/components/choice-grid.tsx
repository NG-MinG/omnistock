import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'

type Props<T extends string> = {
  legend: string
  options: { value: T; label: string; icon?: LucideIcon }[]
  value: T | ''
  onChange: (value: T) => void
  /** Lựa chọn chỉ vài chữ thì xếp nhiều cột cho gọn. */
  columns?: 2 | 3 | 4
}

// Ô cuối lẻ hàng thì kéo hết hàng, không để trơ một góc.
const COLUMNS = {
  // Hai cột đủ rộng để hình đứng cạnh chữ; hẹp hơn thì hình đứng trên.
  2: 'grid-cols-2 *:last:nth-[2n+1]:col-span-full',
  3: 'grid-cols-3 *:last:nth-[3n+1]:col-span-full',
  4: 'grid-cols-4 *:last:nth-[4n+1]:col-span-full',
}

/** Chọn một trong ít lựa chọn: thấy hết và chạm một lần, thay cho danh sách thả xuống. */
export function ChoiceGrid<T extends string>(props: Props<T>) {
  const { legend, options, value, onChange, columns = 2 } = props
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className="pb-2 font-normal text-sm">{legend}</legend>
      <div className={`grid gap-2 ${COLUMNS[columns]}`}>
        {options.map((o) => (
          <label
            key={o.value}
            className={`relative flex min-h-11 cursor-pointer items-center gap-2 rounded-lg ${columns === 2 ? '' : 'has-[svg]:flex-col has-[svg]:justify-center has-[svg]:gap-1 has-[svg]:text-center'} border border-line-strong bg-card px-3 py-2 font-normal text-sm leading-snug transition-colors duration-200 hover:border-off has-checked:border-primary has-checked:bg-accent has-checked:text-accent-foreground  has-focus-visible:ring-3 has-focus-visible:ring-ring`}
          >
            <input
              type="radio"
              name={name}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.icon && (
              <o.icon
                aria-hidden
                className={`size-5 shrink-0 ${columns === 2 ? 'text-muted-foreground' : ''}`}
              />
            )}
            <span className="min-w-0 max-w-full break-words">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
