import { type ComponentProps, type ReactNode, useRef } from 'react'
import { arrowKeys, NumberButton } from '@/components/number-buttons'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { MAX_QUANTITY, nudge } from '@/lib/quantity'

type Props = Omit<ComponentProps<typeof InputGroupInput>, 'min' | 'max' | 'step'> & {
  /** Đứng trong ô, sau con số: %, bàn, lon. Truyền ô chọn thì đổi được đơn vị. */
  unit: ReactNode
  width?: string
  min?: number | string
  max?: number | string
  /** Mỗi lần bấm nút tăng, giảm. */
  step?: number
}

/** Con số, đơn vị và hai nút tăng giảm trong cùng một ô. Vẫn gõ thẳng được. */
export function UnitInput({ unit, width = 'w-full max-w-52', min = 0, step = 1, ...props }: Props) {
  const { ref, max, ...rest } = props
  const input = useRef<HTMLInputElement | null>(null)
  const most = Number(max ?? (unit === '%' ? 100 : MAX_QUANTITY))
  const buttons = {
    input,
    what: String(step).replace('.', ','),
    disabled: rest.disabled,
    hideWhen: unit ? '@max-[10rem]:hidden' : '@max-[8rem]:hidden',
    next: (text: string, by: 1 | -1) => nudge(text, by * step, Number(min), most),
  } as const
  return (
    <InputGroup className={`@container ${width}`}>
      <NumberButton {...buttons} by={-1} />
      <InputGroupInput
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        onKeyDown={arrowKeys(buttons)}
        className="min-w-0 px-1 text-center tabular-nums"
        {...rest}
        ref={(el) => {
          input.current = el
          if (typeof ref === 'function') ref(el)
          else if (ref) ref.current = el
        }}
      />
      {typeof unit === 'string'
        ? unit && (
            <InputGroupAddon align="inline-end" className="max-w-20">
              <span className="truncate">{unit}</span>
            </InputGroupAddon>
          )
        : unit}
      <NumberButton {...buttons} by={1} />
    </InputGroup>
  )
}
