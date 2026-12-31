import { Pencil, RotateCcw } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import type { SettingView } from '@/api/generated/api'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { UnitInput } from '@/components/unit-input'
import { formatDigits, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { inheritedOf, isWrong, type Scope } from './draft'
import { labelOf, SETTING_TEXT } from './setting-text'

const UNITS: Record<SettingView['unit'], string> = {
  SWITCH: '',
  MINUTES: 'phút',
  HOURS: 'giờ',
  DAYS: 'ngày',
  COUNT: '',
  TIMES: 'lần',
  PERCENT: '%',
  DONG: '₫',
}

/** Mức viết thành chữ: "Bật", "30 phút", "100.000 ₫". */
export function sayValue(s: SettingView, value: number): string {
  if (s.unit === 'SWITCH') return value ? 'Bật' : 'Tắt'
  if (s.unit === 'DONG') return formatVnd(value)
  if (s.unit === 'PERCENT') return `${value}%`
  return `${formatDigits(value)} ${UNITS[s.unit] || say(SETTING_TEXT[s.name].unit ?? '')}`.trim()
}

type Props = {
  setting: SettingView
  scope: Scope
  value: number | ''
  /** Trống là chỉ xem. */
  onChange?: ((value: number | null | '') => void) | undefined
}

/** Một mức: tên bên trái, ô chỉnh bên phải. Khác mức chung thì có đường trả về ngay dưới tên. */
export function SettingRow({ setting: s, scope, value, onChange }: Props) {
  const id = useId()
  const { hint, under } = SETTING_TEXT[s.name]
  const inherited = inheritedOf(s, scope)
  const wrong = isWrong(s, value)
  const elsewhere = scope ? 0 : s.stores.length
  const about = [hint && `${id}-hint`, wrong && `${id}-error`].filter(Boolean).join(' ')
  const control = {
    id,
    'aria-describedby': about || undefined,
    'aria-invalid': wrong || undefined,
  }
  return (
    <Row
      nested={!!under}
      inline={s.unit === 'SWITCH' || !onChange}
      label={
        onChange ? (
          <label htmlFor={id} className="font-normal">
            {labelOf(s.name)}
          </label>
        ) : (
          <span className="font-normal">{labelOf(s.name)}</span>
        )
      }
      below={
        <>
          {hint && (
            <span id={`${id}-hint`} className="block text-muted-foreground text-sm">
              {say(hint)}
            </span>
          )}
          {elsewhere > 0 && (
            <span className="block text-muted-foreground text-sm">
              {say(`${elsewhere} cửa hàng đặt riêng`)}
            </span>
          )}
          {onChange && value !== inherited && (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2.5 flex text-primary"
              onClick={() => onChange(null)}
            >
              <RotateCcw aria-hidden />
              <span>
                {scope ? 'Theo mức chung' : 'Về mặc định'}: {sayValue(s, inherited)}
                <span className="sr-only">, {labelOf(s.name)}</span>
              </span>
            </Button>
          )}
          {wrong && (
            <span id={`${id}-error`} role="alert" className="block text-destructive text-sm">
              Từ {sayValue(s, s.min)} tới {sayValue(s, s.max)}
            </span>
          )}
        </>
      }
    >
      {!onChange ? (
        <span className="font-medium tabular-nums">{value === '' ? '' : sayValue(s, value)}</span>
      ) : s.unit === 'SWITCH' ? (
        <Switch {...control} checked={value === 1} onCheckedChange={(on) => onChange(on ? 1 : 0)} />
      ) : s.unit === 'DONG' ? (
        <MoneyInput
          {...control}
          step={s.standard >= 1_000_000 ? 100_000 : 10_000}
          value={value === '' ? null : value}
          onChange={(amount) => onChange(amount ?? '')}
        />
      ) : (
        <UnitInput
          {...control}
          width="w-full"
          unit={UNITS[s.unit] || say(SETTING_TEXT[s.name].unit ?? '')}
          min={s.min}
          max={s.max}
          maxLength={5}
          value={String(value)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '')
            onChange(digits ? Number(digits) : '')
          }}
        />
      )}
    </Row>
  )
}

/** Khung của mọi hàng ở màn này, kể cả hàng mở hộp riêng. */
export function Row(props: {
  label: ReactNode
  below?: ReactNode
  nested?: boolean
  /** Ô chỉnh nhỏ thì đứng cùng dòng cả trên điện thoại. */
  inline?: boolean
  children: ReactNode
}) {
  return (
    <li
      className={`flex gap-x-6 gap-y-2 py-3 ${props.inline ? 'items-center' : 'max-sm:flex-col sm:items-center'} ${props.nested ? 'border-t-0! pl-4 sm:pl-6' : ''}`}
    >
      <div className="min-w-0 flex-1 break-words">
        {props.label}
        {props.below}
      </div>
      <div
        className={`flex shrink-0 justify-end ${props.inline ? '' : 'w-full max-w-60 sm:w-56 max-sm:max-w-none'}`}
      >
        {props.children}
      </div>
    </li>
  )
}

/** Hàng mở hộp riêng, vì có điều phải đọc trước khi lưu. */
export function Opener(props: {
  label: string
  hint?: string
  value: ReactNode
  onOpen: (() => void) | undefined
}) {
  const value = <span className="tabular-nums">{props.value ?? '…'}</span>
  return (
    <Row
      inline
      label={<span className="font-normal">{props.label}</span>}
      below={
        props.hint && <span className="block text-muted-foreground text-sm">{props.hint}</span>
      }
    >
      {props.onOpen ? (
        <Button
          variant="secondary"
          className="h-auto min-h-10 max-w-48 whitespace-normal text-right sm:max-w-72"
          onClick={props.onOpen}
        >
          <span>
            <span className="sr-only">{props.label}: </span>
            {value}
          </span>
          <Pencil aria-hidden />
        </Button>
      ) : (
        <span className="text-right font-medium">{value}</span>
      )}
    </Row>
  )
}
