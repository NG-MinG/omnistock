import { Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** Lời giải thích chỉ cần đọc một lần: nằm sau nút "i". */
export function InfoHint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring aria-expanded:text-primary pointer-coarse:size-11"
      >
        <Info aria-hidden className="size-4.5" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={label}
        className="w-80 text-pretty rounded-tile p-4"
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}
