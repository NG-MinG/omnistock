import { type SubmitEvent, useId, useState } from 'react'
import { putTip, type StoreView } from '@/api/generated/api'
import { LabeledField } from '@/components/labeled-field'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { useAction } from '@/lib/use-action'
import { say } from '@/lib/wording'

export function TipPage({ store }: { store: StoreView }) {
  // Đổi mã sau khi gửi xong, nên bấm lại lúc đứt mạng không thành hai tin.
  const [id, setId] = useState(() => crypto.randomUUID())
  const [message, setMessage] = useState('')
  const [named, setNamed] = useState(false)
  const [missing, setMissing] = useState(false)
  const nameId = useId()
  const { run, busy } = useAction()

  async function send(e: SubmitEvent) {
    e.preventDefault()
    setMissing(!message.trim())
    if (!message.trim()) return
    const sent = await run('Chưa gửi được tin', () => putTip(store.id, id, { message, named }))
    if (!sent) return
    setId(crypto.randomUUID())
    setMessage('')
    toast.add({ type: 'success', title: say('Đã gửi cho chủ quán') })
  }

  return (
    <>
      <PageHeader
        title={say('Báo chủ quán')}
        detail={say('Tin đi thẳng tới chủ quán. Quản lý không đọc được.')}
      />
      <form noValidate onSubmit={send} className="grid max-w-xl gap-5 py-6">
        <LabeledField
          label="Bạn thấy chuyện gì"
          hint="Ghi ngày, giờ, bàn nào nếu nhớ được"
          error={missing ? 'Ghi nội dung trước khi gửi' : undefined}
        >
          {(c) => (
            <Textarea
              placeholder="Việc gì, lúc nào, ở đâu"
              {...c}
              rows={6}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          )}
        </LabeledField>
        <div className="grid gap-1">
          <div className="flex items-center gap-3">
            <Switch id={nameId} checked={named} onCheckedChange={setNamed} />
            <label htmlFor={nameId}>{say('Cho chủ quán biết tên tôi')}</label>
          </div>
          <p className="text-muted-foreground">
            {say(
              'Khi tắt, chủ quán không thấy tên bạn. Quán ít người thì chủ vẫn có thể đoán ra, và hệ thống vẫn lưu người gửi để chống phá.',
            )}
          </p>
        </div>
        <div>
          <Button type="submit" disabled={busy} focusableWhenDisabled>
            {say('Gửi cho chủ quán')}
          </Button>
        </div>
      </form>
    </>
  )
}
