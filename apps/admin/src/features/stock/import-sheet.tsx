import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import {
  getListStockQueryKey,
  listStock,
  putStockDocument,
  putStockItem,
  putSupplierBill,
  type StockLevelView,
  type StoreView,
} from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { Problem } from '@/components/problem'
import { Figures, TableRows, TableSource, WrongRows } from '@/components/table-import'
import { toast } from '@/components/ui/toast'
import { formatDay, formatVnd } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { sameKey } from '@/lib/table'
import { useSaving } from '@/lib/use-saving'
import { say } from '@/lib/wording'
import { type Opening, type Plan, planOf, SAMPLE } from './import'

/** Máy chủ nhận tối đa ngần này dòng một phiếu. */
const MAX_LINES = 200

/** Dán bảng, xem trước, tạo nguyên liệu còn thiếu rồi ghi tồn bằng phiếu nhập như phiếu lập tay. */
export function StockImportSheet(props: {
  store: StoreView
  items: StockLevelView[]
  onClose: () => void
}) {
  const { store, items, onClose } = props
  const queries = useQueryClient()
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [unread, setUnread] = useState<string>()
  // Đã bắt đầu ghi thì kế hoạch đứng yên: bấm lại là gửi đúng những gì đã gửi.
  const [started, setStarted] = useState(false)
  const [done, setDone] = useState(0)
  // Mã sinh một lần cho mỗi thứ, nên bấm lại sau khi đứt mạng không ghi hai lần.
  const ids = useRef(new Map<string, string>())
  const idOf = (key: string) => {
    const id = ids.current.get(key) ?? crypto.randomUUID()
    ids.current.set(key, id)
    return id
  }

  function read(source: string, stock = items) {
    setText(source)
    const result = planOf(source, stock)
    setPlan(typeof result === 'string' ? null : result)
    setUnread(typeof result === 'string' ? result : undefined)
    return result
  }

  async function add(openings: Opening[]) {
    const itemId = (o: Opening) => o.existingId ?? idOf(sameKey(o.name))
    for (const [i, o] of openings.entries()) {
      if (i < done) continue
      if (!o.existingId) {
        await putStockItem(itemId(o), {
          name: o.name,
          unit: o.unit,
          lowAt: o.lowAt,
          tracksExpiry: o.expiresOn !== null,
          active: true,
          photoId: null,
        })
      }
      setDone(i + 1)
    }
    const counted = openings.filter((o) => o.quantity > 0)
    // Ghi giá phải đủ mọi dòng của phiếu, nên hàng chưa biết giá nằm ở phiếu riêng.
    for (const priced of [true, false]) {
      const group = counted.filter((o) => (o.worth !== null) === priced)
      for (let i = 0; i < group.length; i += MAX_LINES) {
        const lines = group.slice(i, i + MAX_LINES)
        const slip = idOf(`phiếu ${priced} ${i}`)
        await putStockDocument(store.id, slip, {
          kind: 'RECEIPT',
          note: 'Tồn đầu kỳ',
          lines: lines.map((o) => ({
            stockItemId: itemId(o),
            quantity: o.quantity,
            expiresOn: o.expiresOn,
            lot: o.lot,
          })),
        })
        if (!priced) continue
        // Không có nhà cung cấp: chỉ thành giá vốn, không thành nợ.
        await putSupplierBill(store.id, slip, idOf(`giá ${i}`), {
          supplierId: null,
          replaces: null,
          lines: lines.map((o) => ({ stockItemId: itemId(o), amount: o.worth ?? 0 })),
        })
      }
    }
  }

  const { saving, problem, submit } = useSaving(async () => {
    setUnread(undefined)
    if (!plan) {
      read(text)
      return
    }
    if (plan.items.length === 0) {
      onClose()
      return
    }
    if (!started) {
      const latest = await queries.fetchQuery({
        queryKey: getListStockQueryKey(store.id),
        queryFn: () => listStock(store.id),
        staleTime: 0,
      })
      if (JSON.stringify(read(text, latest)) !== JSON.stringify(plan)) {
        return 'Kho vừa có thay đổi. Xem lại bảng mới rồi bấm lần nữa.'
      }
      setStarted(true)
    }
    await add(plan.items)
    toast.add({ type: 'success', title: say(`Đã ghi ${plan.items.length} nguyên liệu`) })
    onClose()
  })

  const count = plan?.items.length ?? 0
  const trouble = unread ?? (problem && started ? `${problem} Bấm lại, không bị trùng.` : problem)
  return (
    <EditorSheet
      title="Nhập tồn đầu kỳ"
      submitLabel={
        !plan
          ? 'Xem trước'
          : saving && started
            ? `Đã xong ${done}/${count}`
            : count > 0
              ? say(`${started ? 'Ghi tiếp' : 'Ghi'} ${count} nguyên liệu`)
              : 'Đóng'
      }
      dirty={!!text && (!plan || count > 0)}
      saving={saving}
      notice={trouble && <Problem>{trouble}</Problem>}
      onSubmit={submit}
      onClose={onClose}
    >
      {plan ? (
        <Preview plan={plan} onBack={saving || started ? undefined : () => setPlan(null)} />
      ) : (
        <TableSource
          hint="Cột: Tên, Đơn vị, Tồn. Thêm Nhắc khi còn dưới, Giá vốn, Hạn dùng nếu có."
          placeholder={'Thịt bò\tkg\t12,5\t2\t250.000\nBia lon\tlon\t240'}
          sample={{ name: 'ton-dau-ky-mau.csv', rows: SAMPLE }}
          text={text}
          onText={setText}
          onRead={read}
          onProblem={setUnread}
        />
      )}
    </EditorSheet>
  )
}

function Preview({ plan, onBack }: { plan: Plan; onBack: (() => void) | undefined }) {
  const { items, skipped, wrong } = plan
  const fresh = items.filter((i) => !i.existingId)
  return (
    <>
      <Figures
        of={[
          ['Sẽ ghi', items.length],
          ['Tạo mới', fresh.length],
          ['Giữ nguyên', skipped.length],
          ['Lỗi', wrong.length],
        ]}
      />
      <WrongRows rows={wrong} onBack={onBack} />
      {items.length > 0 && (
        <FormSection title="Tồn đầu kỳ">
          <ul className="-my-2 divide-y">
            {items.map((i) => (
              <li key={i.line} className="flex justify-between gap-4 py-2">
                <span className="min-w-0 break-words">
                  {i.name}
                  {i.lowAt > 0 && !i.existingId && (
                    <span className="block text-muted-foreground text-xs">
                      nhắc khi dưới {formatQuantity(i.lowAt, i.unit)}
                    </span>
                  )}
                  {i.expiresOn && (
                    <span className="block text-muted-foreground text-xs">
                      hạn {formatDay(i.expiresOn)}
                      {i.lot && `, lô ${i.lot}`}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right font-normal tabular-nums">
                  {formatQuantity(i.quantity, i.unit)}
                  {i.worth !== null && (
                    <span className="block font-normal text-muted-foreground text-xs">
                      {formatVnd(i.worth)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
      {skipped.length > 0 && (
        <FormSection title="Bỏ qua, giữ nguyên số cũ">
          <TableRows rows={skipped} />
        </FormSection>
      )}
    </>
  )
}
