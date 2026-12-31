import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, type SubmitEvent, useRef, useState } from 'react'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldGroup } from '@/components/ui/field'
import { errorText } from '@/lib/form'

type Props = {
  title: string
  description?: ReactNode
  /** Ghi đúng việc và số tiền, không phải "Đồng ý". */
  submitLabel: string
  /** Trả về một câu nếu nhập chưa đúng; ném lỗi nếu máy chủ từ chối. */
  onSubmit: () => Promise<string | undefined>
  onClose: () => void
  /** Chỉ khi đã ghi xong, không gọi khi người dùng bỏ qua. */
  onDone?: (() => void) | undefined
  children?: ReactNode
}

/** Hộp hỏi một, hai điều rồi ghi. Hỏng thì giữ chữ đang nhập để bấm lại. */
export function ActionDialog(props: Props) {
  const queries = useQueryClient()
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      const invalid = await props.onSubmit()
      if (invalid) setProblem(invalid)
      else {
        props.onClose()
        props.onDone?.()
      }
    } catch (error) {
      setProblem(errorText(error))
    } finally {
      running.current = false
      setBusy(false)
      void queries.invalidateQueries()
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && props.onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="display pr-8 text-lg leading-snug">{props.title}</DialogTitle>
            {props.description && <DialogDescription>{props.description}</DialogDescription>}
          </DialogHeader>
          {props.children && <FieldGroup>{props.children}</FieldGroup>}
          {problem && <Problem>{problem}</Problem>}
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={busy} onClick={props.onClose}>
              Bỏ qua
            </Button>
            <Button type="submit" disabled={busy} focusableWhenDisabled>
              {props.submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
