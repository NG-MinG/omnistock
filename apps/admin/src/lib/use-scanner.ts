import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

/** Máy quét gõ nhanh hơn người nhiều; chậm hơn mức này là người đang gõ. */
const FASTEST_TYPING = 60
const SHORTEST = 3

/** Bộ gõ tiếng Việt giấu phím thật sau "Process"; lấy lại theo vị trí phím. */
function charOf(e: KeyboardEvent): string | undefined {
  if (e.key.length === 1) return e.key
  if (e.key !== 'Process') return undefined
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1]
  return digit ?? (e.shiftKey ? letter : letter?.toLowerCase())
}

/**
 * Máy quét mã vạch là một bàn phím: gõ cả mã thật nhanh rồi Enter. Bắt chuỗi đó dù con trỏ đang ở
 * đâu, và trả ô đang gõ về như trước khi quét.
 *
 * `ready` là đã có bảng mã để dò. Chưa có thì giữ mã lại, và chỉ giao khi không có lượt quét nào
 * đang dở: giao giữa chừng thì lúc trả ô về như trước sẽ xóa mất số vừa cộng.
 */
export function useScanner(onCode: (code: string) => void, ready = true) {
  const latest = useRef({ onCode, ready })
  const lastKey = useRef(Number.NEGATIVE_INFINITY)
  const held = useRef<string[]>([])
  useEffect(() => {
    latest.current = { onCode, ready }
  })
  useEffect(() => {
    if (!ready) return
    let timer: ReturnType<typeof setTimeout>
    const deliver = () => {
      if (performance.now() - lastKey.current <= FASTEST_TYPING) {
        timer = setTimeout(deliver, FASTEST_TYPING)
        return
      }
      // Vẽ xong ngay: phím kế tiếp phải ghi nhớ được số vừa cộng.
      flushSync(() => {
        for (const code of held.current.splice(0)) latest.current.onCode(code)
      })
    }
    timer = setTimeout(deliver)
    return () => clearTimeout(timer)
  }, [ready])
  useEffect(() => {
    let code = ''
    let last = Number.NEGATIVE_INFINITY
    let field: { input: HTMLInputElement | HTMLTextAreaElement; before: string } | undefined

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const slow = e.timeStamp - last > FASTEST_TYPING
      if (e.key === 'Enter') {
        if (!slow && code.length >= SHORTEST) {
          e.preventDefault()
          e.stopPropagation()
          if (field) restore(field.input, field.before)
          held.current.push(code)
          if (latest.current.ready) {
            for (const next of held.current.splice(0)) latest.current.onCode(next)
          }
        }
        // Lượt sau bắt đầu lại từ đầu, kể cả khi hai mã được quét sát nhau.
        code = ''
        field = undefined
        last = Number.NEGATIVE_INFINITY
        lastKey.current = last
        return
      }
      const char = charOf(e)
      if (!char) return
      if (slow) {
        code = ''
        const at = e.target
        field =
          at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement
            ? { input: at, before: at.value }
            : undefined
      }
      code += char
      last = e.timeStamp
      lastKey.current = performance.now()
    }

    // Bắt trước mọi nơi khác, để Enter của máy quét không bấm nút hay gửi phiếu.
    addEventListener('keydown', onKeyDown, { capture: true })
    return () => removeEventListener('keydown', onKeyDown, { capture: true })
  }, [])
}

/** Đặt qua hàm gốc của trình duyệt thì React mới biết giá trị vừa đổi. */
function restore(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  if (input.value === value) return
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
