import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, UserRound } from 'lucide-react'
import { useState } from 'react'
import { type ChatOrderRequestChannel, putChatOrder, type StoreView } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { OrderTaking } from '@/features/selling/order-taking'
import { channelOf } from '@/lib/channels'
import { formatVnd } from '@/lib/format'
import { useTenant } from '@/session/tenant'
import { isComplete, nobody, RecipientSheet, recipientBody } from './recipient-sheet'

type Place = Exclude<ChatOrderRequestChannel, 'WEB'>
const PLACES = (['FACEBOOK', 'ZALO'] as const).map((value) => ({
  value,
  label: channelOf(value).label,
}))

/** Khách chốt ngay trong tin nhắn: nhân viên chọn mặt hàng, ghi người nhận, lưu là làm luôn. */
export function ChatOrderPage({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const [channel, setChannel] = useState<Place>('FACEBOOK')
  const [recipient, setRecipient] = useState(nobody)
  const [asking, setAsking] = useState(false)
  const complete = isComplete(recipient)
  const back = (order?: string) =>
    void navigate({
      to: '/shops/$tenantId/web-orders',
      params: { tenantId: tenant.id },
      search: { store: store.id, ...(order && { order }) },
      replace: !!order,
    })
  return (
    <>
      <PageHeader title="Nhập đơn từ tin nhắn" back={{ label: 'Đơn web', onClick: () => back() }} />
      <OrderTaking
        store={store}
        title="Đơn của khách"
        channel={channel}
        verb={{ act: 'Lưu đơn', done: 'Đã lưu đơn', left: 'Đơn này chưa lưu.' }}
        check={() => {
          if (complete) return undefined
          setAsking(true)
          return ''
        }}
        send={(id, { lines }) =>
          putChatOrder(store.id, id, { channel, ...recipientBody(recipient), lines })
        }
        onSent={back}
      >
        <div className="grid grid-cols-1 gap-3">
          <ChoiceGrid
            legend="Khách nhắn ở"
            options={PLACES}
            value={channel}
            onChange={setChannel}
          />
          <Button
            variant="secondary"
            className="h-auto min-h-11 w-full justify-start gap-2.5 py-2 text-left"
            onClick={() => setAsking(true)}
          >
            <UserRound aria-hidden />
            <span className="min-w-0 flex-1">
              {complete ? (
                <>
                  <span className="sr-only">Sửa người nhận: </span>
                  <span className="block truncate font-medium">{recipient.name}</span>
                  <span className="block truncate text-muted-foreground text-xs">
                    {recipient.delivery
                      ? `Phí giao ${formatVnd(recipient.fee ?? 0)}, ${recipient.address}`
                      : 'Đến lấy'}
                  </span>
                </>
              ) : (
                'Nhập người nhận'
              )}
            </span>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </OrderTaking>
      {asking && (
        <RecipientSheet
          recipient={recipient}
          onDone={(next) => {
            setRecipient(next)
            setAsking(false)
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  )
}
