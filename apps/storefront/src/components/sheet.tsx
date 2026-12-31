import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  /** Ảnh sát mép trên, tiêu đề nằm dưới ảnh. */
  hero?: ReactNode
  /** Phần đứng yên ở đáy: tổng tiền và nút chốt. */
  footer: ReactNode
}

/** Hộp trượt từ dưới lên. Dùng <dialog> có sẵn nên tiêu điểm và phím Esc do trình duyệt lo. */
export function Sheet({ title, onClose, children, hero, footer }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // Nội dung phủ kín hộp, nên chạm trúng chính <dialog> nghĩa là chạm nền tối.
    const onBackdrop = (e: MouseEvent) => {
      if (e.target === dialog) close.current()
    }
    dialog.addEventListener('click', onBackdrop)
    return () => {
      dialog.removeEventListener('click', onBackdrop)
      dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <button
        type="button"
        aria-label="Đóng"
        onClick={onClose}
        className={`absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-full ${hero ? 'bg-card lift-2' : 'bg-secondary'}`}
      >
        <X aria-hidden className="size-5" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {hero}
        <div className="p-4">
          <h2 id={id} className={`display text-2xl ${hero ? '' : 'pr-14'}`}>
            {title}
          </h2>
          {children}
        </div>
      </div>
      {footer && (
        <div className="grid gap-3 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {footer}
        </div>
      )}
    </dialog>
  )
}
