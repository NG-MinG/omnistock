import { ArrowRight } from 'lucide-react'
import { useId } from 'react'
import { Checkbox } from '@/components/ui/checkbox'

export type ChangeRow = {
  key: string
  label: string
  from: string
  to: string
  /** Điều phải biết trước khi áp. */
  note?: string
  /** Chữ nhiều dòng thì cũ, mới xếp trên dưới. */
  long?: boolean
}

type Props = {
  label: string
  rows: ChangeRow[]
  /** Truyền vào thì bỏ chọn được từng dòng. */
  kept?: { without: string[]; onChange: (without: string[]) => void }
}

/** Những gì sẽ đổi hoặc đã đổi: tên, cũ, mới. */
export function ChangeList({ label, rows, kept }: Props) {
  const id = useId()
  return (
    <ul aria-label={label} className="divide-y">
      {rows.map(({ key, label: name, from, to, note, long }) => {
        const on = !kept?.without.includes(key)
        const text = (
          <>
            <span className="block font-normal">{name}</span>
            <span
              className={`flex gap-x-2 text-muted-foreground tabular-nums [overflow-wrap:anywhere] ${long ? 'flex-col whitespace-pre-line' : 'flex-wrap items-center'} ${on ? '' : 'line-through'}`}
            >
              <span>{from}</span>
              <ArrowRight
                aria-label="thành"
                className={`size-3.5 shrink-0 ${long ? 'my-1 rotate-90' : ''}`}
              />
              <span className="font-medium text-foreground">{to}</span>
            </span>
            {note && <span className="block text-muted-foreground text-sm">{note}</span>}
          </>
        )
        return (
          <li key={key} className="py-2.5 first:pt-0 last:pb-0">
            {kept ? (
              <label htmlFor={`${id}${key}`} className="flex cursor-pointer items-start gap-3">
                <Checkbox
                  id={`${id}${key}`}
                  className="mt-0.5"
                  checked={on}
                  onCheckedChange={(next) =>
                    kept.onChange(
                      next ? kept.without.filter((k) => k !== key) : [...kept.without, key],
                    )
                  }
                />
                <span className="min-w-0 flex-1">{text}</span>
              </label>
            ) : (
              text
            )}
          </li>
        )
      })}
    </ul>
  )
}
