import {
  CalendarClock,
  Clock,
  Coins,
  FolderOpen,
  type LucideIcon,
  Medal,
  Pencil,
  Play,
  Sparkles,
  Square,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { BoostViewState, Menu, ProgramView, RateView } from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { FoodTile, tileKind } from '@/components/food-tile'
import { IconTile } from '@/components/icon-tile'
import { Notice } from '@/components/notice'
import { Paged } from '@/components/pager'
import { Section } from '@/components/section'
import { StatusPill, type Tone } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { formatDay, formatDigits, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { exampleText, factorText, percentText } from './formula'
import { placesText } from './labels'
import type { Part } from './program-editor'
import { whenText } from './schedule-text'

const BOOST_STATES: Record<BoostViewState, { label: string; tone: Tone; icon: LucideIcon }> = {
  UPCOMING: { label: 'Sắp chạy', tone: 'plain', icon: CalendarClock },
  WAITING: { label: 'Chờ tới giờ', tone: 'plain', icon: Clock },
  RUNNING: { label: 'Đang nhân', tone: 'busy', icon: Play },
  ENDED: { label: 'Đã hết', tone: 'plain', icon: Square },
}

type Props = {
  program: ProgramView
  started: boolean
  setUp: ReactNode
  stores: ReadonlyMap<string, string>
  menu: Menu | undefined
  /** Không có thì chỉ được xem. */
  onEdit: ((part: Part) => void) | undefined
}

export function Program({ program: p, started, setUp, stores, menu, onEdit }: Props) {
  if (!started) {
    return (
      <EmptyState
        icon={Coins}
        title={say('Quán chưa bật tích điểm.')}
        detail="Khách mua thì được điểm, lần sau trừ vào bill."
        action={setUp}
      />
    )
  }
  const edit = (part: Part, what: string, label = 'Sửa') =>
    onEdit && (
      <Button variant="ghost" aria-label={`${label} ${what}`} onClick={() => onEdit(part)}>
        <Pencil aria-hidden />
        {label}
      </Button>
    )
  return (
    <>
      {!p.enabled && (
        <Notice>Đang tắt: khách không tích thêm, điểm cũ vẫn dùng được tới khi hết hạn.</Notice>
      )}
      <Figures>
        <Figure label="Khách đang giữ" main>
          {formatDigits(p.outstanding)} điểm
        </Figure>
        <Figure label="Khách có điểm">{formatDigits(p.members)}</Figure>
        <Figure label="Điểm dùng trong">{p.months} tháng</Figure>
      </Figures>
      <Section title="Hạng khách" action={edit('tiers', 'hạng khách')}>
        <ul aria-label="Các hạng" className="divide-y">
          {p.tiers.map((t) => (
            <Row
              key={t.name}
              tile={<IconTile icon={Medal} quiet={t.minSpent === 0} />}
              name={t.name}
              detail={
                t.minSpent === 0
                  ? 'Mọi khách'
                  : `Mua từ ${formatVnd(t.minSpent)} trong ${formatDigits(p.windowDays)} ngày`
              }
              value={percentText(t.permille)}
              note={exampleText(t.permille)}
            />
          ))}
        </ul>
      </Section>
      <Section
        title={say('Mức riêng theo món')}
        {...(p.rates.length > 0 && { count: p.rates.length })}
        action={edit('rates', say('mức riêng theo món'), p.rates.length > 0 ? 'Sửa' : 'Thêm')}
      >
        {p.rates.length === 0 ? (
          <Nothing>{say('Mọi món tích theo hạng của khách.')}</Nothing>
        ) : (
          <Paged rows={p.rates} label={say('mức riêng')} inset>
            {(rows) => (
              <ul aria-label="Các mức riêng" className="divide-y">
                {rows.map((r) => (
                  <Rate key={r.itemId ?? r.categoryId} rate={r} menu={menu} />
                ))}
              </ul>
            )}
          </Paged>
        )}
      </Section>
      <Section
        title="Đợt nhân điểm"
        {...(p.boosts.length > 0 && { count: p.boosts.length })}
        action={edit('boosts', 'đợt nhân điểm', p.boosts.length > 0 ? 'Sửa' : 'Thêm')}
      >
        {p.boosts.length === 0 ? (
          <Nothing>Chưa có đợt nào.</Nothing>
        ) : (
          <ul aria-label="Các đợt nhân điểm" className="divide-y">
            {p.boosts.map(({ boost: b, state }) => {
              const { label, tone, icon } = BOOST_STATES[state]
              const places = placesText(b, stores)
              return (
                <Row
                  key={`${b.name}${b.startsOn}${b.tenths}`}
                  tile={<IconTile icon={Sparkles} quiet={state === 'ENDED'} />}
                  name={b.name}
                  detail={[
                    `${formatDay(b.startsOn)} – ${formatDay(b.endsOn)}`,
                    whenText({ from: b.from ?? null, to: b.to ?? null, days: b.days }),
                    places,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  value={factorText(b.tenths)}
                  note={
                    <StatusPill tone={tone} icon={icon}>
                      {label}
                    </StatusPill>
                  }
                />
              )
            })}
          </ul>
        )}
      </Section>
      <Section title="Giới hạn" action={edit('limits', 'giới hạn')}>
        <dl className="grid max-w-2xl divide-y">
          <Limit label={say('Bill bắt đầu tích')}>
            {p.limits.minBill > 0 ? `Từ ${formatVnd(p.limits.minBill)}` : 'Bill nào cũng tích'}
          </Limit>
          <Limit label="Mỗi bill nhiều nhất">
            {p.limits.maxPoints ? `${formatDigits(p.limits.maxPoints)} điểm` : 'Không có trần'}
          </Limit>
          <Limit label="Mỗi lần dùng ít nhất">{formatDigits(p.limits.minUse)} điểm</Limit>
          <Limit label="Điểm trả được nhiều nhất">
            {say(`${p.limits.maxUsePercent}% tiền món`)}
          </Limit>
        </dl>
      </Section>
    </>
  )
}

const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="pb-2 text-muted-foreground">{children}</p>
)

function Rate({ rate: r, menu }: { rate: RateView; menu: Menu | undefined }) {
  const item = menu?.items.find((i) => i.id === r.itemId)
  return (
    <Row
      tile={
        r.categoryId ? (
          <IconTile icon={FolderOpen} />
        ) : (
          <FoodTile kind={tileKind(item?.goods)} size="sm" name={r.name} photoId={item?.photoId} />
        )
      }
      name={r.categoryId ? `Cả nhóm ${r.name}` : r.name}
      detail={exampleText(r.permille)}
      value={percentText(r.permille)}
    />
  )
}

function Row(props: {
  tile: ReactNode
  name: string
  detail: string
  value: string
  note?: ReactNode
}) {
  return (
    <li className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3">
      {props.tile}
      <span className="min-w-0">
        <span className="line-clamp-2 break-words font-medium" title={props.name}>
          {props.name}
        </span>
        <span className="block break-words text-muted-foreground text-xs tabular-nums">
          {props.detail}
        </span>
      </span>
      <span className="grid justify-items-end gap-1 text-right">
        <span className="display text-lg tabular-nums">{props.value}</span>
        {props.note && (
          <span className="text-muted-foreground text-xs tabular-nums max-sm:max-w-28">
            {props.note}
          </span>
        )}
      </span>
    </li>
  )
}

function Limit({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  )
}
