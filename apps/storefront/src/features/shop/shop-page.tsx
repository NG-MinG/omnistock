import { lineAmount } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import { ApiError } from '@omnistock/shared/request'
import { useQueryClient } from '@tanstack/react-query'
import { Link2Off, ReceiptText, Store, WifiOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  type GuestItem,
  getListMyWebOrdersQueryKey,
  type ShopFront,
  useGetShopFront,
  useGetShopMenu,
  useListMyWebOrders,
} from '@/api/generated/api'
import { Bar } from '@/components/bar'
import { Button } from '@/components/button'
import { Contact } from '@/components/contact'
import { LoadingMenu } from '@/components/loading-menu'
import { Notice } from '@/components/notice'
import { Tab } from '@/components/tab'
import { TopBar } from '@/components/top-bar'
import { TrainingBar } from '@/components/training-bar'
import { BasketBar } from '@/features/ordering/basket-bar'
import { CartAside, CartFoot, CartSheet } from '@/features/ordering/cart'
import { DishSheet } from '@/features/ordering/dish-sheet'
import { MenuList } from '@/features/ordering/menu-list'
import { useBasket } from '@/features/ordering/use-basket'
import { useWide } from '@/use-wide'
import type { ShopLink } from '@/visit'
import { Checkout } from './checkout'
import { isLive, MyOrders } from './my-orders'
import { clock } from './times'

const isDeadCode = (error: unknown) =>
  error instanceof ApiError && error.code === 'SHOP_CODE_INVALID'

/** Khách phải biết trước khi chọn: nhận đơn không, và lúc nào. */
function hoursOf({ accepting, openNow, opensAt, closesAt }: ShopFront) {
  if (!accepting) return 'Tạm nghỉ nhận đơn'
  const hours = `${clock(opensAt)} – ${clock(closesAt)}`
  return openNow ? `Nhận đơn ${hours}` : `Ngoài giờ, đặt trước cho ${hours}`
}

/** Trang đặt hàng của một cửa hàng: đến lấy hoặc giao tận nơi. */
export function ShopPage({ visitKey, link }: { visitKey: string; link: ShopLink }) {
  const queries = useQueryClient()
  const front = useGetShopFront({ query: { refetchInterval: 60_000 } })
  const menu = useGetShopMenu(link.channel && { channel: link.channel }, {
    query: { refetchInterval: 60_000 },
  })
  const orders = useListMyWebOrders({
    query: { refetchInterval: (q) => (q.state.data?.some(isLive) ? 10_000 : false) },
  })
  const [view, setView] = useState<'menu' | 'orders'>('menu')
  const [opened, setOpened] = useState<GuestItem | null>(null)
  const [step, setStep] = useState<'browse' | 'cart' | 'checkout'>('browse')
  const [problem, setProblem] = useState<string>()
  const wide = useWide()
  const basket = useBasket(visitKey, menu.data, setProblem)

  const name = front.data?.name
  useEffect(() => {
    if (name) document.title = `Đặt hàng, ${name}`
  }, [name])

  // Đường dẫn trong bài đăng: mở đúng mặt hàng đó, một lần, khi đã có danh sách hàng.
  const followed = useRef(!link.item)
  useEffect(() => {
    if (followed.current || !menu.data) return
    followed.current = true
    const item = menu.data.categories.flatMap((c) => c.items).find((i) => i.id === link.item)
    if (!item || item.soldOut) {
      setProblem(`${item?.name ?? 'Thứ trong đường dẫn'} vừa hết, mời bạn xem thứ khác.`)
    } else setOpened(item)
  }, [menu.data, link.item])

  const failed = [front, menu].find((q) => q.isError && (!q.data || isDeadCode(q.error)))
  if (failed) {
    const dead = isDeadCode(failed.error)
    return (
      <Notice
        icon={dead ? Link2Off : WifiOff}
        title={dead ? 'Đường dẫn này không dùng được nữa' : 'Chưa mở được trang'}
        action={!dead && <Button onClick={() => void queries.refetchQueries()}>Thử lại</Button>}
      >
        {dead
          ? 'Hỏi cửa hàng đường dẫn mới, hoặc quét lại mã QR của cửa hàng.'
          : failed.error?.detail || 'Kiểm tra mạng rồi thử lại.'}
      </Notice>
    )
  }
  if (!front.data || !menu.data) return <LoadingMenu />

  const shop = front.data
  const goods = basket.cart.reduce((sum, l) => sum + lineAmount(l), 0)
  const missing = shop.minTotal - goods
  const live = orders.data?.filter(isLive).length ?? 0
  const toFree = shop.delivery && shop.freeShipFrom ? shop.freeShipFrom - goods : 0

  function show(next: typeof view) {
    setView(next)
    scrollTo({ top: 0, behavior: 'instant' })
  }

  const footer = (
    <CartFoot
      cart={basket.cart}
      extras={shop.delivery ? 'phí giao' : ''}
      warning={
        toFree > 0
          ? `Thêm ${formatVnd(toFree)} để được miễn phí giao${shop.freeShipWithinKm ? ` trong ${shop.freeShipWithinKm} km` : ''}.`
          : undefined
      }
      problem={wide ? undefined : problem}
    >
      <Button
        className="w-full"
        disabled={!shop.accepting || missing > 0}
        onClick={() => {
          setProblem(undefined)
          setStep('checkout')
        }}
      >
        {!shop.accepting
          ? 'Tạm nghỉ nhận đơn'
          : missing > 0
            ? `Đơn tối thiểu ${formatVnd(shop.minTotal)}`
            : 'Đặt hàng'}
      </Button>
    </CartFoot>
  )
  const shown = { title: 'Giỏ hàng', menu: menu.data, basket, footer }
  return (
    <div className="pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10">
      <TopBar
        tenantId={menu.data.tenantId}
        logoId={shop.logoId}
        title={shop.name}
        about={hoursOf(shop)}
        tabs={
          <>
            <Tab current={view === 'menu'} icon={Store} onClick={() => show('menu')}>
              Hàng hóa
            </Tab>
            <Tab current={view === 'orders'} icon={ReceiptText} onClick={() => show('orders')}>
              Đơn của tôi{live > 0 && ` (${live})`}
            </Tab>
          </>
        }
      />
      {shop.training && <TrainingBar />}
      {front.isError && <Bar icon={WifiOff}>Mất kết nối, đang thử lại.</Bar>}
      <div className="mx-auto max-w-6xl px-4 pt-3 lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-6 lg:pt-4">
        <main className="min-w-0">
          {view === 'menu' ? (
            <MenuList
              menu={menu.data}
              picked={basket.picked}
              onOpen={(item) => setOpened(item)}
              onCount={(item, wanted) => basket.count(item, wanted) || setOpened(item)}
            />
          ) : (
            <MyOrders orders={orders} onMenu={() => show('menu')} />
          )}
          <Contact address={shop.address} phone={shop.phone} />
        </main>
        {wide && <CartAside {...shown} />}
      </div>
      <BasketBar
        cart={basket.cart}
        wide={wide}
        problem={step === 'browse' ? problem : undefined}
        onDismiss={() => setProblem(undefined)}
        onReview={() => setStep('cart')}
      />
      {!wide && step === 'cart' && basket.cart.length > 0 && (
        <CartSheet {...shown} onClose={() => setStep('browse')} />
      )}
      {step === 'checkout' && basket.cart.length > 0 && (
        <Checkout
          shop={shop}
          basket={basket}
          channel={link.channel}
          onClose={() => setStep('browse')}
          onPlaced={(order) => {
            queries.setQueryData(getListMyWebOrdersQueryKey(), [
              order,
              ...(orders.data ?? []).filter((o) => o.id !== order.id),
            ])
            basket.clear()
            setStep('browse')
            show('orders')
          }}
        />
      )}
      {opened && (
        <DishSheet
          menu={menu.data}
          item={opened}
          onAdd={basket.add}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  )
}
