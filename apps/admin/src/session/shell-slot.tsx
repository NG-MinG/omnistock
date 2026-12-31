import { createContext, type ReactNode, use } from 'react'
import { createPortal } from 'react-dom'

export const ShellSlot = createContext<HTMLElement | null>(null)

/**
 * Chỗ của đầu trang, nằm trên tấm nội dung. `null`: khung chưa gắn xong, chờ một nhịp;
 * `undefined`: không ở trong khung cửa hàng thì đầu trang đứng tại chỗ.
 */
export const HeaderSlot = createContext<HTMLElement | null | undefined>(undefined)

/** Đưa ô chọn cửa hàng lên cạnh tên cửa hàng, để đầu trang chỉ còn tên trang và việc. */
export function InShell({ children }: { children: ReactNode }) {
  const slot = use(ShellSlot)
  return slot && createPortal(children, slot)
}
