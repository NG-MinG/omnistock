import { type Ref, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { tokens, variableOf } from './layout'

export type TextInputHandle = { insert: (variable: string) => void; focus: () => void }
type Props = {
  value: string
  onChange: (text: string) => void
  label: string
  invalid?: boolean
  describedBy?: string | undefined
  ref?: Ref<TextInputHandle>
}

/**
 * Ô một dòng có biến ở giữa chữ. Mỗi biến là một nhãn liền khối: xóa một lần là mất cả. React không
 * quản phần ruột, vì vẽ lại lúc đang gõ sẽ làm hỏng bộ gõ tiếng Việt.
 */
export function TextInput({ value, onChange, label, invalid, describedBy, ref }: Props) {
  const box = useRef<HTMLDivElement>(null)
  // Mở danh sách biến thì ô mất con trỏ, nên phải nhớ chỗ.
  const caret = useRef<Range | null>(null)

  useLayoutEffect(() => {
    if (box.current && read(box.current) !== value) draw(box.current, value)
  }, [value])

  useLayoutEffect(() => {
    const remember = () => {
      const selection = getSelection()
      if (!selection?.rangeCount) return
      const range = selection.getRangeAt(0)
      if (box.current?.contains(range.commonAncestorContainer)) caret.current = range.cloneRange()
    }
    document.addEventListener('selectionchange', remember)
    return () => document.removeEventListener('selectionchange', remember)
  }, [])

  function putCaret(range: Range) {
    caret.current = range.cloneRange()
    box.current?.focus()
    getSelection()?.removeAllRanges()
    getSelection()?.addRange(range)
  }

  useImperativeHandle(ref, () => ({
    focus() {
      const el = box.current
      if (!el) return
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      putCaret(range)
    },
    insert(variable) {
      const el = box.current
      if (!el) return
      let range = caret.current
      if (!range || !el.contains(range.commonAncestorContainer)) {
        range = document.createRange()
        range.selectNodeContents(el)
        range.collapse(false)
      }
      const added = chip(variable)
      range.deleteContents()
      range.insertNode(added)
      range.setStartAfter(added)
      range.collapse(true)
      putCaret(range)
      onChange(read(el))
    },
  }))

  return (
    // biome-ignore lint/a11y/useSemanticElements: ô nhập của trình duyệt không chứa được nhãn biến
    <div
      ref={box}
      role="textbox"
      tabIndex={0}
      contentEditable
      suppressContentEditableWarning
      aria-label={label}
      aria-multiline={false}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      spellCheck={false}
      className="min-h-10 whitespace-pre-wrap break-words rounded-lg border border-input bg-card px-3 py-2 text-base leading-relaxed outline-none transition-colors hover:border-off focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive md:text-sm pointer-coarse:min-h-11"
      onInput={(e) => onChange(read(e.currentTarget))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.preventDefault()
      }}
      onDrop={(e) => e.preventDefault()}
      onPaste={(e) => {
        e.preventDefault()
        const text = e.clipboardData.getData('text/plain').replace(/\s+/g, ' ')
        // Cách duy nhất chèn chữ mà Hoàn tác của trình duyệt vẫn chạy.
        document.execCommand('insertText', false, text)
      }}
    />
  )
}

const CHIP = 'mx-0.5 rounded-md bg-accent px-1.5 py-0.5 text-accent-foreground select-all'

function chip(variable: string) {
  const el = document.createElement('span')
  el.contentEditable = 'false'
  el.dataset.variable = variable
  el.className = CHIP
  el.textContent = variableOf(variable).label
  return el
}

function draw(box: HTMLElement, text: string) {
  box.replaceChildren(
    ...tokens(text).map((t) =>
      'variable' in t ? chip(t.variable) : document.createTextNode(t.text),
    ),
  )
}

function read(box: HTMLElement) {
  return [...box.childNodes]
    .map((node) =>
      node instanceof HTMLElement && node.dataset.variable
        ? `{{${node.dataset.variable}}}`
        : (node.textContent ?? ''),
    )
    .join('')
    .replace(/[\u00a0\n]/g, ' ')
}
