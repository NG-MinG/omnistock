import { type ChangeEvent, type FocusEvent, type KeyboardEvent, useState } from 'react'

type Props = {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  /** Đợi gõ xong (rời ô hoặc Enter) mới báo, cho nơi mỗi lần đổi là đổi nhiều thứ. */
  lazy?: boolean | undefined
}

/**
 * Số nằm giữa hai nút − + mà vẫn gõ được. Đang xóa trống hoặc gõ số chưa hợp lệ thì giữ nguyên chữ
 * trên màn, chưa đổi số lượng; rời ô mà vẫn trống thì về số cũ. Quá mức thì về mức cao nhất.
 */
export function useTypedCount({ value, min, max, onChange, lazy = false }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (text: string) => {
    setDraft(null)
    const next = Math.min(max, Number(text))
    if (text !== '' && next >= min && next !== value) onChange(next)
  }
  return {
    value: draft ?? String(value),
    inputMode: 'numeric' as const,
    autoComplete: 'off',
    placeholder: '0',
    onFocus: (e: FocusEvent<HTMLInputElement>) => e.target.select(),
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const text = e.target.value.replace(/\D/g, '').slice(0, 9)
      if (lazy || text === '' || Number(text) < min) setDraft(text)
      else commit(text)
    },
    onBlur: () => draft !== null && commit(draft),
    // Enter ở đây là "gõ xong", không phải gửi cả phiếu.
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      e.currentTarget.blur()
    },
  }
}
