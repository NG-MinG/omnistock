import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox'
import { type LucideIcon, Search } from 'lucide-react'
import type { Ref } from 'react'
import { ChannelMark } from '@/components/channel-mark'
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
} from '@/components/ui/combobox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from '@/components/ui/select'
import { searchKey } from '@/lib/format'

export type Choice<V extends string> = {
  value: V
  label: string
  /** Dòng chữ nhạt dưới tên. */
  detail?: string | undefined
  icon?: LucideIcon | undefined
  /** Kênh bán: biểu tượng nằm trên màu của kênh. */
  mark?: string | undefined
  /** Logo của hãng, thay cho biểu tượng. */
  logo?: string | undefined
  group?: string | undefined
}

type Props<V extends string> = {
  options: Choice<V>[]
  value: V
  onChange: (value: V) => void
  /** Chữ khi chưa chọn gì, tức `value` không có trong `options`. */
  placeholder?: string
  id?: string
  ref?: Ref<HTMLButtonElement>
  onBlur?: () => void
  disabled?: boolean
  className?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-required'?: boolean | undefined
  'aria-describedby'?: string | undefined
}

/** Dài hơn thế này thì phải gõ để tìm, không bắt người dùng cuộn. */
const LONG = 8

const TRIGGER =
  'flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-base md:text-sm outline-none transition-colors select-none hover:border-off focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:border-primary data-[size=default]:h-10 pointer-coarse:h-11 pointer-coarse:data-[size=default]:h-11 md:text-sm'

/** Ô chọn một trong phiếu. Ít thì mở danh sách, nhiều thì có ô tìm không cần gõ dấu. */
export function PickOne<V extends string>(props: Props<V>) {
  const { options, value, onChange, placeholder = 'Chọn', className = '', ref, ...rest } = props
  const current = options.find((o) => o.value === value) ?? null
  const groups = groupsOf(options)
  const trigger = {
    ...rest,
    ...(ref && { ref }),
    className: `${TRIGGER} ${className}`,
  }
  const face = (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      {current && <Icon option={current} />}
      <span className={`truncate ${current ? '' : 'text-muted-foreground'}`}>
        {current?.label ?? placeholder}
      </span>
    </span>
  )
  if (options.length <= LONG) {
    return (
      <Select
        value={current ? value : null}
        onValueChange={(next) => next !== null && onChange(next as V)}
      >
        <SelectTrigger {...trigger}>{face}</SelectTrigger>
        <SelectContent
          align="start"
          alignItemWithTrigger={false}
          className="min-w-(--anchor-width)"
        >
          {groups.map((g) => (
            <SelectGroup key={g.value}>
              {g.value && <SelectLabel>{g.value}</SelectLabel>}
              {g.items.map((o) => (
                <SelectItem
                  key={o.value}
                  value={o.value}
                  className="min-h-9 pl-2.5 pointer-coarse:min-h-11"
                >
                  <Face option={o} />
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    )
  }
  return (
    <Combobox
      items={groups}
      value={current}
      onValueChange={(next: Choice<V> | null) => next && onChange(next.value)}
      itemToStringLabel={(o: Choice<V>) => o.label}
      isItemEqualToValue={(a: Choice<V>, b: Choice<V>) => a.value === b.value}
      filter={(o: Choice<V>, query) => searchKey(o.label).includes(searchKey(query))}
    >
      <ComboboxTrigger {...trigger}>{face}</ComboboxTrigger>
      <ComboboxContent className="min-w-(--anchor-width)">
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <ComboboxPrimitive.Input
            render={<InputGroupInput />}
            aria-label="Tìm trong danh sách"
            placeholder="Tìm"
          />
        </InputGroup>
        <ComboboxEmpty>Không có tên nào khớp</ComboboxEmpty>
        <ComboboxList>
          {(g: Group<V>) => (
            <ComboboxGroup key={g.value} items={g.items}>
              {g.value && <ComboboxLabel>{g.value}</ComboboxLabel>}
              <ComboboxCollection>
                {(o: Choice<V>) => (
                  <ComboboxItem key={o.value} value={o}>
                    <Face option={o} />
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

type Group<V extends string> = { value: string; items: Choice<V>[] }

function groupsOf<V extends string>(options: Choice<V>[]): Group<V>[] {
  const groups: Group<V>[] = []
  for (const o of options) {
    const name = o.group ?? ''
    const last = groups.at(-1)
    if (last?.value === name) last.items.push(o)
    else groups.push({ value: name, items: [o] })
  }
  return groups
}

function Icon<V extends string>({ option: { icon: Glyph, mark, logo } }: { option: Choice<V> }) {
  if (!Glyph) return null
  if (mark) return <ChannelMark icon={Glyph} mark={mark} logo={logo} small />
  return <Glyph aria-hidden className="size-4 shrink-0 text-muted-foreground" />
}

function Face<V extends string>({ option: o }: { option: Choice<V> }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Icon option={o} />
      <span className="min-w-0 whitespace-normal break-words">
        <span>{o.label}</span>
        {o.detail && <span className="block text-muted-foreground text-xs">{o.detail}</span>}
      </span>
    </span>
  )
}
