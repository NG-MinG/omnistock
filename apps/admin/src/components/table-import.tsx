import { Download, FileUp } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { downloadCsv } from '@/lib/csv'
import { decode, type Left, MAX_ROWS } from '@/lib/table'

const MAX_FILE = 2_000_000

/** Nút chọn tệp của trình duyệt, mang hình của nút phụ. */
export function FileButton(props: {
  accept: string
  onChoose: (file: File) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    // Ô chọn tệp chỉ ẩn khỏi mắt, nên phải có một chỗ đứng để không kéo dài trang.
    <span className="relative inline-flex">
      <input
        id={id}
        type="file"
        accept={props.accept}
        className="peer sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) props.onChoose(file)
          e.target.value = '' // sửa tệp rồi chọn lại đúng tên đó vẫn phải đọc
        }}
      />
      <label
        htmlFor={id}
        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-card px-4 font-normal text-sm transition-colors hover:bg-accent peer-focus-visible:ring-3 peer-focus-visible:ring-ring"
      >
        <FileUp aria-hidden className="size-4" />
        {props.children}
      </label>
    </span>
  )
}

/** Dán bảng, hoặc chọn tệp CSV rồi đọc luôn. */
export function TableSource(props: {
  hint: string
  placeholder: string
  sample: { name: string; rows: string[][] }
  text: string
  onText: (text: string) => void
  onRead: (text: string) => void
  onProblem: (problem: string) => void
}) {
  async function choose(file: File) {
    if (file.size > MAX_FILE) {
      return props.onProblem(`Tệp quá lớn. Mỗi lần nhập tối đa ${MAX_ROWS} dòng.`)
    }
    const result = decode(new Uint8Array(await file.arrayBuffer()))
    if ('problem' in result) props.onProblem(result.problem)
    else props.onRead(result.text)
  }
  return (
    <FormSection>
      <LabeledField label="Dán bảng" hint={props.hint}>
        {(c) => (
          <Textarea
            {...c}
            className="field-sizing-fixed h-56 overflow-auto whitespace-pre"
            placeholder={props.placeholder}
            value={props.text}
            onChange={(e) => props.onText(e.target.value)}
          />
        )}
      </LabeledField>
      <div className="flex flex-wrap gap-2">
        <FileButton accept=".csv,.txt,.tsv,.xlsx,.xls" onChoose={(file) => void choose(file)}>
          Chọn tệp CSV
        </FileButton>
        <Button
          type="button"
          variant="ghost"
          onClick={() => downloadCsv(props.sample.name, props.sample.rows)}
        >
          <Download aria-hidden />
          Tải tệp mẫu
        </Button>
      </div>
    </FormSection>
  )
}

/** Bốn con số tóm tắt bảng vừa đọc; số đầu là thứ sẽ thêm. */
export function Figures({ of }: { of: [label: string, count: number][] }) {
  return (
    <dl className="grid grid-cols-4 divide-x rounded-tile border bg-card py-3 text-center">
      {of.map(([label, count], i) => (
        <div key={label} className="flex flex-col-reverse px-1">
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className={`display text-2xl tabular-nums ${i === 0 ? 'text-primary' : ''}`}>
            {count}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Dòng lỗi đứng trước, vì là việc duy nhất người dùng phải sửa. */
export function WrongRows({ rows, onBack }: { rows: Left[]; onBack: (() => void) | undefined }) {
  if (rows.length === 0) {
    // Vẫn phải quay lại sửa được, và phần xem trước dài cần một chỗ dừng cho phím Tab.
    return (
      onBack && (
        <Button type="button" variant="outline" className="justify-self-start" onClick={onBack}>
          Sửa bảng
        </Button>
      )
    )
  }
  return (
    <FormSection
      title="Dòng lỗi, chưa thêm"
      action={
        onBack && (
          <Button type="button" variant="ghost" className="-my-2" onClick={onBack}>
            Sửa bảng
          </Button>
        )
      }
    >
      <TableRows rows={rows} />
    </FormSection>
  )
}

export function TableRows({ rows }: { rows: Left[] }) {
  return (
    <ul className="-my-2 divide-y">
      {rows.map((r) => (
        <li key={r.line} className="flex gap-3 py-2">
          <span className="w-14 shrink-0 text-muted-foreground tabular-nums">Dòng {r.line}</span>
          <span className="min-w-0 break-words">
            {r.name && <span className="font-normal">{r.name}</span>}
            <span className="block text-muted-foreground text-sm">{r.why}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
