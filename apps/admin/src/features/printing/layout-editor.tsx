import {
  ArrowDown,
  ArrowUp,
  Bold,
  Braces,
  GripVertical,
  Lock,
  Minus,
  Plus,
  Space,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Type,
} from 'lucide-react'
import { type PointerEvent as Press, useEffect, useRef, useState } from 'react'
import type { PrintTemplateView } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ViewSwitch } from '@/components/view-switch'
import { BLOCK_NAMES, type BlockType, type LayoutBlock, move, readable, variableOf } from './layout'
import { TextInput, type TextInputHandle } from './text-input'

/** `key` chỉ có ở trang này, để kéo qua lại không lẫn khối. */
export type KeyedBlock = LayoutBlock & { key: string }
/** Khối cố định có mã cố định: về mặc định thì được coi là chưa sửa. */
export const keyed = (blocks: LayoutBlock[]): KeyedBlock[] =>
  blocks.map((b, i) => ({
    ...b,
    key: b.type === 'TEXT' || b.type === 'LINE' || b.type === 'SPACE' ? `${b.type}-${i}` : b.type,
  }))
export const unkeyed = (blocks: KeyedBlock[]): LayoutBlock[] => blocks.map(({ key: _, ...b }) => b)

const FREE: { type: BlockType; icon: typeof Type }[] = [
  { type: 'TEXT', icon: Type },
  { type: 'LINE', icon: Minus },
  { type: 'SPACE', icon: Space },
]
export const LONGEST = 200
const MOST_BLOCKS = 40
const MOST_TEXTS = 12

type Props = {
  template: PrintTemplateView
  blocks: KeyedBlock[]
  onChange: (blocks: KeyedBlock[]) => void
  picked: string | null
  onPick: (key: string | null) => void
}

export function LayoutEditor({ template, blocks, onChange, picked, onPick }: Props) {
  const list = useRef<HTMLOListElement>(null)
  const [said, setSaid] = useState('')
  const [dragging, setDragging] = useState<string | null>(null)
  const latest = useRef({ blocks, onChange })
  latest.current = { blocks, onChange }

  function go(key: string, by: number) {
    const from = blocks.findIndex((b) => b.key === key)
    const next = move(blocks, from, from + by)
    if (next === blocks) return
    onChange(next)
    const block = blocks[from]
    if (block) setSaid(`${nameOf(block)}: vị trí ${from + by + 1} trên ${blocks.length}`)
  }

  useEffect(() => {
    if (!dragging) return
    const follow = (e: PointerEvent) => {
      const now = latest.current
      const rows = [...(list.current?.children ?? [])].map((r) => r.getBoundingClientRect())
      const from = now.blocks.findIndex((b) => b.key === dragging)
      // Qua nửa hàng bên cạnh mới đổi chỗ, để hàng cao thấp khác nhau không nhảy qua nhảy lại.
      let to = from
      rows.forEach((row, i) => {
        const middle = row.top + row.height / 2
        if (i < from && e.clientY < middle) to = Math.min(to, i)
        if (i > from && e.clientY > middle) to = Math.max(to, i)
      })
      const next = move(now.blocks, from, to)
      if (next !== now.blocks) now.onChange(next)
    }
    const stop = () => setDragging(null)
    addEventListener('pointermove', follow)
    addEventListener('pointerup', stop)
    addEventListener('pointercancel', stop)
    return () => {
      removeEventListener('pointermove', follow)
      removeEventListener('pointerup', stop)
      removeEventListener('pointercancel', stop)
    }
  }, [dragging])

  function add(type: BlockType) {
    const free = FREE.some((f) => f.type === type)
    const key = free ? crypto.randomUUID() : type
    const block: KeyedBlock =
      type === 'TEXT'
        ? { type, key, text: '', align: 'CENTER', size: 'NORMAL', bold: false }
        : { type, key }
    const after = blocks.findIndex((b) => b.key === picked)
    onChange(blocks.toSpliced(after < 0 ? blocks.length : after + 1, 0, block))
    onPick(key)
  }

  const gone = template.standard.filter((t) => !blocks.some((b) => b.type === t))
  const full = blocks.length >= MOST_BLOCKS
  const wordy = blocks.filter((b) => b.type === 'TEXT').length >= MOST_TEXTS
  return (
    <section aria-label="Các khối trên phiếu" className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm">Các khối, từ trên xuống</h2>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="secondary" disabled={full} />}>
            <Plus aria-hidden />
            Thêm khối
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-56">
            {FREE.map(({ type, icon: Icon }) => (
              <DropdownMenuItem
                key={type}
                disabled={type === 'TEXT' && wordy}
                onClick={() => add(type)}
              >
                <Icon aria-hidden />
                {BLOCK_NAMES[type]}
              </DropdownMenuItem>
            ))}
            {gone.length > 0 && (
              <DropdownMenuGroup>
                <DropdownMenuLabel>Đã bỏ khỏi phiếu</DropdownMenuLabel>
                {gone.map((type) => (
                  <DropdownMenuItem key={type} onClick={() => add(type)}>
                    {BLOCK_NAMES[type]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ol ref={list} className="grid gap-1">
        {blocks.map((block, i) => (
          <Row
            key={block.key}
            block={block}
            fixed={template.required.some((t) => t === block.type)}
            variables={template.variables}
            open={picked === block.key}
            lifted={dragging === block.key}
            up={move(blocks, i, i - 1) !== blocks}
            down={move(blocks, i, i + 1) !== blocks}
            onOpen={() => onPick(picked === block.key ? null : block.key)}
            onGrab={() => setDragging(block.key)}
            onGo={(by) => go(block.key, by)}
            onChange={(more) =>
              onChange(blocks.map((b) => (b.key === block.key ? { ...b, ...more } : b)))
            }
            onRemove={() => {
              onChange(blocks.filter((b) => b.key !== block.key))
              onPick(null)
            }}
          />
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </section>
  )
}

const nameOf = (b: LayoutBlock) =>
  (b.type === 'TEXT' && readable(b.text ?? '').trim()) || BLOCK_NAMES[b.type]

type RowProps = {
  block: KeyedBlock
  fixed: boolean
  variables: string[]
  open: boolean
  lifted: boolean
  up: boolean
  down: boolean
  onOpen: () => void
  onGrab: () => void
  onGo: (by: number) => void
  onChange: (more: Partial<LayoutBlock>) => void
  onRemove: () => void
}

function Row(p: RowProps) {
  const { block, open } = p
  const name = nameOf(block)
  function grab(e: Press) {
    if (e.button !== 0) return
    e.preventDefault()
    p.onGrab()
  }
  return (
    <li
      className={`min-w-0 rounded-lg border bg-card ${p.lifted ? 'lift-2 border-primary' : open ? 'border-primary' : 'border-line-strong'}`}
    >
      <div className="flex items-center">
        <button
          type="button"
          aria-label={`Dời ${name}`}
          title="Kéo để dời, hoặc dùng phím mũi tên"
          className="grid h-10 w-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:size-11"
          onPointerDown={grab}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
            if (!by) return
            e.preventDefault()
            p.onGo(by)
          }}
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          aria-expanded={open}
          onClick={p.onOpen}
          className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg pr-3 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring pointer-coarse:h-11"
        >
          <span className="min-w-0 flex-1 truncate">{name}</span>
          {p.fixed && (
            <>
              <Lock aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="sr-only">, luôn có trên phiếu</span>
            </>
          )}
        </button>
      </div>
      {open && (
        <div className="grid gap-3 border-t p-3">
          {block.type === 'TEXT' && (
            <TextFields block={block} variables={p.variables} onChange={p.onChange} />
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!p.up} onClick={() => p.onGo(-1)}>
              <ArrowUp aria-hidden />
              Lên
            </Button>
            <Button variant="secondary" disabled={!p.down} onClick={() => p.onGo(1)}>
              <ArrowDown aria-hidden />
              Xuống
            </Button>
            {!p.fixed && (
              <Button variant="ghost" className="ml-auto" onClick={p.onRemove}>
                Bỏ khối
              </Button>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

type FieldsProps = Pick<RowProps, 'block' | 'variables' | 'onChange'>

function TextFields({ block, variables, onChange }: FieldsProps) {
  const input = useRef<TextInputHandle>(null)
  const chosen = useRef(false)
  const text = block.text ?? ''
  const long = text.length > LONGEST
  const groups = [...new Set(variables.map((key) => variableOf(key).group))]
  useEffect(() => {
    // Vừa thêm dòng mới thì gõ được ngay.
    if (!text) input.current?.focus()
  }, [])
  return (
    <>
      <div className="grid gap-1.5">
        <TextInput
          ref={input}
          label="Nội dung dòng chữ"
          value={text}
          invalid={long}
          describedBy={long ? 'slip-text-long' : undefined}
          onChange={(next) => onChange({ text: next })}
        />
        {long && (
          <p id="slip-text-long" className="text-destructive text-sm">
            Dài quá {text.length - LONGEST} ký tự
          </p>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="secondary" className="w-fit" />}
            onClick={() => {
              chosen.current = false
            }}
          >
            <Braces aria-hidden />
            Chèn biến
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56"
            // Chọn rồi thì ô chữ tự đặt con trỏ sau biến vừa chèn; bỏ qua thì về lại nút.
            finalFocus={() => !chosen.current}
          >
            {groups.map((group) => (
              <DropdownMenuGroup key={group}>
                <DropdownMenuLabel>{group}</DropdownMenuLabel>
                {variables
                  .filter((key) => variableOf(key).group === group)
                  .map((key) => (
                    <DropdownMenuItem
                      key={key}
                      onClick={() => {
                        chosen.current = true
                        requestAnimationFrame(() => input.current?.insert(key))
                      }}
                    >
                      {variableOf(key).label}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuGroup>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitch
          label="Căn dòng"
          current={block.align ?? 'LEFT'}
          onChange={(align) => onChange({ align })}
          views={[
            { key: 'LEFT', label: 'Căn trái', icon: TextAlignStart },
            { key: 'CENTER', label: 'Căn giữa', icon: TextAlignCenter },
            { key: 'RIGHT', label: 'Căn phải', icon: TextAlignEnd },
          ]}
        />
        <Button
          variant="secondary"
          aria-pressed={!!block.bold}
          className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          onClick={() => onChange({ bold: !block.bold })}
        >
          <Bold aria-hidden />
          Đậm
        </Button>
      </div>
      <ChoiceGrid
        legend="Cỡ chữ"
        columns={3}
        value={block.size ?? 'NORMAL'}
        onChange={(size) => onChange({ size })}
        options={[
          { value: 'SMALL', label: 'Nhỏ' },
          { value: 'NORMAL', label: 'Thường' },
          { value: 'LARGE', label: 'To' },
        ]}
      />
    </>
  )
}
