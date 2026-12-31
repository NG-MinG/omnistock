// Phần 32: làm tròn tiền mặt (PAY-8). Số mong đợi tính tay.
import { check, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Bớt Lẻ')
const { as, ids, tables, owner, hire } = shop
const boss = as(owner)
const manager = as(await hire('MANAGER', 'quan-ly'))
const cashier = as(await hire('CASHIER', 'thu-ngan'))

const setUnit = (who: typeof boss, unit: number) => who('PUT', '/cash-rounding', { unit })
const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 500_000 }))
await must(boss('PUT', '/service-charge', { percent: 5 }))

/** 2 phở + 1 bia, giảm 10%, phí 5%: 141.750. */
const bill = async (table: string): Promise<string> => {
  const { orderId } = await must(cashier('PUT', `/sessions/${id()}`, { tableId: table }))
  const lines = [line(ids.pho, 2), line(ids.beer, 1)]
  await must(cashier('PUT', `/orders/${orderId}/rounds/${id()}`, { lines }))
  await must(
    boss('PUT', `/orders/${orderId}/discounts/${id()}`, {
      percent: 10,
      reason: 'REGULAR_CUSTOMER',
    }),
  )
  return orderId
}
const pay = (order: string, amount: number, roundedOff: number, tendered: number, key = id()) =>
  cashier('PUT', `/orders/${order}/payments/${key}`, { amount, roundedOff, tendered })
const money = async (order: string) => {
  const { total, due } = await must(cashier('GET', `/orders/${order}`))
  return [total, due]
}

check('Mặc định tắt', 0, (await must(cashier('GET', '/cash-rounding'))).unit)
check('Quản lý bật', '403', outcome(await setUnit(manager, 500)))
check('Mức 200', '400 VALIDATION_FAILED', outcome(await setUnit(boss, 200)))
const one = await bill(tables[0])
check(
  'Đang tắt mà gửi bớt 250',
  '409 ROUNDING_CHANGED',
  outcome(await pay(one, 141_750, 250, 141_500)),
)
await must(setUnit(boss, 500))
check('Tự bớt 750', '409 ROUNDING_CHANGED', outcome(await pay(one, 141_750, 750, 141_000)))
check('Đưa 141.499', '400 NOT_ENOUGH_CASH', outcome(await pay(one, 141_750, 250, 141_499)))
const first = id()
const paid = await must(pay(one, 141_750, 250, 150_000, first))
check('Khách đưa 150.000, thối 8.500', 8_500, paid.change)
check('Bấm lại: vẫn một lần thu', '200', outcome(await pay(one, 141_750, 250, 150_000, first)))
check('Bill vẫn 141.750 và đã đủ tiền', [141_750, 0], await money(one))

const two = await bill(tables[1])
await must(pay(two, 100_000, 0, 100_000))
check('Trả trước 100.000, phần đó không bớt', [141_750, 41_750], await money(two))
await must(pay(two, 41_750, 250, 41_500))
check('Trả nốt 41.500: đủ', [141_750, 0], await money(two))

// Hoàn hết bill một: đưa khách 141.500, không đưa cả 250 đã bớt.
const refund = id()
await must(
  cashier('PUT', `/payments/${first}/refunds/${refund}`, { amount: 141_750, reason: 'Món nguội' }),
)
const [waiting] = await must(manager('GET', '/cash-approvals'))
check('Quản lý thấy tiền sẽ ra két', 141_500, waiting.amount)
await must(manager('PUT', `/refunds/${refund}/decision`, { approve: true }))

// 500.000 + 141.500 + 141.500 − 141.500
const closed = await must(cashier('PUT', `/shifts/${shift}/count`, { countedCash: 641_500 }))
check(
  'Ca phải có 641.500, đếm đúng thì khớp',
  [641_500, 0],
  [closed.result.expected, closed.result.difference],
)
check('Đã bớt lẻ trong ca: chỉ còn bill hai', 250, closed.result.roundedOff)
finish()
