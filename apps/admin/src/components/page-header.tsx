import { ArrowLeft } from 'lucide-react'
import { type ReactNode, use } from 'react'
import { createPortal } from 'react-dom'
import { InfoHint } from '@/components/info-hint'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import { Breadcrumbs, type Crumb, usePlace } from '@/session/breadcrumbs'
import { HeaderSlot } from '@/session/shell-slot'

type Props = {
  title: string
  /** Dữ kiện cần thấy ngay. Đừng nhắc lại thứ đã có ngay bên dưới. */
  detail?: ReactNode
  /** Lời giải thích chỉ cần đọc một lần: nằm sau nút "i". */
  hint?: string
  /** Chặng ở giữa mục trên thanh bên và trang này, cho đường dẫn ở đầu trang. */
  between?: Crumb[]
  back?: { label: string; onClick: () => void }
  /** Một nút chính, tối đa một nút phụ, còn lại trong `MoreMenu`. Không xuống hàng. */
  action?: ReactNode
}

/** Tên trang và việc chính, đứng trên tấm nội dung. */
export function PageHeader({ title, detail, hint, between, back, action }: Props) {
  const slot = use(HeaderSlot)
  // Đứng ngay ở một mục thì tab của khu đã ghi tên: đầu trang chỉ còn nút, nằm cùng hàng với tab.
  const flat = usePlace({ title, between })?.top && !back && !detail
  const header = (
    <header
      data-flat={flat || undefined}
      className="bleed pad py-2 max-md:border-b max-md:bg-card md:py-2.5"
    >
      <Breadcrumbs title={title} between={between} />
      <div className="flex items-start gap-2 md:gap-3">
        {back && (
          <Tip label={back.label}>
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2.5 text-muted-foreground md:mt-0.5"
              aria-label={back.label}
              onClick={back.onClick}
            >
              <ArrowLeft aria-hidden />
            </Button>
          </Tip>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex min-h-11 items-center gap-1 md:min-h-10">
            <h1
              className={`display line-clamp-2 min-w-0 break-words text-lg md:text-2xl ${flat ? 'md:group-has-[.tabs]/main:sr-only' : ''}`}
            >
              {title}
            </h1>
            {hint && <InfoHint label={`Giải thích trang ${title}`}>{hint}</InfoHint>}
          </div>
          {detail && <div className="-mt-1 text-muted-foreground">{detail}</div>}
        </div>
        {action && (
          <div className="flex min-h-11 shrink-0 items-center gap-2 md:min-h-10">{action}</div>
        )}
      </div>
    </header>
  )
  return slot === undefined ? header : slot && createPortal(header, slot)
}
