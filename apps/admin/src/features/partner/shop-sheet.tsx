import { CalendarClock, Check, Circle, MapPin, Phone, User } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { type PartnerShop, putPartnerNote, useListPartnerNotes } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { DayField } from '@/components/day-field'
import { Facts, telLink } from '@/components/facts'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { businessDay, formatDate, formatDateTime, formatDay, shiftDay } from '@/lib/format'
import { useSaving } from '@/lib/use-saving'
import { stepsOf } from './stage'

type Props = { shop: PartnerShop; status: ReactNode; onClose: () => void }

/** Một cửa hàng của đại lý: gọi ai, còn việc gì, đã hẹn gì. */
export function ShopSheet({ shop, status, onClose }: Props) {
  const { person, phone, address } = shop.contact
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="border-b">
          <SheetTitle className="break-words pr-8">{shop.name}</SheetTitle>
          <SheetDescription className="sr-only">
            Người liên hệ, việc mở cửa hàng, ghi chú
          </SheetDescription>
          <p>{status}</p>
        </SheetHeader>
        <div
          // biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím
          tabIndex={0}
          className="grid flex-1 grid-cols-1 content-start gap-6 overflow-y-auto overscroll-contain px-4 pb-6 outline-none"
        >
          {person || phone || address ? (
            <Facts
              facts={[
                { icon: User, label: 'Người liên hệ', value: person },
                {
                  icon: Phone,
                  label: 'Số điện thoại',
                  value: phone,
                  ...(phone && { href: telLink(phone) }),
                },
                { icon: MapPin, label: 'Địa chỉ', value: address },
              ]}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              Chưa có người liên hệ. Chủ cửa hàng ghi ở trang Cửa hàng.
            </p>
          )}
          <Steps shop={shop} />
          <Notes shop={shop} />
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Steps({ shop }: { shop: PartnerShop }) {
  const steps = stepsOf(shop)
  return (
    <section aria-labelledby="steps">
      <h3 id="steps" className="display text-sm">
        Việc mở cửa hàng
      </h3>
      <ul className="grid divide-y">
        {steps.map(({ label, at }) => (
          <li key={label} className="flex items-center gap-2.5 py-2">
            {at ? (
              <Check aria-hidden className="size-4.5 shrink-0 text-primary" />
            ) : (
              <Circle aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
            )}
            <span className={`min-w-0 flex-1 ${at ? '' : 'font-normal'}`}>{label}</span>
            <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
              {at ? formatDate(at) : 'Chưa'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Notes({ shop }: { shop: PartnerShop }) {
  const notes = useListPartnerNotes(shop.id)
  return (
    <section aria-labelledby="notes" className="grid grid-cols-1 gap-3">
      <h3 id="notes" className="display text-sm">
        Ghi chú
      </h3>
      <NoteForm shopId={shop.id} />
      {notes.isPending && <LoadingPage shape="rows" />}
      {notes.isError && !notes.data && (
        <LoadError error={notes.error} retry={() => void notes.refetch()} />
      )}
      {notes.data && notes.data.length > 0 && (
        <ul className="grid divide-y border-t">
          {notes.data.map((note, i) => (
            <li key={note.id} className="grid gap-1 py-3">
              <p className="whitespace-pre-line [overflow-wrap:anywhere]">{note.text}</p>
              {note.followUpOn && (
                <p className={i === 0 ? 'font-normal text-sm' : 'text-muted-foreground text-sm'}>
                  <Meta icon={CalendarClock} label="Hẹn">
                    {formatDay(note.followUpOn)}
                  </Meta>
                </p>
              )}
              <p className="flex flex-wrap gap-x-3 text-muted-foreground text-xs">
                <span className="[overflow-wrap:anywhere]">{note.writtenBy}</span>
                <span className="tabular-nums">{formatDateTime(note.writtenAt)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const blank = () => ({ id: crypto.randomUUID(), text: '', followUpOn: null as string | null })

/** Ghi chú chỉ thêm; ngày hẹn của dòng mới nhất thay ngày hẹn trước (PAR-4, quy tắc 9). */
function NoteForm({ shopId }: { shopId: string }) {
  // Giữ mã khi gửi lại, để đứt mạng rồi bấm lần nữa không thành hai dòng.
  const [note, setNote] = useState(blank)
  const today = businessDay()
  const { saving, problem, submit } = useSaving(async () => {
    const text = note.text.trim()
    if (!text) return 'Nhập ghi chú'
    await putPartnerNote(shopId, note.id, { text, followUpOn: note.followUpOn })
    setNote(blank())
    toast.add({ type: 'success', title: 'Đã lưu ghi chú' })
    return undefined
  })
  return (
    <form noValidate onSubmit={submit} className="grid grid-cols-1 gap-3">
      <LabeledField
        label="Ghi chú mới"
        hint="Chỉ người của đại lý thấy. Lưu rồi không sửa, không xóa được."
      >
        {(c) => (
          <Textarea
            {...c}
            rows={2}
            maxLength={1000}
            placeholder="Chị Lan nhờ chỉ lại cách đóng ca"
            value={note.text}
            onChange={(e) => setNote({ ...note, text: e.target.value })}
          />
        )}
      </LabeledField>
      <ActiveField
        label="Hẹn gọi lại"
        hint="Tới ngày, cửa hàng nằm trong lọc Tới hẹn."
        checked={note.followUpOn !== null}
        onChange={(on) => setNote({ ...note, followUpOn: on ? shiftDay(today, 1) : null })}
      />
      {note.followUpOn && (
        <LabeledField label="Ngày hẹn">
          {(c) => (
            <DayField
              id={c.id}
              label="Ngày hẹn"
              first={today}
              value={note.followUpOn ?? today}
              onChange={(followUpOn) => setNote({ ...note, followUpOn })}
            />
          )}
        </LabeledField>
      )}
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={saving} focusableWhenDisabled className="justify-self-end">
        {saving && <Spinner />}
        Lưu ghi chú
      </Button>
    </form>
  )
}
