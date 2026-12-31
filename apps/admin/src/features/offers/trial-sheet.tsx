import type { Menu, ProgramView, StoreView } from '@/api/generated/api'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { draftOf, requestOf } from './formula'
import { FormulaTrial } from './formula-trial'

type Props = {
  program: ProgramView
  menu: Menu
  stores: StoreView[]
  store: StoreView
  onClose: () => void
}

/** Thử công thức đang chạy, không sửa gì. */
export function TrialSheet({ program, onClose, ...rest }: Props) {
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="border-b">
          <SheetTitle className="display pr-8">Khách được bao nhiêu điểm</SheetTitle>
        </SheetHeader>
        <div className="-mt-4 flex-1 overflow-y-auto overscroll-contain bg-background p-3 sm:p-4">
          <FormulaTrial
            {...rest}
            tiers={program.tiers.map((t) => t.name)}
            program={() => requestOf(draftOf(program), program.version)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
