import { TriangleAlert } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

type Question = {
  /** Câu hỏi, nêu đúng việc sắp mất. */
  title: string
  detail: ReactNode
  /** Nút giữ nguyên và nút làm: nói rõ việc, không phải "Có", "Không". */
  stay: string
  go: string
}

type Props = Question & {
  open?: boolean
  busy?: boolean
  onStay: () => void
  onGo: () => void
  children?: ReactNode
}

/** Hỏi lại trước việc làm mất dữ liệu hay mất quyền. Có ô phải nhập thì dùng `ActionDialog`. */
export function ConfirmDialog({ open = true, busy = false, ...props }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !busy && props.onStay()}>
      <AlertDialogContent>
        <AlertDialogHeader className="sm:grid-cols-[auto_minmax(0,1fr)]">
          <AlertDialogMedia className="rounded-lg bg-warn text-warn-ink">
            <TriangleAlert aria-hidden />
          </AlertDialogMedia>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.detail}</AlertDialogDescription>
        </AlertDialogHeader>
        {props.children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{props.stay}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={props.onGo}>
            {props.go}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

type Asked = Question & { answer: (go: boolean) => void }
let show: ((asked: Asked) => void) | undefined

/** Hỏi từ chỗ không vẽ được giao diện, như lúc router sắp rời màn. Không có chỗ hiện thì coi như ở lại. */
export const confirmFirst = (question: Question) =>
  new Promise<boolean>((answer) => {
    if (show) show({ ...question, answer })
    else answer(false)
  })

/** Đặt một lần ở gốc ứng dụng, để hiện câu hỏi của `confirmFirst`. */
export function ConfirmHost() {
  const [asked, setAsked] = useState<Asked>()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    show = (next) => {
      setAsked((old) => {
        old?.answer(false) // đã trả lời rồi thì lần này không có tác dụng
        return next
      })
      setOpen(true)
    }
    return () => {
      show = undefined
    }
  }, [])
  if (!asked) return null
  const reply = (go: boolean) => {
    setOpen(false)
    asked.answer(go)
  }
  return (
    <ConfirmDialog
      title={asked.title}
      detail={asked.detail}
      stay={asked.stay}
      go={asked.go}
      open={open}
      onStay={() => reply(false)}
      onGo={() => reply(true)}
    />
  )
}
