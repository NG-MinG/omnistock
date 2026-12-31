import { type ComponentProps, type ReactNode, useId } from 'react'

const PHONE = /^(\+?84|0)\d{8,10}$/
export const isPhone = (text: string) => PHONE.test(text.replace(/[\s.()-]/g, ''))

/** Đưa mắt và con trỏ tới ô đầu tiên còn thiếu, theo thứ tự trên màn hình. */
export function showFirst(form: HTMLElement | null, order: string[], wrong: object) {
  const first = order.find((f) => f in wrong)
  if (!first) return false
  const field = form?.querySelector<HTMLElement>(`[data-field=${first}]`)
  // Danh sách dài hơn màn hình thì đưa đầu danh sách, nơi có câu báo, vào tầm mắt.
  const tall = !!field && field.offsetHeight > innerHeight * 0.6
  field?.scrollIntoView({ block: tall ? 'start' : 'center' })
  field?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
  return true
}

type ChoicesProps = {
  label: string
  field?: string
  problem?: string | undefined
  children: ReactNode
}

export function Choices({ label, field, problem, children }: ChoicesProps) {
  return (
    <fieldset data-field={field} className="min-w-0 scroll-mt-20">
      <legend className="pb-2 font-medium">{label}</legend>
      {problem && (
        <p role="alert" className="pb-2 text-destructive text-sm">
          {problem}
        </p>
      )}
      {children}
    </fieldset>
  )
}

type TickProps = { checked: boolean; onTick: () => void; children: ReactNode }

/** Như `Pick`, nhưng chọn được nhiều. */
export const Tick = ({ checked, onTick, children }: TickProps) => (
  <label className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-line-strong px-3 py-2 transition-colors has-checked:border-primary has-checked:bg-tint has-focus-visible:ring-3 has-focus-visible:ring-ring">
    <input
      type="checkbox"
      className="size-5 shrink-0 accent-primary"
      checked={checked}
      onChange={onTick}
    />
    {children}
  </label>
)

type PickProps = { name: string; checked: boolean; onPick: () => void; children: ReactNode }

export const Pick = ({ name, checked, onPick, children }: PickProps) => (
  <label className="flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-line-strong px-3 py-2 transition-colors has-checked:border-primary has-checked:bg-tint has-focus-visible:ring-3 has-focus-visible:ring-ring">
    <input type="radio" name={name} className="sr-only" checked={checked} onChange={onPick} />
    {children}
  </label>
)

type ChipsProps = {
  label: string
  options: { value: string; label: string }[]
  value: string | undefined
  onPick: (value: string) => void
}

export const Chips = ({ label, options, value, onPick }: ChipsProps) => (
  <fieldset
    aria-label={label}
    className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 py-1 [--chip:var(--secondary)] [scrollbar-width:none]"
  >
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        className="chip tabular-nums"
        aria-pressed={o.value === value}
        onClick={() => onPick(o.value)}
      >
        {o.label}
      </button>
    ))}
  </fieldset>
)

type TextFieldProps = Omit<ComponentProps<'input'>, 'onChange'> & {
  label: string
  field?: string
  problem?: string | undefined
  onText: (value: string) => void
}

export function TextField({ label, field, problem, onText, ...input }: TextFieldProps) {
  const id = useId()
  return (
    <div data-field={field}>
      <label htmlFor={id} className="block pb-2 font-medium">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-p` : undefined}
        onChange={(e) => onText(e.target.value)}
        className="min-h-12 w-full rounded-lg border border-input bg-card px-3 aria-invalid:border-destructive"
      />
      {problem && (
        <p id={`${id}-p`} role="alert" className="pt-1.5 text-destructive text-sm">
          {problem}
        </p>
      )}
    </div>
  )
}
