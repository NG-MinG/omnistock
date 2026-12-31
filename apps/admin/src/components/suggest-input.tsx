import { Autocomplete } from '@base-ui/react/autocomplete'
import { type ComponentProps, useState } from 'react'
import { Input } from '@/components/ui/input'
import { searchKey } from '@/lib/format'

type Props = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'defaultValue'> & {
  value: string
  onChange: (text: string) => void
  /** Bấm một gợi ý. Không truyền thì gợi ý chỉ điền vào ô. */
  onPick?: (text: string) => void
  suggestions: readonly string[]
  /** Gợi ý do máy chủ tìm theo chữ đang gõ: hiện hết, không lọc lại. */
  remote?: boolean
}

/** Gõ gì cũng được; danh sách chỉ để bấm cho nhanh. */
export function SuggestInput(all: Props) {
  const { value, onChange, onPick, suggestions, remote, ...props } = all
  const [open, setOpen] = useState(false)
  const fits = (s: string, query: string) => remote || searchKey(s).includes(searchKey(query))
  return (
    <Autocomplete.Root
      // Không còn gợi ý nào mà vẫn coi là mở thì phần còn lại của phiếu bị ẩn với trình đọc màn hình.
      open={open && suggestions.some((s) => fits(s, value))}
      onOpenChange={setOpen}
      items={suggestions}
      value={value}
      openOnInputClick
      filter={fits}
      onValueChange={(text, { reason }) =>
        onPick && reason === 'item-press' ? onPick(text) : onChange(text)
      }
    >
      <Autocomplete.Input
        render={<Input autoComplete="off" />}
        {...props}
        onKeyDown={(e) => {
          props.onKeyDown?.(e)
          // Đã chốt chữ đang gõ thì gợi ý không được che phần còn lại của phiếu.
          if (e.key === 'Enter' && !e.currentTarget.getAttribute('aria-activedescendant')) {
            setOpen(false)
          }
        }}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          sideOffset={6}
          align="start"
          className={`isolate z-50 ${remote ? 'w-(--anchor-width)' : ''}`}
        >
          <Autocomplete.Popup className="max-h-64 min-w-40 max-w-(--available-width) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 data-empty:hidden">
            <Autocomplete.List className="p-1">
              {(s: string) => (
                <Autocomplete.Item
                  key={s}
                  value={s}
                  className="flex min-h-9 cursor-default select-none items-center rounded-md px-2.5 py-1.5 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:min-h-11"
                >
                  {s}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
