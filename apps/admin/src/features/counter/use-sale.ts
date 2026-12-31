import {
  addToCart,
  type CartLine,
  changeQuantity,
  lineAmount,
  MOST_GOODS,
  replaceLine,
  toRound,
  workedBy,
} from '@omnistock/shared/cart'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import {
  type CustomerMatch,
  type Item,
  putChannelPayment,
  putCounterSale,
  putCounterSaleHandedOver,
  putPayment,
  type QuoteView,
  type StoreMenu,
  type StoreView,
  useGetCashRounding,
  useListActivePriceGroups,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { tracksSerials } from '@/features/selling/labels'
import { AT_SHOP, menuOn, type Source, sourceBody, sourceProblem } from '@/features/selling/source'
import { repriced } from '@/features/selling/wholesale'
import { isMarketplace } from '@/lib/channels'
import { errorText } from '@/lib/form'
import { formatVnd } from '@/lib/format'
import { roundOff } from '@/lib/rounding'

/** `change` trống: sàn thu hộ, quầy không cầm tiền. */
export type Finished = {
  orderId: string
  label: string
  total: number
  change?: number
  /** Có máy cần ghi serial vào đơn. */
  tracked: boolean
}

/** Mã đơn và mã lần thu sinh một lần cho mỗi khách, nên bấm lại không tạo đơn hay thu hai lần. */
const newIds = () => ({ sale: crypto.randomUUID(), payment: crypto.randomUUID() })

/** Còn giao thêm được bao nhiêu. Hàng ngoài báo giá thì không giới hạn. */
function roomFor(cart: CartLine[], quote: QuoteView | null, itemId: string): number {
  const line = quote?.lines.find((l) => l.itemId === itemId)
  if (!line) return Number.POSITIVE_INFINITY
  const taken = cart.filter((l) => l.item.id === itemId).reduce((sum, l) => sum + l.quantity, 0)
  return line.quantity - line.delivered - taken
}

/** Hàng trong báo giá lấy đúng giá đã hứa, kể cả khi lúc này đang rẻ hơn (docs/specs/ORD-9). */
function promised(cart: CartLine[], quote: QuoteView | null): CartLine[] {
  if (!quote) return cart
  const prices = new Map(quote.lines.map((l) => [l.itemId, l.price]))
  return cart.map((line) => {
    const price = prices.get(line.item.id)
    if (price === undefined) return line
    const { group: _, wholesale: __, ...rest } = line
    return { ...rest, quoted: true, item: { ...line.item, price } }
  })
}

const buyerOf = (quote: QuoteView): CustomerMatch | null =>
  quote.customerId && quote.customerName
    ? {
        id: quote.customerId,
        name: quote.customerName,
        debt: 0,
        creditLeft: 0,
        overdue: false,
        priceGroupId: quote.priceGroupId ?? null,
      }
    : null

/**
 * Một lượt bán ở quầy: tạo đơn, thu tiền, giao hàng. Đứt giữa chừng thì bấm lại là làm tiếp từ chỗ
 * dở, vì cả ba lệnh gửi lại đều không sinh thêm gì.
 */
export function useSale(store: StoreView, menu: StoreMenu | undefined) {
  const queries = useQueryClient()
  const ids = useRef(newIds())
  const running = useRef(false)
  const [picked, setCart] = useState<CartLine[]>([])
  const [source, setSource] = useState(AT_SHOP)
  const [buyer, setBuyer] = useState<CustomerMatch | null>(null)
  /** Đang giao một chuyến của báo giá này. */
  const [quote, setQuote] = useState<QuoteView | null>(null)
  /** Tính tiền cho lịch hẹn này; máy chủ chỉ nhận một đơn cho mỗi lịch. */
  const [appointment, setAppointment] = useState<string>()
  const groups = useListActivePriceGroups()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()
  /** Đơn đã, hoặc có thể đã, nằm trên máy chủ: đổi hàng lúc này sẽ lệch với đơn đó. */
  const [locked, setLocked] = useState(false)
  /** Tổng máy chủ tính, khi khác tổng đang hiện. */
  const [corrected, setCorrected] = useState<number>()
  const [finished, setFinished] = useState<Finished | null>(null)
  const market = isMarketplace(source.channel)
  const group = market ? undefined : groups.data?.find((g) => g.id === buyer?.priceGroupId)
  const cart = promised(
    menu ? repriced(picked, menuOn(menu, source.channel), source.channel, group) : picked,
    quote,
  )
  const total = corrected ?? cart.reduce((sum, l) => sum + lineAmount(l), 0)
  const unit = useGetCashRounding(store.id).data?.unit ?? 0
  // Sàn trả đủ từng đồng; chỉ tiền mặt mới bớt lẻ.
  const off = market ? 0 : roundOff(total, unit)
  /** Số tiền thu lần này. */
  const cash = total - off

  function reset() {
    ids.current = newIds()
    setCart([])
    setProblem(undefined)
    setLocked(false)
    setCorrected(undefined)
    setFinished(null)
    setBuyer(null)
    setQuote(null)
    setAppointment(undefined)
    // Ghi một loạt đơn sàn thì giữ sàn đó: mã đơn bắt buộc nên không nhầm sang khách tại quầy.
    setSource((now) =>
      isMarketplace(now.channel) ? { ...AT_SHOP, channel: now.channel } : AT_SHOP,
    )
  }

  /** Trả về lý do nếu không thêm được. */
  function add(item: Item, measured?: number, workerId?: string): string | undefined {
    if (locked && !finished) return 'Đơn này đang thu dở. Thu xong, hoặc để sau, rồi quét tiếp.'
    if (finished) reset()
    else if (roomFor(picked, quote, item.id) < 1) return `Đã đủ ${item.name} của báo giá`
    setProblem(undefined)
    const line = {
      item,
      options: [],
      quantity: 1,
      note: '',
      ...(measured && { measured }),
      ...(workerId && item.service && { workerId }),
    }
    setCart((now) => addToCart(now, line, MOST_GOODS))
    return undefined
  }

  /** Chạy từng bước; hỏng ở đâu thì nói ở đó và giữ nguyên để bấm lại. */
  async function attempt(work: () => Promise<string | undefined>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      setProblem(await work())
    } catch (error) {
      setProblem(errorText(error))
    } finally {
      running.current = false
      setBusy(false)
      void queries.invalidateQueries()
    }
  }

  async function create() {
    try {
      const order = await putCounterSale(store.id, ids.current.sale, {
        lines: toRound(cart),
        ...sourceBody(source),
        customerId: market ? null : (buyer?.id ?? null),
        quoteId: quote?.id ?? null,
        appointmentId: appointment ?? null,
      })
      setLocked(true)
      return order
    } catch (error) {
      // Máy chủ từ chối thì chưa có đơn. Mất mạng thì không rõ, nên phải coi như đã có.
      const refused = error instanceof ApiError && error.status >= 400 && error.status < 500
      if (!refused) setLocked(true)
      throw error
    }
  }

  const collect = (given: number | null) =>
    attempt(async () => {
      const invalid = sourceProblem(source)
      if (invalid) return invalid
      if (!market && given !== null && given < cash) return 'Khách đưa chưa đủ'
      const order = await create()
      if (order.status === 'OPEN' && order.total !== total) {
        setCorrected(order.total)
        return `Giá vừa đổi, tổng mới là ${formatVnd(order.total)}. Báo khách rồi bấm thu lại.`
      }
      if (order.due > 0 && market) {
        await putChannelPayment(store.id, order.id, ids.current.payment, { amount: order.due })
      } else if (order.due > 0) {
        const roundedOff = roundOff(order.due, unit)
        await putPayment(store.id, order.id, ids.current.payment, {
          amount: order.due,
          roundedOff,
          tendered: given ?? order.due - roundedOff,
        })
      }
      await putCounterSaleHandedOver(store.id, order.id)
      setFinished({
        orderId: order.id,
        label: order.label,
        total: cash,
        tracked: tracksSerials(order),
        ...(!market && { change: (given ?? cash) - cash }),
      })
      return undefined
    })

  /** Ghi đơn mà chưa thu, để giảm giá hoặc thu sau ở trang của đơn. */
  const keepForLater = (then: (orderId: string) => void) =>
    attempt(async () => {
      const invalid = sourceProblem(source)
      if (invalid) return invalid
      const order = await create()
      reset()
      then(order.id)
      return undefined
    })

  return {
    source,
    setSource: (next: Source) => {
      setProblem(undefined)
      setSource(next)
    },
    /** Khách đã chọn trước khi thu, để tính giá nhóm và tích điểm. */
    buyer,
    group,
    setBuyer: (next: CustomerMatch | null) => {
      setProblem(undefined)
      setBuyer(next)
    },
    quote,
    /** Bắt đầu một chuyến: giỏ là phần còn phải giao. */
    deliver: (from: QuoteView, lines: Omit<CartLine, 'key'>[]) => {
      setQuote(from)
      setBuyer(buyerOf(from))
      setCart(lines.reduce<CartLine[]>((all, l) => addToCart(all, l, MOST_GOODS), []))
    },
    serve: setAppointment,
    market,
    cart,
    total,
    off,
    cash,
    busy,
    problem,
    locked,
    finished,
    add,
    setQuantity: (key: string, quantity: number) =>
      setCart((now) => {
        const line = now.find((l) => l.key === key)
        if (!line) return now
        const most = line.quantity + roomFor(now, quote, line.item.id)
        return changeQuantity(now, key, Math.min(quantity, most) - line.quantity, MOST_GOODS)
      }),
    setWorker: (key: string, workerId: string) =>
      setCart((now) => workedBy(now, key, workerId, MOST_GOODS)),
    /** Cân lại một dòng đã có trong giỏ. */
    reweigh: (key: string, line: Omit<CartLine, 'key'>) =>
      setCart((now) => replaceLine(now, key, line)),
    collect,
    keepForLater,
    reset,
  }
}
