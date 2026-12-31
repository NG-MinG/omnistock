import { Clock, MessageSquareText, TriangleAlert, UserCheck } from 'lucide-react'
import {
  type LossAmount,
  type LostItem,
  type PersonLoss,
  type Standout,
  type StockDocumentView,
  type StoreView,
  useListStockLossDocuments,
} from '@/api/generated/api'
import { FoodTile } from '@/components/food-tile'
import { IconTile } from '@/components/icon-tile'
import { ItemName } from '@/components/item-name'
import { Meta } from '@/components/meta'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime, formatVnd } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { DocumentPhoto } from './document-photo'
import { ISSUE_REASONS, REASON_ICON } from './labels'

export type Span = { from: string; to: string }

/** Còn hàng chưa ghi giá thì số thật cao hơn, không để người xem tưởng là đủ. */
export const lossText = ({ amount, unpriced }: LossAmount) =>
  amount == null ? 'Chưa có giá' : unpriced ? `Trên ${formatVnd(amount)}` : formatVnd(amount)

const standoutText = (s: Standout) =>
  `Gấp ${s.times} lần ${s.reason === 'ABOVE_OTHERS' ? 'người khác' : 'kỳ trước'}`

export const Flag = ({ person }: { person: PersonLoss }) =>
  person.standout ? (
    <StatusPill tone="attention" icon={TriangleAlert}>
      {standoutText(person.standout)}
    </StatusPill>
  ) : null

type Props = { store: StoreView; span: Span; person: PersonLoss; onClose: () => void }

/** Máy chủ trả nhiều nhất chừng này phiếu, mới nhất trước. */
const MOST_SLIPS = 100

/** Từng phiếu tạo nên con số, để xem trước khi hỏi người đó. */
export function LossSheet({ store, span, person, onClose }: Props) {
  const slips = useListStockLossDocuments(store.id, person.userId, span)
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="border-b">
          <SheetTitle className="break-words pr-8">{person.name}</SheetTitle>
          <p className="display text-2xl tabular-nums">{lossText(person.cost)}</p>
          {person.standout && (
            <p className="flex flex-wrap items-center gap-2 text-muted-foreground tabular-nums">
              <Flag person={person} />
              {person.standout.reason === 'ABOVE_OTHERS' ? 'Mức chung' : 'Kỳ trước'}{' '}
              {formatVnd(person.standout.usual)}
            </p>
          )}
        </SheetHeader>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
        <div tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain px-4 outline-none">
          <h3 className="pb-1 font-medium">Hàng đã khai</h3>
          <ul className="divide-y">
            {person.items.map((i) => (
              <Item key={i.stockItemId} item={i} />
            ))}
          </ul>
          <h3 className="pt-5 pb-1 font-medium">Phiếu</h3>
          {slips.isPending && <LoadingPage shape="rows" />}
          {slips.isError && !slips.data && (
            <LoadError error={slips.error} retry={() => void slips.refetch()} />
          )}
          <ul aria-label="Phiếu" className="divide-y">
            {slips.data?.map((d) => (
              <Slip key={d.id} store={store} slip={d} />
            ))}
          </ul>
          {slips.data?.length === MOST_SLIPS && (
            <p className="py-3 text-muted-foreground">Chỉ hiện {MOST_SLIPS} phiếu mới nhất.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

const Item = ({ item: i }: { item: LostItem }) => (
  <li className="flex items-center gap-3 py-2">
    <FoodTile kind="stock" size="sm" name={i.name} photoId={i.photoId} />
    <span className="min-w-0 flex-1">
      <ItemName name={i.name} />
      <span className="block text-muted-foreground text-xs tabular-nums">
        {formatQuantity(i.quantity, i.unit)}
      </span>
    </span>
    <span className="shrink-0 font-medium tabular-nums">{lossText(i.cost)}</span>
  </li>
)

function Slip({ store, slip: d }: { store: StoreView; slip: StockDocumentView }) {
  const reason = d.reason ?? 'OTHER'
  return (
    <li className="flex gap-3 py-3">
      <IconTile icon={REASON_ICON[reason]} />
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="break-words">
          <span className="font-medium">{ISSUE_REASONS[reason]}</span>{' '}
          {d.lines.map((l) => `${l.name} ${formatQuantity(l.quantity, l.unit)}`).join(', ')}
        </p>
        <p className="flex flex-wrap gap-x-3 text-muted-foreground text-xs">
          <Meta icon={Clock} label="Lập lúc">
            {formatDateTime(d.createdAt)}
          </Meta>
          {d.decidedBy && (
            <Meta icon={UserCheck} label="Người duyệt">
              {d.decidedBy}
            </Meta>
          )}
        </p>
        {d.note && (
          <Meta icon={MessageSquareText} label="Ghi chú">
            {d.note}
          </Meta>
        )}
        <DocumentPhoto storeId={store.id} document={d} />
      </div>
    </li>
  )
}
