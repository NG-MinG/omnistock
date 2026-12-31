import type { ComingBack } from './settle'

/** Máy nào đang về: chỉ hỏi khi khách còn giữ lại một phần. */
export function SerialPicker(props: { machine: ComingBack; onToggle: (id: string) => void }) {
  const { machine: m } = props
  const fixed = m.required === m.serials.length
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="pb-2 font-normal text-sm">
        Serial {m.name}
        {!fixed && ` (${m.picked.length}/${m.quantity})`}
      </legend>
      <div className="flex min-w-0 flex-wrap gap-1.5">
        {m.serials.map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip max-w-full"
            aria-pressed={m.picked.includes(s.id)}
            disabled={fixed}
            onClick={() => props.onToggle(s.id)}
          >
            <span className="truncate tabular-nums" title={s.serial}>
              {s.serial}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}
