import { Columns3 } from 'lucide-react'
import { type Column, EXTRA } from '@/components/data-table'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useStored } from '@/lib/use-stored'

const anyText = (v: string): v is string => true

/** Cho mỗi người tự chọn cột cần xem. Cột có `fixed` hoặc cột nút thì luôn hiện. */
export function useColumns<T>(name: string, columns: Column<T>[]) {
  const [hidden, setHidden] = useStored(`${name}.cot`, '', anyText)
  const off = new Set(hidden.split(',').filter(Boolean))
  const free = columns.filter((c) => !c.fixed && !c.action)
  const toggle = (key: string) => {
    if (!off.delete(key)) off.add(key)
    setHidden([...off].join(','))
  }
  const menu = (
    <DropdownMenu>
      <Tip label="Chọn cột">
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon" aria-label="Chọn cột" className="max-md:hidden" />
          }
        >
          <Columns3 aria-hidden />
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Cột hiện trong bảng</DropdownMenuLabel>
          {free.map((c) => (
            <DropdownMenuCheckboxItem
              key={c.key}
              className={`min-h-9 pl-2.5 ${c.extra ? EXTRA : ''}`}
              checked={!off.has(c.key)}
              closeOnClick={false}
              onCheckedChange={() => toggle(c.key)}
            >
              {c.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  return { columns: columns.filter((c) => c.fixed || c.action || !off.has(c.key)), menu }
}
