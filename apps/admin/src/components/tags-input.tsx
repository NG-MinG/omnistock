import { X } from 'lucide-react'
import { useState } from 'react'
import { SuggestInput } from '@/components/suggest-input'

export type Tag = { id: string; text: string }

type Props = {
  /** Tên của cả ô, ví dụ "Màu". */
  label: string
  tags: Tag[]
  onChange: (tags: Tag[]) => void
  /** Sửa chữ được nhưng không bỏ được. */
  fixed?: ReadonlySet<string>
  suggestions?: readonly string[]
  placeholder?: string
  /** Số ký tự của một giá trị. */
  maxLength?: number
}

/** Nhiều giá trị ngắn trong một ô: Enter hoặc dấu phẩy để thêm, bấm vào chữ để sửa tại chỗ. */
export function TagsInput(props: Props) {
  const { label, tags, onChange, fixed, suggestions = [], placeholder, maxLength = 30 } = props
  const [draft, setDraft] = useState('')
  const has = (text: string) =>
    tags.some((t) => t.text.trim().toLowerCase() === text.trim().toLowerCase())

  function add(text: string) {
    const fresh: Tag[] = []
    for (const part of text.split(',')) {
      const name = part.trim()
      const again = fresh.some((t) => t.text.toLowerCase() === name.toLowerCase())
      if (name && !has(name) && !again) fresh.push({ id: crypto.randomUUID(), text: name })
    }
    if (fresh.length > 0) onChange([...tags, ...fresh])
    setDraft('')
  }

  return (
    <div className="flex min-h-10 w-full min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card p-1 transition-colors hover:border-off focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/30 pointer-coarse:min-h-11">
      {tags.map((t, i) => (
        <span
          key={t.id}
          className="flex h-7.5 max-w-full items-center rounded-md bg-tint font-normal text-tint-ink pointer-coarse:h-9"
        >
          <input
            aria-label={`${label}, giá trị ${i + 1}`}
            placeholder="…"
            className="field-sizing-content h-full min-w-6 max-w-72 rounded-md bg-transparent pr-1 pl-2.5 text-base md:text-sm outline-none last:pr-2.5 focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
            size={Math.max(1, t.text.length)}
            maxLength={maxLength}
            autoComplete="off"
            value={t.text}
            onChange={(e) =>
              onChange(tags.map((o) => (o.id === t.id ? { ...o, text: e.target.value } : o)))
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault()
            }}
            // Xóa hết chữ rồi rời ô cũng là bỏ giá trị đó.
            onBlur={() => {
              if (!t.text.trim() && !fixed?.has(t.id)) onChange(tags.filter((o) => o.id !== t.id))
            }}
          />
          {!fixed?.has(t.id) && (
            <button
              type="button"
              aria-label={`Bỏ ${t.text || `giá trị ${i + 1}`}`}
              className="grid h-full w-7 place-items-center rounded-md outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:w-9"
              onClick={() => onChange(tags.filter((o) => o.id !== t.id))}
            >
              <X aria-hidden className="size-3.5" />
            </button>
          )}
        </span>
      ))}
      <SuggestInput
        aria-label={`Thêm giá trị ${label}`}
        className="h-7.5 w-auto min-w-24 flex-1 border-0 bg-transparent px-2 focus-visible:ring-0 pointer-coarse:h-9!"
        placeholder={placeholder}
        maxLength={200}
        suggestions={suggestions.filter((s) => !has(s))}
        value={draft}
        onPick={add}
        onChange={(text) => (text.includes(',') ? add(text) : setDraft(text))}
        onBlur={() => add(draft)}
        onKeyDown={(e) => {
          // Đang chọn một gợi ý bằng phím mũi tên thì để ô gợi ý tự xử lý.
          if (e.key === 'Enter' && !e.currentTarget.getAttribute('aria-activedescendant')) {
            e.preventDefault()
            add(draft)
          }
          if (e.key === 'Backspace' && !draft) {
            const last = tags.at(-1)
            if (last && !fixed?.has(last.id)) onChange(tags.slice(0, -1))
          }
        }}
      />
    </div>
  )
}
