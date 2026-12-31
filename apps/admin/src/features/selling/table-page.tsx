import { useNavigate } from '@tanstack/react-router'
import { ArrowRightLeft, CircleCheck, Clock, Combine, Hourglass, Plus, Unlink } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  getOrder,
  type JoinedTable,
  putBillClosed,
  putRound,
  putSessionClosed,
  type SessionView,
  type StoreView,
  useGetOrder,
  useGetSession,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { ActionDialog } from '@/components/action-dialog'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage, Message } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { elapsed, formatTime, shortElapsed } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { BillBar, JoinDialog, SeparateDialog, shortBill } from './bills'
import { ticketsShort } from './buffet'
import { ShortDialog } from './buffet-dialogs'
import { BuffetStrip } from './buffet-strip'
import { GuestCount } from './guest-count'
import { GuestRequestReminder } from './guest-requests'
import { LIVE } from './labels'
import { OrderDetails } from './order-details'
import { MoveDialog } from './order-dialogs'
import { OrderTaking } from './order-taking'
import { cookingOf, readyToClose } from './settling'
import { TableClocks } from './table-clocks'

type Props = {
  store: StoreView
  sessionId: string
  billId: string | undefined
  /** Không có ID: về bill chính. */
  onBill: (id?: string) => void
  taking: boolean
  onTaking: (on: boolean) => void
}

export function TablePage(props: Props) {
  useClock()
  const session = useGetSession(props.store.id, props.sessionId, { query: LIVE })
  if (session.isPending) return <LoadingPage shape="detail" />
  if (session.isError && !session.data) {
    return <LoadError error={session.error} retry={() => void session.refetch()} />
  }
  return <Table {...props} session={session.data} />
}

function Table({
  store,
  session,
  billId,
  onBill,
  taking,
  onTaking,
}: Props & { session: SessionView }) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const main = useGetOrder(store.id, session.orderId, { query: LIVE })
  const bills = main.data?.bills ?? []
  // Bill trên đường dẫn có thể vừa được dồn hoặc theo bàn khác đi mất: khi đó về bill chính.
  const current = bills.find((b) => b.id === billId)?.id ?? session.orderId
  const order = useGetOrder(store.id, current, { query: LIVE })
  const rules = useRules(store.id)
  const { run, busy } = useAction()
  /** Số phần bếp còn dở, khi đang hỏi lại trước lúc đóng bàn. */
  const [leaving, setLeaving] = useState(0)
  const left = useRef(false)
  /** Lệnh đóng bị từ chối vì thiếu vé buffet, đang chờ lý do. */
  const [short, setShort] = useState<Closing>()
  const [moving, setMoving] = useState(false)
  const [joining, setJoining] = useState(false)
  const [separating, setSeparating] = useState<JoinedTable>()
  const [picked, setPicked] = useState(false)
  const manages = can(tenant, 'TABLE')
  const orders = can(tenant, 'ORDER')
  const toFloor = () =>
    navigate({
      to: '/shops/$tenantId/tables',
      params: { tenantId: tenant.id },
      search: { store: store.id },
    })
  if (order.isPending) return <LoadingPage shape="detail" />
  if (order.isError && !order.data) {
    return <LoadError error={order.error} retry={() => void order.refetch()} />
  }
  if (session.closedAt) {
    return (
      <Message
        title={`${session.tableName} đã đóng`}
        detail={`Đóng lúc ${formatTime(session.closedAt)}. Xem lại đơn ở mục Tiền và ca.`}
        action={<Button onClick={toFloor}>Về sơ đồ bàn</Button>}
      />
    )
  }
  const { data } = order
  // Mở bàn xong là vào thẳng gọi món; chưa có gì để xem thì lối về là sơ đồ bàn.
  const single = bills.length < 2
  const untouched = single && data.lines.length === 0
  const nothingSold = single && data.subtotal === 0 && session.clocks.every((c) => c.amount === 0)
  /** Thiếu vé buffet thì máy chủ đòi lý do: hỏi, không báo lỗi. */
  const closing = async (command: Closing): Promise<boolean> => {
    try {
      await command.close()
      return true
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'TICKETS_SHORT')) throw error
      setShort(command)
      return false
    }
  }
  const wholeTable: Closing = {
    close: (reason) => putSessionClosed(store.id, session.id, withReason(reason)),
    after: () => void toFloor(),
  }
  const thisBill: Closing = {
    close: (reason) => putBillClosed(store.id, session.id, data.id, withReason(reason)),
    after: () => onBill(),
  }
  const release = async () => {
    let done = false
    await run('Chưa đóng được bàn', async () => {
      done = await closing(wholeTable)
    })
    if (!done) return
    toast.add({
      type: 'success',
      title: nothingSold ? `Đã trả ${session.tableName}` : `Đã đóng ${session.tableName}`,
    })
    await toFloor()
  }
  const askRelease = () => {
    const cooking = rules.serveFirst
      ? 0 // máy chủ từ chối thẳng, không cần hỏi
      : cookingOf(main.data && main.data.id !== data.id ? [main.data, data] : [data], rules)
    if (cooking > 0) setLeaving(cooking)
    else void release()
  }
  const billDone = readyToClose(data, rules)
  const settled =
    billDone && bills.every((b) => b.due === 0) && session.clocks.every((c) => c.stoppedAt)
  const billName = shortBill(
    bills.find((b) => b.id === data.id) ?? {
      id: data.id,
      label: data.label,
      main: false,
      total: 0,
    },
    session.tableName,
  ).replace(/^Bill /, 'bill ')
  const closeBill = async () => {
    let done = false
    await run(`Chưa đóng được ${billName}`, async () => {
      done = await closing(thisBill)
    })
    if (!done) return
    toast.add({ type: 'success', title: `Đã đóng ${billName}` })
    onBill()
  }
  /** Lệnh riêng sau khi đã thu xong: hỏng thì tiền vẫn đã ghi, nút đóng vẫn còn. */
  const closeAfterPaying = async () => {
    if (!rules.closeWhenPaid || !manages) return
    let whole = false
    const closed = await run('Đã thu tiền, chưa tự đóng được', async () => {
      // Đọc lại: khách có thể vừa gọi thêm trong lúc thu.
      const first = await getOrder(store.id, data.id)
      const others = first.bills.filter((b) => b.id !== data.id)
      if (!readyToClose(first, rules)) return
      const rest = await Promise.all(others.map((b) => getOrder(store.id, b.id)))
      if (rest.every((b) => readyToClose(b, rules))) {
        if (session.clocks.some((c) => !c.stoppedAt)) return
        whole = await closing(wholeTable)
      } else if (await closing(thisBill)) {
        onBill()
      }
    })
    if (closed && whole) await toFloor()
  }

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={taking ? data.label : session.tableName}
          detail={
            <span className="flex w-max items-center gap-x-2 whitespace-nowrap sm:gap-x-4">
              <span className="max-sm:hidden">
                <Meta icon={Clock} label="Khách vào lúc">
                  {formatTime(session.openedAt)}
                </Meta>
              </span>
              <Meta icon={Hourglass} label="Đã ngồi">
                <span className="sm:hidden">{shortElapsed(session.openedAt)}</span>
                <span className="max-sm:hidden">{elapsed(session.openedAt) ?? 'vừa vào'}</span>
              </Meta>
              <GuestCount store={store} session={session} />
            </span>
          }
          back={
            taking && !untouched
              ? { label: say('Xem món đã gọi'), onClick: () => onTaking(false) }
              : { label: 'Sơ đồ bàn', onClick: () => void toFloor() }
          }
          action={
            taking ? (
              untouched &&
              manages && (
                <Button variant="secondary" disabled={busy || picked} onClick={release}>
                  Trả bàn trống
                </Button>
              )
            ) : (
              <>
                {settled && !nothingSold && manages ? (
                  <Button disabled={busy} onClick={release}>
                    <CircleCheck aria-hidden />
                    Đóng bàn
                  </Button>
                ) : (
                  // Thu ngân đang có tiền phải thu thì nút thu mới là nút đậm duy nhất.
                  orders && (
                    <Button
                      variant={can(tenant, 'SHIFT') && data.due > 0 ? 'soft' : 'default'}
                      onClick={() => onTaking(true)}
                    >
                      <Plus aria-hidden />
                      {say('Gọi món')}
                    </Button>
                  )
                )}
                <MoreMenu
                  items={[
                    ...(settled && !nothingSold && manages && orders
                      ? [{ label: say('Gọi thêm món'), icon: Plus, onClick: () => onTaking(true) }]
                      : []),
                    ...(manages
                      ? [
                          {
                            label: 'Chuyển bàn',
                            icon: ArrowRightLeft,
                            onClick: () => setMoving(true),
                          },
                          { label: 'Gộp bàn', icon: Combine, onClick: () => setJoining(true) },
                        ]
                      : []),
                    ...(manages ? session.joined : []).map((t) => ({
                      label: `Tách ${t.tableName}`,
                      icon: Unlink,
                      onClick: () => setSeparating(t),
                    })),
                    ...((settled && !nothingSold) || !manages
                      ? []
                      : [
                          {
                            label: nothingSold ? 'Trả bàn trống' : 'Đóng bàn',
                            icon: CircleCheck,
                            onClick: askRelease,
                            disabled: busy,
                          },
                        ]),
                  ]}
                />
              </>
            )
          }
        />
      </div>
      <GuestRequestReminder store={store} />
      {!taking && (
        <BillBar
          store={store}
          session={session}
          bills={bills}
          current={data.id}
          onPick={(b) => onBill(b.main ? undefined : b.id)}
        />
      )}
      {!taking && <TableClocks store={store} session={session} />}
      <BuffetStrip store={store} session={session} order={data} />
      {taking ? (
        <OrderTaking
          store={store}
          buffet={session.buffet ?? null}
          send={(id, round) => putRound(store.id, data.id, id, round)}
          onPicked={setPicked}
          onSent={() => onTaking(false)}
        />
      ) : (
        <OrderDetails
          key={data.id}
          store={store}
          order={data}
          onBill={onBill}
          onPaid={closeAfterPaying}
          ticketsShort={ticketsShort(session.guests, session.buffet)}
        >
          {!single && billDone && manages && (
            <Button
              size="lg"
              variant={settled ? 'secondary' : 'default'}
              className="w-full"
              disabled={busy}
              onClick={closeBill}
            >
              <CircleCheck aria-hidden />
              Đóng {billName}
            </Button>
          )}
        </OrderDetails>
      )}
      {moving && (
        <MoveDialog
          store={store}
          sessionId={session.id}
          from={session.tableName}
          onClose={() => setMoving(false)}
        />
      )}
      {leaving > 0 && (
        <ActionDialog
          title={`Đóng ${session.tableName}?`}
          description={say(
            `Bếp chưa báo xong ${leaving} phần. Đóng rồi thì các món này rời màn hình bếp.`,
          )}
          submitLabel="Vẫn đóng"
          onClose={() => setLeaving(0)}
          onSubmit={async () => {
            left.current = await closing(wholeTable)
            return undefined
          }}
          onDone={() => {
            if (left.current) void toFloor()
          }}
        />
      )}
      {short && (
        <ShortDialog
          tableName={session.tableName}
          close={short.close}
          onDone={short.after}
          onClose={() => setShort(undefined)}
        />
      )}
      {joining && <JoinDialog store={store} session={session} onClose={() => setJoining(false)} />}
      {separating && (
        <SeparateDialog
          store={store}
          session={session}
          table={separating}
          bills={bills}
          onClose={() => setSeparating(undefined)}
        />
      )}
    </>
  )
}

type Closing = { close: (reason?: string) => Promise<unknown>; after: () => void }

const withReason = (reason?: string) => (reason ? { ticketsShortReason: reason } : {})
