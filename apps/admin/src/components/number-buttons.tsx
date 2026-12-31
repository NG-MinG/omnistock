import { Minus, Plus } from 'lucide-react'
import type { KeyboardEvent, RefObject } from 'react'
import { Button } from '@/components/ui/button'

/** Gõ hộ người dùng, nên ô nào cũng dùng được: tự giữ giá trị hay do form giữ. */
export function typeInto(input: HTMLInputElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

type Props = {
  input: RefObject<HTMLInputElement | null>
  /** Số mới sau khi tăng (1) hoặc giảm (-1); `null` là đã chạm mức. */
  next: (current: string, by: 1 | -1) => string | null
  /** Mỗi lần bấm là bao nhiêu: "1", "1.000 ₫". Không nhắc lại tên ô, vì hai nút nằm ngay trong ô. */
  what: string
  disabled?: boolean | undefined
  /** Ô hẹp hơn mức này thì ẩn hai nút: chỗ gõ và con số quan trọng hơn. */
  hideWhen: '@max-[8rem]:hidden' | '@max-[10rem]:hidden' | '@max-[13rem]:hidden'
}

const move = ({ input, next }: Props, by: 1 | -1) => {
  const el = input.current
  if (!el || el.disabled || el.readOnly) return
  const text = next(el.value, by)
  if (text !== null) typeInto(el, text)
}

/** Mũi tên lên xuống làm cùng việc, nên hai nút không chiếm thêm chỗ khi đi bằng phím Tab. */
export const arrowKeys = (props: Props) => (e: KeyboardEvent) => {
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
  e.preventDefault()
  move(props, e.key === 'ArrowUp' ? 1 : -1)
}

export function NumberButton({ by, ...props }: Props & { by: 1 | -1 }) {
  const Icon = by === 1 ? Plus : Minus
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      tabIndex={-1}
      aria-label={`${by === 1 ? 'Tăng' : 'Giảm'} ${props.what}`}
      disabled={!!props.disabled}
      className={`${props.hideWhen} h-full w-9 shrink-0 rounded-none border-border bg-muted text-primary pointer-coarse:w-11 ${by === 1 ? 'order-last rounded-r-[inherit] border-l' : 'order-first rounded-l-[inherit] border-r'}`}
      onClick={() => move(props, by)}
    >
      <Icon aria-hidden />
    </Button>
  )
}
