import { type ComponentProps, useRef } from 'react'
import { arrowKeys, NumberButton } from '@/components/number-buttons'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { formatDigits, formatVnd, parseVnd } from '@/lib/format'

type Props = Omit<
  ComponentProps<typeof InputGroupInput>,
  'value' | 'onChange' | 'type' | 'step' | 'ref'
> & {
  value: number | null | undefined
  onChange: (amount: number | null) => void
  /** Có thì thêm hai nút tăng giảm. Dùng cho giá, mức; không dùng cho tiền phải đếm. */
  step?: number
  /** Đổi khi đếm thứ khác tiền, như điểm. */
  unit?: string
  ref?: (el: HTMLInputElement | null) => void
}

const MOST = 999_999_999_999

/** Tự chấm hàng nghìn; giá trị giữ là số nguyên đồng, trống là null chứ không phải 0. */
export function MoneyInput({ value, onChange, step, unit = '₫', ref, ...props }: Props) {
  const input = useRef<HTMLInputElement | null>(null)
  const buttons = step
    ? {
        input,
        what: formatVnd(step),
        disabled: props.disabled,
        hideWhen: '@max-[13rem]:hidden' as const,
        next: (text: string, by: 1 | -1) =>
          String(Math.min(MOST, Math.max(0, (parseVnd(text) ?? 0) + by * step))),
      }
    : undefined
  return (
    <InputGroup className="@container">
      {buttons && <NumberButton {...buttons} by={-1} />}
      <InputGroupInput
        placeholder="Nhập số tiền"
        {...(buttons && { onKeyDown: arrowKeys(buttons) })}
        {...props}
        ref={(el) => {
          input.current = el
          ref?.(el)
        }}
        inputMode="numeric"
        autoComplete="off"
        className="min-w-0 text-right tabular-nums"
        value={value == null ? '' : formatDigits(value)}
        onChange={(e) => {
          if (e.target.value.replace(/\D/g, '').length <= 12) onChange(parseVnd(e.target.value))
        }}
      />
      <InputGroupAddon align="inline-end" aria-hidden>
        {unit}
      </InputGroupAddon>
      {buttons && <NumberButton {...buttons} by={1} />}
    </InputGroup>
  )
}
