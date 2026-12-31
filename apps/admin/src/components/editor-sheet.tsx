import { type FormEventHandler, type ReactNode, type RefObject, useEffect, useState } from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'

type Props = {
  title: string
  description?: string
  submitLabel: string
  dirty: boolean
  saving: boolean
  /** Lỗi chung, hiện ngay trên nút lưu. */
  notice?: ReactNode
  onSubmit: FormEventHandler<HTMLFormElement>
  onClose: () => void
  /** Các `FormSection`. */
  children: ReactNode
  /** Phần phụ. Máy tính: cột phải. Điện thoại: nối dưới, hoặc lên trước nếu `asideFirst`. */
  aside?: ReactNode
  asideFirst?: boolean
  /** Truyền vào thì có nút lưu rồi mở phiếu trống mới; đọc lúc lưu xong để biết người dùng bấm nút nào. */
  again?: RefObject<boolean>
}

/** Phiếu nhập bên phải. Đang gõ dở mà đóng thì hỏi lại. */
export function EditorSheet(props: Props) {
  const { dirty, saving, onClose, aside, asideFirst, again } = props
  const [confirming, setConfirming] = useState(false)
  function leave() {
    if (saving) return
    if (dirty) setConfirming(true)
    else onClose()
  }

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && leave()}>
        <SheetContent
          className={
            aside
              ? 'data-[side=right]:sm:max-w-xl data-[side=right]:lg:max-w-[min(62rem,calc(100vw-4rem))]'
              : 'data-[side=right]:sm:max-w-lg'
          }
        >
          <form noValidate onSubmit={props.onSubmit} className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="border-b px-5">
              <SheetTitle className="display pr-8 text-lg">{props.title}</SheetTitle>
              {props.description && <SheetDescription>{props.description}</SheetDescription>}
            </SheetHeader>
            <div className="flex-1 overflow-y-auto overscroll-contain bg-background p-3 sm:p-4">
              <div
                className={`grid grid-cols-1 items-start gap-3 sm:gap-4 ${aside ? 'lg:grid-cols-[minmax(0,1fr)_19rem]' : ''}`}
              >
                <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4">{props.children}</div>
                {aside && (
                  <div
                    className={`grid min-w-0 grid-cols-1 gap-3 sm:gap-4 lg:order-none ${asideFirst ? '-order-1' : ''}`}
                  >
                    {aside}
                  </div>
                )}
              </div>
            </div>
            <SheetFooter className="border-t px-5">
              {props.notice}
              <div className="flex gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  className="max-sm:hidden"
                  onClick={leave}
                >
                  Bỏ qua
                </Button>
                {again && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="max-sm:flex-1"
                    disabled={saving}
                    onClick={(e) => {
                      again.current = true
                      e.currentTarget.form?.requestSubmit()
                    }}
                  >
                    Lưu và thêm tiếp
                  </Button>
                )}
                <Button
                  type="submit"
                  size="lg"
                  onClick={() => {
                    if (again) again.current = false
                  }}
                  className="max-sm:flex-1 sm:min-w-36"
                  disabled={saving}
                  focusableWhenDisabled
                >
                  {saving && <Spinner />}
                  {props.submitLabel}
                </Button>
              </div>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirming}
        title="Bỏ phần đang nhập?"
        detail="Những gì vừa gõ chưa được lưu."
        stay="Nhập tiếp"
        go="Bỏ, không lưu"
        onStay={() => setConfirming(false)}
        onGo={onClose}
      />
    </>
  )
}
