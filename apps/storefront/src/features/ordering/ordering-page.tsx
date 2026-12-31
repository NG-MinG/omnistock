import { lineAmount, toRound } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import { ApiError } from '@omnistock/shared/request'
import { useQueryClient } from '@tanstack/react-query'
import { BellRing, BookOpen, Info, QrCode, ReceiptText, WifiOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  type GuestTable,
  getGetGuestTableQueryKey,
  putBillReport,
  putGuestCall,
  putGuestRound,
  useGetGuestMenu,
  useGetGuestTable,
} from '@/api/generated/api'
import { Bar } from '@/components/bar'
import { Button } from '@/components/button'
import { Contact } from '@/components/contact'
import { LoadingMenu } from '@/components/loading-menu'
import { Notice } from '@/components/notice'
import { Tab } from '@/components/tab'
import { TopBar } from '@/components/top-bar'
import { TrainingBar } from '@/components/training-bar'
import { useWide } from '@/use-wide'
import { BasketBar } from './basket-bar'
import { ReportSheet } from './bill-report'
import { BuffetBar, BuffetOffers } from './buffet'
import { CartAside, CartFoot, CartSheet } from './cart'
import { DishSheet } from './dish-sheet'
import { MenuList } from './menu-list'
import { menuAt, type TableItem } from './table-menu'
import { TableOrder, TIME } from './table-order'
import { useBasket } from './use-basket'

/** Khách phải biết trước khi gọi. Phụ thu đã nằm trong bill thì thôi nhắc. */
const extrasOf = ({
  servicePercent,
  surcharge,
  hourlyRate,
  nextRate,
  minuteStep,
  order,
}: GuestTable) =>
  [
    servicePercent > 0 && `phí dịch vụ ${servicePercent}%`,
    surcharge > 0 && !order?.surcharge && `phụ thu bàn ${formatVnd(surcharge)}`,
    hourlyRate > 0 &&
      `tiền giờ ${formatVnd(hourlyRate)}/giờ${nextRate ? ` (từ ${TIME.format(new Date(nextRate.at))} là ${formatVnd(nextRate.hourlyRate)})` : ''}${minuteStep > 1 ? `, làm tròn lên ${minuteStep} phút` : ''}`,
  ]
    .filter(Boolean)
    .join(' và ')

const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.'
const isDeadCode = (error: unknown) =>
  error instanceof ApiError && error.code === 'TABLE_CODE_INVALID'

export function OrderingPage({ visitKey }: { visitKey: string }) {
  const queries = useQueryClient()
  const table = useGetGuestTable({ query: { refetchInterval: 5_000 } })
  const menu = useGetGuestMenu({ query: { refetchInterval: 60_000 } })
  const [view, setView] = useState<'menu' | 'order'>('menu')
  const [opened, setOpened] = useState<TableItem | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [reporting, setReporting] = useState(false)
  const wide = useWide()
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const buffet = table.data?.buffet
  const known = !!table.data
  // Chờ biết bàn có vé chưa, kẻo giỏ cũ tính theo giá lẻ hoặc bị bỏ nhầm món.
  const priced = useMemo(
    () => (menu.data && known ? menuAt(menu.data, buffet) : undefined),
    [menu.data, known, buffet],
  )
  const basket = useBasket(visitKey, priced, setProblem)

  const storeName = table.data?.storeName
  useEffect(() => {
    if (storeName) document.title = `Gọi món, ${storeName}`
  }, [storeName])

  const failed = [table, menu].find((q) => q.isError && (!q.data || isDeadCode(q.error)))
  if (failed) {
    return (
      <Notice
        icon={isDeadCode(failed.error) ? QrCode : WifiOff}
        title={isDeadCode(failed.error) ? 'Mã này không dùng được nữa' : 'Chưa mở được thực đơn'}
        action={
          !isDeadCode(failed.error) && (
            <Button onClick={() => void queries.refetchQueries()}>Thử lại</Button>
          )
        }
      >
        {errorText(failed.error)}
      </Notice>
    )
  }
  if (!table.data || !priced) {
    return <LoadingMenu />
  }

  /** Bấm nhanh hai lần chỉ chạy một. */
  async function run(work: () => Promise<GuestTable>) {
    if (running.current) return false
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      queries.setQueryData(getGetGuestTableQueryKey(), await work())
      return true
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ROUND_REUSED') {
        basket.renew()
        setProblem(
          'Lần gửi trước đã tới quán. Xem ở mục "Đã gọi", bỏ món trùng rồi gửi phần còn thiếu.',
        )
      } else {
        setProblem(errorText(error))
      }
      void queries.invalidateQueries()
      return false
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  async function send() {
    const round = {
      lines: toRound(basket.cart),
      total: basket.cart.reduce((sum, l) => sum + lineAmount(l), 0),
    }
    if (await run(() => putGuestRound(basket.id.current, round))) {
      basket.clear()
      setReviewing(false)
      show('order')
    }
  }

  function show(next: typeof view) {
    setView(next)
    scrollTo({ top: 0, behavior: 'instant' })
  }

  const extras = extrasOf(table.data)
  const ordered = table.data.order?.lines.filter((l) => l.status !== 'VOIDED').length ?? 0
  const calling = table.data.calls.includes('STAFF')
  const { ordering } = table.data
  const straight = table.data.confirmed && table.data.direct
  const footer = (
    <CartFoot
      cart={basket.cart}
      extras={extras}
      warning={
        straight
          ? undefined
          : table.data.direct
            ? 'Lượt gọi đầu cần nhân viên xác nhận. Các lượt sau xuống thẳng bếp.'
            : 'Nhân viên xác nhận xong bếp mới làm.'
      }
      problem={wide ? undefined : problem}
    >
      <Button className="w-full" disabled={busy} onClick={() => void send()}>
        {busy ? 'Đang gửi…' : straight ? 'Gửi bếp' : 'Gửi cho quán'}
      </Button>
    </CartFoot>
  )
  const mayOrder = (item: TableItem) =>
    !priced.categories.some((c) => c.locked && c.items.some((i) => i.id === item.id))
  const shown = { title: 'Món sắp gọi', menu: priced, basket, footer }
  return (
    <div className="pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10">
      <TopBar
        tenantId={priced.tenantId}
        logoId={table.data.logoId}
        title={table.data.tableName}
        about={table.data.storeName}
        tabs={
          <>
            <Tab current={view === 'menu'} icon={BookOpen} onClick={() => show('menu')}>
              Thực đơn
            </Tab>
            <Tab current={view === 'order'} icon={ReceiptText} onClick={() => show('order')}>
              Đã gọi{ordered > 0 && ` (${ordered})`}
            </Tab>
          </>
        }
        action={
          table.data.open && (
            <button
              type="button"
              disabled={busy || calling}
              onClick={() => void run(() => putGuestCall('STAFF'))}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-tint px-3 font-medium text-sm text-tint-ink disabled:bg-secondary disabled:text-muted-foreground"
            >
              <BellRing aria-hidden className="size-4.5" />
              {calling ? 'Đã báo quán' : 'Gọi nhân viên'}
            </button>
          )
        }
      />
      {table.data.training && <TrainingBar />}
      {table.isError && <Bar icon={WifiOff}>Mất kết nối, đang thử lại.</Bar>}
      {buffet && <BuffetBar buffet={buffet} />}
      {!ordering && (
        <Bar icon={Info} tone="plain">
          Trang này để xem món. Gọi món thì nhờ nhân viên giúp bạn.
        </Bar>
      )}
      <div
        className={`mx-auto max-w-6xl px-4 pt-3 lg:pt-4 ${ordering ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-6' : ''}`}
      >
        <main className="min-w-0">
          {view === 'menu' && !buffet && priced.buffets.length > 0 && (
            <BuffetOffers buffets={priced.buffets} />
          )}
          {view === 'menu' ? (
            <MenuList
              menu={priced}
              picked={basket.picked}
              extras={extras}
              onOpen={setOpened}
              onCount={
                ordering
                  ? (item, wanted) => basket.count(item, wanted) || setOpened(item)
                  : undefined
              }
            />
          ) : (
            <TableOrder
              table={table.data}
              menu={priced}
              busy={busy}
              onBill={() => void run(() => putGuestCall('BILL'))}
              onReport={() => {
                setProblem(undefined)
                setReporting(true)
              }}
              onAgain={ordering ? basket.add : undefined}
              onMenu={() => show('menu')}
            />
          )}
          <Contact address={table.data.address} phone={table.data.phone} />
        </main>
        {wide && ordering && <CartAside {...shown} />}
      </div>
      <BasketBar
        cart={ordering ? basket.cart : []}
        wide={wide}
        problem={reviewing || reporting ? undefined : problem}
        onDismiss={() => setProblem(undefined)}
        onReview={() => setReviewing(true)}
      />
      {!wide && ordering && reviewing && basket.cart.length > 0 && (
        <CartSheet
          {...shown}
          onClose={() => {
            setProblem(undefined)
            setReviewing(false)
          }}
        />
      )}
      {reporting && table.data.bill && (
        <ReportSheet
          bill={table.data.bill}
          busy={busy}
          failure={problem}
          onSend={async (id, report) => {
            if (await run(() => putBillReport(id, report))) setReporting(false)
          }}
          onClose={() => {
            setProblem(undefined)
            setReporting(false)
          }}
        />
      )}
      {opened && (
        <DishSheet
          menu={priced}
          item={opened}
          onAdd={ordering && mayOrder(opened) ? basket.add : undefined}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  )
}
