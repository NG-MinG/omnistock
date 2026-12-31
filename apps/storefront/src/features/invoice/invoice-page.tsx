import { formatVnd } from '@omnistock/shared/format'
import { ApiError } from '@omnistock/shared/request'
import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CircleX, Clock, FileCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  type Buyer,
  type GuestInvoice,
  type GuestInvoiceState,
  getGetGuestInvoiceQueryKey,
  putGuestInvoice,
  useGetGuestInvoice,
} from '@/api/generated/api'
import { Button } from '@/components/button'
import { Choices, Pick, showFirst, TextField } from '@/components/fields'
import { Notice } from '@/components/notice'
import { TrainingBar } from '@/components/training-bar'

const CLOSED: Record<
  Exclude<GuestInvoiceState, 'READY' | 'SENT'>,
  { icon: typeof Clock; title: string; text: string }
> = {
  TAKEN: {
    icon: FileCheck,
    title: 'Bill này đã có thông tin hóa đơn',
    text: 'Cần sửa thì nhờ cửa hàng.',
  },
  EXPIRED: {
    icon: Clock,
    title: 'Đã hết hạn tự điền',
    text: 'Đưa phiếu cho cửa hàng để ghi giúp.',
  },
  GONE: {
    icon: CircleX,
    title: 'Bill này đã đổi',
    text: 'Nhờ cửa hàng in lại phiếu.',
  },
}

const WHEN = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
})

/** Khách điền thông tin xuất hóa đơn cho đúng bill trên phiếu (docs/specs/EIN-1). */
export function InvoicePage() {
  const bill = useGetGuestInvoice()
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (bill.data) document.title = `Hóa đơn, ${bill.data.shop}`
  }, [bill.data])
  if (bill.isPending) return <p className="p-6 text-center text-muted-foreground">Đang mở…</p>
  if (!bill.data) {
    const known = bill.error instanceof ApiError && bill.error.status === 404
    return (
      <Notice
        icon={CircleX}
        title={known ? 'Mã này không dùng được' : 'Chưa mở được'}
        action={!known && <Button onClick={() => void bill.refetch()}>Thử lại</Button>}
      >
        {known ? 'Đưa phiếu cho cửa hàng để ghi giúp.' : 'Kiểm tra mạng rồi thử lại.'}
      </Notice>
    )
  }
  const { data } = bill
  const closed = data.state === 'READY' || data.state === 'SENT' ? null : CLOSED[data.state]
  const filling = data.state === 'READY' || (data.state === 'SENT' && editing)
  return (
    <>
      {data.training && <TrainingBar />}
      <main className="mx-auto grid max-w-lg grid-cols-1 gap-4 p-4">
        <header className="px-1 pt-2">
          <h1 className="display break-words text-xl">{data.shop}</h1>
          <p className="flex flex-wrap justify-between gap-x-4 pt-1">
            <span className="text-muted-foreground">
              Đơn số {data.number}, ngày {data.day.split('-').reverse().join('/')}
            </span>
            <span className="font-medium tabular-nums">{formatVnd(data.total)}</span>
          </p>
        </header>
        {/* Gửi hỏng vì vừa hết hạn thì phiếu ở lại, để chữ đã gõ không mất trước khi khách đọc lý do. */}
        {filling && <Form bill={data} onSent={() => setEditing(false)} />}
        {data.state === 'SENT' && !editing && (
          <section className="sheet grid justify-items-center gap-2 p-6 text-center">
            <CircleCheck aria-hidden className="size-10 text-primary" strokeWidth={1.5} />
            <h2 className="display text-lg">Đã gửi cho cửa hàng</h2>
            <p className="text-muted-foreground">
              Cửa hàng sẽ xuất hóa đơn theo thông tin bạn vừa điền.
            </p>
            <Button look="soft" className="mt-2" onClick={() => setEditing(true)}>
              Điền lại
            </Button>
          </section>
        )}
        {closed && (
          <section className="sheet grid justify-items-center gap-2 p-6 text-center">
            <closed.icon aria-hidden className="size-10 text-primary" strokeWidth={1.5} />
            <h2 className="display text-lg">{closed.title}</h2>
            <p className="text-muted-foreground">{closed.text}</p>
          </section>
        )}
      </main>
    </>
  )
}

type Text = { name: string; taxCode: string; address: string; email: string }
const TAX_CODE = /^(\d{10}(-\d{3})?|\d{12})$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Form({ bill, onSent }: { bill: GuestInvoice; onSent: () => void }) {
  const queries = useQueryClient()
  const form = useRef<HTMLFormElement>(null)
  const running = useRef(false)
  const [kind, setKind] = useState<Buyer['kind']>('COMPANY')
  const [text, setText] = useState<Text>({ name: '', taxCode: '', address: '', email: '' })
  const [wrong, setWrong] = useState<Partial<Text>>({})
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  const company = kind === 'COMPANY'

  function change(key: keyof Text, value: string) {
    setText((now) => ({ ...now, [key]: value }))
    setWrong(({ [key]: _, ...rest }) => rest)
    setProblem(undefined)
  }

  async function send() {
    const v = {
      name: text.name.trim(),
      taxCode: text.taxCode.trim(),
      address: text.address.trim(),
      email: text.email.trim(),
    }
    const found: Partial<Text> = {
      ...((company || v.taxCode) &&
        !TAX_CODE.test(v.taxCode) && {
          taxCode: 'Mã số thuế gồm 10 số, 10 số-3 số, hoặc 12 số',
        }),
      ...(!v.name && { name: company ? 'Nhập tên đơn vị' : 'Nhập họ tên' }),
      ...(company && !v.address && { address: 'Nhập địa chỉ' }),
      ...(v.email && !EMAIL.test(v.email) && { email: 'Email chưa đúng' }),
    }
    setWrong(found)
    if (showFirst(form.current, ['taxCode', 'name', 'address', 'email'], found)) return
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      const sent = await putGuestInvoice({
        kind,
        name: v.name,
        taxCode: v.taxCode || null,
        address: v.address || null,
        email: v.email || null,
      })
      queries.setQueryData(getGetGuestInvoiceQueryKey(), sent)
      onSent()
      scrollTo({ top: 0, behavior: 'instant' })
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
      className="sheet grid grid-cols-1 gap-5 p-4"
    >
      <h2 className="display text-lg">Thông tin xuất hóa đơn</h2>
      <Choices label="Người mua">
        <div className="grid grid-cols-2 gap-2">
          {(['COMPANY', 'PERSON'] as const).map((k) => (
            <Pick
              key={k}
              name="kind"
              checked={kind === k}
              onPick={() => {
                setKind(k)
                setWrong({})
              }}
            >
              {k === 'COMPANY' ? 'Đơn vị' : 'Cá nhân'}
            </Pick>
          ))}
        </div>
      </Choices>
      <TextField
        field="taxCode"
        label={company ? 'Mã số thuế' : 'Mã số thuế, nếu có'}
        placeholder="0312345678"
        autoComplete="off"
        maxLength={14}
        value={text.taxCode}
        problem={wrong.taxCode}
        onText={(v) => change('taxCode', v)}
      />
      <TextField
        field="name"
        label={company ? 'Tên đơn vị' : 'Họ tên'}
        placeholder={company ? 'Công ty TNHH Hoa Sen' : 'Nguyễn Thị Lan'}
        autoComplete={company ? 'organization' : 'name'}
        maxLength={200}
        value={text.name}
        problem={wrong.name}
        onText={(v) => change('name', v)}
      />
      <TextField
        field="address"
        label={company ? 'Địa chỉ' : 'Địa chỉ, nếu cần'}
        placeholder="9 Hai Bà Trưng, Quận 1"
        autoComplete="street-address"
        maxLength={300}
        value={text.address}
        problem={wrong.address}
        onText={(v) => change('address', v)}
      />
      <TextField
        field="email"
        label="Email nhận hóa đơn"
        placeholder="ketoan@hoasen.vn"
        type="email"
        autoComplete="email"
        maxLength={254}
        value={text.email}
        problem={wrong.email}
        onText={(v) => change('email', v)}
      />
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? 'Đang gửi…' : 'Gửi cho cửa hàng'}
      </Button>
      <p className="text-muted-foreground text-sm">
        {bill.until && `Điền được tới ${WHEN.format(new Date(bill.until)).replace('-', '/')}. `}
        Thông tin này chỉ gửi cho {bill.shop} để xuất hóa đơn.
      </p>
    </form>
  )
}
