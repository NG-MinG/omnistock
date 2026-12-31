import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

type Props = {
  icon: LucideIcon
  title: string
  /** Một câu: có gì ở đây khi hết trống. */
  detail?: ReactNode
  action?: ReactNode
}

/** Danh sách chưa có gì: nói vì sao và cho nút bắt đầu. */
export function EmptyState({ icon: Icon, title, detail, action }: Props) {
  return (
    <Empty className="flex-none py-14">
      <EmptyHeader>
        <EmptyMedia className="grid size-14 place-items-center rounded-tile bg-tint text-primary">
          <Icon aria-hidden className="size-7" />
        </EmptyMedia>
        <EmptyTitle className="font-medium text-sm">{title}</EmptyTitle>
        {detail && <EmptyDescription>{detail}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}
