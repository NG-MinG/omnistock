import type { LucideIcon } from 'lucide-react'
import { Tip } from '@/components/tip'

type Props<K extends string> = {
  label: string
  views: { key: K; label: string; icon: LucideIcon }[]
  current: K
  onChange: (key: K) => void
  /** Hiện cả chữ, khi biểu tượng chưa đủ rõ. Điện thoại thì chiếm trọn một hàng. */
  named?: boolean
}

const BUTTON =
  'h-8 place-items-center rounded-paper text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm'

/** Cùng dữ liệu, khác cách xếp. Thường chỉ có biểu tượng vì đứng cạnh các công cụ khác. */
export function ViewSwitch<K extends string>(props: Props<K>) {
  const { label, views, current, onChange } = props
  if (props.named) {
    return (
      <fieldset aria-label={label} className="flex rounded-lg bg-secondary p-1 max-sm:w-full">
        {views.map(({ key, label: name, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={current === key}
            onClick={() => onChange(key)}
            className={`${BUTTON} flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 font-normal text-sm pointer-coarse:h-11`}
          >
            <Icon aria-hidden className="size-4.5" />
            {name}
          </button>
        ))}
      </fieldset>
    )
  }
  return (
    <fieldset aria-label={label} className="flex rounded-lg bg-secondary p-1">
      {views.map(({ key, label: name, icon: Icon }) => (
        <Tip key={key} label={name}>
          <button
            type="button"
            aria-label={name}
            aria-pressed={current === key}
            onClick={() => onChange(key)}
            className={`${BUTTON} grid w-9 pointer-coarse:size-11`}
          >
            <Icon aria-hidden className="size-4.5" />
          </button>
        </Tip>
      ))}
    </fieldset>
  )
}
