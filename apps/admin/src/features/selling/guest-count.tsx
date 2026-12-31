import { Users } from 'lucide-react'
import { useState } from 'react'
import { putSessionGuests, type SessionView, type StoreView } from '@/api/generated/api'
import { Meta } from '@/components/meta'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { UnitInput } from '@/components/unit-input'
import { useAction } from '@/lib/use-action'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

const QUICK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const MOST = 200
const FEWER = ['Ghi nhầm số khách', 'Khách về trước', 'Khách sang bàn khác']

/** Số khách của bàn: chạm một số là ghi xong. Không bắt buộc. */
export function GuestCount({ store, session }: { store: StoreView; session: SessionView }) {
  const { run, busy } = useAction()
  const counts = can(useTenant(), 'TABLE')
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  /** Bàn có vé mà bớt khách thì phải nói lý do. */
  const [fewer, setFewer] = useState<number>()
  const now = session.guests ?? null
  const save = async (guests: number | null, reason?: string) => {
    if (session.buffet && now && guests && guests < now && !reason) return setFewer(guests)
    const saved = await run('Chưa ghi được số khách', () =>
      putSessionGuests(store.id, session.id, { guests, ...(reason && { reason }) }),
    )
    if (saved) setOpen(false)
  }
  const other = Number(typed)
  if (!counts) {
    return now ? (
      <Meta icon={Users} label="Số khách">
        {now} khách
      </Meta>
    ) : null
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setFewer(undefined)
        setTyped(now && now > QUICK.length ? `${now}` : '')
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className="-my-1 inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md px-1.5 font-normal text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring pointer-coarse:min-h-11"
          />
        }
      >
        <Users aria-hidden className="size-4" />
        {now ? `${now} khách` : 'Số khách'}
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Số khách" className="w-68 rounded-tile p-3">
        {fewer ? (
          <fieldset className="grid gap-2">
            <legend className="pb-2 font-medium">Bớt còn {fewer} khách vì</legend>
            {FEWER.map((reason) => (
              <Button
                key={reason}
                variant="secondary"
                disabled={busy}
                onClick={() => void save(fewer, reason)}
              >
                {reason}
              </Button>
            ))}
          </fieldset>
        ) : (
          <div className="grid gap-3">
            <div className="grid grid-cols-5 gap-1.5">
              {QUICK.map((n) => (
                <Button
                  key={n}
                  variant="secondary"
                  className="px-0 tabular-nums aria-pressed:bg-tint aria-pressed:text-tint-ink"
                  aria-label={`${n} khách`}
                  aria-pressed={n === now}
                  disabled={busy}
                  onClick={() => void save(n)}
                >
                  {n}
                </Button>
              ))}
            </div>
            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                if (other >= 1 && other <= MOST) void save(other)
              }}
            >
              <UnitInput
                aria-label="Số khách khác"
                unit="khách"
                width="min-w-0 flex-1"
                max={MOST}
                maxLength={3}
                value={typed}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '')
                  setTyped(digits && `${Math.min(MOST, Number(digits))}`)
                }}
              />
              <Button type="submit" disabled={busy || other < 1}>
                Ghi
              </Button>
            </form>
            {now && !session.buffet && (
              <Button variant="ghost" disabled={busy} onClick={() => void save(null)}>
                Bỏ số đã ghi
              </Button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
