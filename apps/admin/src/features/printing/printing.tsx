import { useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { getListPrintTemplatesQueryOptions, putPrint, type StoreView } from '@/api/generated/api'
import { useAction } from '@/lib/use-action'
import type { PrintKind } from './labels'
import { type Look, type Printed, SlipPaper } from './slip'

type Job = {
  store: StoreView
  kind: PrintKind
  documentId: string
  /** Khu bếp. */
  part?: string | undefined
  /** Nội dung lấy ngay lúc in, để tiền trên giấy là số mới nhất của máy chủ. */
  body: () => ReactNode | Promise<ReactNode>
}
type Shown = { store: StoreView; look: Look; printed: Printed; trial?: boolean; body: ReactNode }

type Printing = {
  print: (job: Job) => Promise<boolean>
  /** In thử: không ghi sổ, phiếu có chữ IN THỬ. */
  tryOut: (slip: Omit<Shown, 'trial'>) => Promise<void>
  busy: boolean
}
const PrintingContext = createContext<Printing | null>(null)

export function usePrinting(): Printing {
  const printing = useContext(PrintingContext)
  if (!printing) throw new Error('Nút in phải nằm trong một quán')
  return printing
}

/**
 * Nơi duy nhất mở hộp in của phiếu: ghi sổ xong mới in (docs/specs/PRN-1, quy tắc 3). Tờ phiếu chỉ
 * có mặt lúc đang in, nên tự bấm in của trình duyệt không ra nội dung phiếu.
 */
export function PrintingProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient()
  const { run, busy } = useAction()
  const [shown, setShown] = useState<Shown | null>(null)
  const room = useRef<HTMLDivElement>(null)
  // Mất mạng giữa chừng thì bấm lại dùng đúng mã cũ, để không thành hai dòng sổ.
  const unsent = useRef(new Map<string, string>())

  useEffect(() => {
    const clear = () => setShown(null)
    addEventListener('afterprint', clear)
    return () => removeEventListener('afterprint', clear)
  }, [])

  async function show(slip: Shown) {
    flushSync(() => setShown(slip))
    const images = [...(room.current?.querySelectorAll('img') ?? [])]
    await Promise.all(images.map((i) => i.decode().catch(() => undefined)))
    if (slip.look.paper === 'MM58' || slip.look.paper === 'MM80') fitRoll(room.current, slip.look)
    window.print()
  }

  const print = ({ store, kind, documentId, part, body }: Job) =>
    run('Chưa in được', async () => {
      const [templates, content] = await Promise.all([
        queries.fetchQuery(getListPrintTemplatesQueryOptions(store.id)),
        body(),
      ])
      const look = templates.find((t) => t.kind === kind)
      if (!look) throw new Error(`Thiếu mẫu in ${kind}`)
      const key = [store.id, kind, documentId, part].join()
      const id = unsent.current.get(key) ?? crypto.randomUUID()
      unsent.current.set(key, id)
      const printed = await putPrint(store.id, id, { kind, documentId, part: part ?? null })
      unsent.current.delete(key)
      await show({ store, look, printed, body: content })
    })

  return (
    <PrintingContext value={{ print, tryOut: (slip) => show({ ...slip, trial: true }), busy }}>
      {children}
      {shown &&
        createPortal(
          <div ref={room} className="slip-room" aria-hidden>
            <SlipPaper
              store={shown.store}
              look={shown.look}
              printed={shown.printed}
              trial={shown.trial}
            >
              {shown.body}
            </SlipPaper>
          </div>,
          document.body,
        )}
    </PrintingContext>
  )
}

const MM = 96 / 25.4
let roll: CSSStyleSheet | undefined

/** Giấy cuộn: trang dài đúng bằng phiếu, để máy không cắt giữa chừng hay nhả giấy trắng. */
function fitRoll(room: HTMLElement | null, { paper }: Look) {
  const slip = room?.firstElementChild
  if (!slip) return
  if (!roll) {
    roll = new CSSStyleSheet()
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, roll]
  }
  const height = Math.ceil(slip.getBoundingClientRect().height / MM) + 2
  const width = paper === 'MM58' ? 58 : 80
  roll.replaceSync(`@page slip-roll { size: ${width}mm ${height}mm; margin: 0 }`)
}
