import { useQueryClient } from '@tanstack/react-query'
import { type SubmitEvent, useState } from 'react'
import { type Item, putStorePrice, type StoreView } from '@/api/generated/api'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { errorText } from '@/lib/form'
import { formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'

type Props = { store: StoreView; item: Item; onClose: () => void }

export function StorePriceDialog({ store, item, onClose }: Props) {
  const queries = useQueryClient()
  const [amount, setAmount] = useState<number | null>(item.usualPrice)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function save(price: number | null) {
    setBusy(true)
    setProblem(undefined)
    try {
      await putStorePrice(store.id, item.id, { price })
      await queries.invalidateQueries()
      onClose()
    } catch (error) {
      setProblem(errorText(error))
      setBusy(false)
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    // Trống không được hiểu là "bỏ giá riêng": việc đó có nút riêng.
    if (amount === null) setProblem('Nhập giá')
    else void save(amount)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="pr-8">{item.name}</DialogTitle>
            <DialogDescription>
              Giá riêng chỉ áp dụng ở {store.name}. Giá chung là {formatVnd(item.sharedPrice)}.
            </DialogDescription>
          </DialogHeader>
          <LabeledField
            label={say('Giá ở cửa hàng này')}
            hint={
              item.schedule
                ? `Đang bán ${formatVnd(item.price)} vì lịch ${item.schedule}`
                : `Đang bán ${formatVnd(item.price)}`
            }
            error={problem}
          >
            {(c) => (
              <MoneyInput
                placeholder="Bỏ trống là theo giá chung"
                step={1000}
                {...c}
                value={amount}
                onChange={setAmount}
              />
            )}
          </LabeledField>
          <DialogFooter>
            {item.hasStorePrice && (
              <Button type="button" variant="secondary" disabled={busy} onClick={() => save(null)}>
                Dùng giá chung
              </Button>
            )}
            <Button type="submit" disabled={busy} focusableWhenDisabled>
              {amount === null ? 'Đặt giá riêng' : `Đặt giá riêng ${formatVnd(amount)}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
