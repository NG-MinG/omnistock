import { type ReactNode, useRef, useState } from 'react'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { Problem } from '@/components/problem'
import { Figures, TableRows, TableSource, WrongRows } from '@/components/table-import'
import { toast } from '@/components/ui/toast'
import { formatVnd } from '@/lib/format'
import type { Left } from '@/lib/table'
import { useSaving } from '@/lib/use-saving'

export type RowPlan<T> = { rows: T[]; repeated: Left[]; wrong: Left[] }

type Props<T> = {
  title: string
  /** "khách": thứ đang nhập, dùng cho nút và tên phần. */
  thing: string
  hint: string
  placeholder: string
  sample: { name: string; rows: string[][] }
  read: (source: string) => RowPlan<T> | string
  /**
   * Ghi một dòng. `idOf` trả cùng một mã cho cùng một tên, nên bấm lại sau khi đứt mạng không ghi
   * hai lần. Trả lý do nếu máy chủ đã có thứ này: cả dòng bị bỏ qua.
   */
  add: (row: T, idOf: (key: string) => string) => Promise<string | undefined>
  figure: { label: string; of: (row: T) => boolean }
  children: (row: T) => ReactNode
  onClose: () => void
}

/** Dán bảng, xem trước, rồi ghi lần lượt từng dòng. */
export function RowImport<T extends { line: number; name: string }>(props: Props<T>) {
  const { thing, figure, onClose } = props
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<RowPlan<T> | null>(null)
  const [unread, setUnread] = useState<string>()
  const [done, setDone] = useState(0)
  const [taken, setTaken] = useState<Left[]>([])
  const ids = useRef(new Map<string, string>())
  const idOf = (key: string) => {
    const id = ids.current.get(key) ?? crypto.randomUUID()
    ids.current.set(key, id)
    return id
  }
  const count = plan?.rows.length ?? 0
  const started = done > 0 || ids.current.size > 0

  function read(source: string) {
    setText(source)
    const result = props.read(source)
    setPlan(typeof result === 'string' ? null : result)
    setUnread(typeof result === 'string' ? result : undefined)
  }

  const { saving, problem, submit } = useSaving(async () => {
    setUnread(undefined)
    if (!plan) {
      read(text)
      return
    }
    if (count === 0 || done === count) {
      onClose()
      return
    }
    for (const [i, row] of plan.rows.entries()) {
      if (i < done) continue
      const why = await props.add(row, idOf)
      if (why) setTaken((now) => [...now, { line: row.line, name: row.name, why }])
      setDone(i + 1)
    }
    toast.add({ type: 'success', title: `Đã nhập xong bảng ${thing}` })
  })

  const finished = count > 0 && done === count && !saving
  const trouble = unread ?? (problem && `${problem} Bấm lại, không bị trùng.`)
  return (
    <EditorSheet
      title={props.title}
      submitLabel={
        !plan
          ? 'Xem trước'
          : count === 0 || finished
            ? 'Đóng'
            : saving
              ? `Đã xong ${done}/${count}`
              : `${started ? 'Thêm tiếp' : 'Thêm'} ${count - done} ${thing}`
      }
      dirty={!!text && !finished && (!plan || count > 0)}
      saving={saving}
      notice={trouble && <Problem>{trouble}</Problem>}
      onSubmit={submit}
      onClose={onClose}
    >
      {!plan ? (
        <TableSource
          hint={props.hint}
          placeholder={props.placeholder}
          sample={props.sample}
          text={text}
          onText={setText}
          onRead={read}
          onProblem={setUnread}
        />
      ) : (
        <>
          <Figures
            of={[
              finished ? ['Đã thêm', count - taken.length] : ['Sẽ thêm', count],
              [figure.label, plan.rows.filter(figure.of).length],
              ['Bỏ qua', plan.repeated.length + taken.length],
              ['Lỗi', plan.wrong.length],
            ]}
          />
          <WrongRows
            rows={plan.wrong}
            onBack={saving || started ? undefined : () => setPlan(null)}
          />
          {plan.repeated.length + taken.length > 0 && (
            <FormSection title="Bỏ qua, không đổi gì">
              <TableRows rows={[...plan.repeated, ...taken]} />
            </FormSection>
          )}
          {count > 0 && !finished && (
            <FormSection title={thing.charAt(0).toLocaleUpperCase('vi') + thing.slice(1)}>
              <ul className="-my-2 divide-y">
                {plan.rows.map((row) => (
                  <li key={row.line} className="flex justify-between gap-4 py-2">
                    {props.children(row)}
                  </li>
                ))}
              </ul>
            </FormSection>
          )}
        </>
      )}
    </EditorSheet>
  )
}

/** Tên, số điện thoại bên trái; số đang nợ bên phải. */
export function OwingRow({ name, phone, debt }: { name: string; phone: string; debt: number }) {
  return (
    <>
      <span className="min-w-0 break-words">
        {name}
        {phone && <span className="block text-muted-foreground text-xs tabular-nums">{phone}</span>}
      </span>
      {debt > 0 && <span className="shrink-0 font-normal tabular-nums">nợ {formatVnd(debt)}</span>}
    </>
  )
}
