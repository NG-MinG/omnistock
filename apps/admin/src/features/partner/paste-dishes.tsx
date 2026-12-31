import { type FormEvent, useState } from 'react'
import type { Menu } from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { Problem } from '@/components/problem'
import { Figures, TableSource, WrongRows } from '@/components/table-import'
import { type NewItem, type Plan, planOf, RETAIL_SAMPLE, SAMPLE } from '@/lib/menu-table'

const NO_MENU: Menu = { categories: [], optionGroups: [], items: [], products: [] }
/** Mẫu chỉ giữ bốn cột này, nên bảng ví dụ cũng chỉ có hàng bán thường. */
const short = (rows: string[][]) =>
  rows
    .filter(([, , , , , , kind]) => !kind || kind === 'Kiểu bán')
    .map(([group = '', name = '', price = '', , unit = '']) => [group, name, price, unit])

type Props = { retail: boolean; onAdd: (rows: NewItem[]) => void; onClose: () => void }

export function PasteDishes({ retail, onAdd, onClose }: Props) {
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<Plan>()
  const [problem, setProblem] = useState<string>()
  const count = plan?.items.length ?? 0
  const special = plan?.items.filter(
    ({ measure, goods }) =>
      measure || goods?.service || goods?.tiers || goods?.warrantyMonths !== undefined,
  ).length
  function read(source: string) {
    setText(source)
    const result = planOf(source, NO_MENU, retail)
    setPlan(typeof result === 'string' ? undefined : result)
    setProblem(typeof result === 'string' ? result : undefined)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    // Phiếu này nằm trong phiếu mẫu: không để phiếu ngoài tưởng là bấm lưu.
    e.stopPropagation()
    if (!plan) return read(text)
    onAdd(plan.items)
    onClose()
  }
  return (
    <EditorSheet
      title="Dán bảng món"
      submitLabel={!plan ? 'Xem trước' : count > 0 ? `Đưa ${count} dòng vào mẫu` : 'Đóng'}
      dirty={!!text && (!plan || count > 0)}
      saving={false}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      {plan ? (
        <>
          <Figures
            of={[
              ['Sẽ thêm', count],
              ['Nhóm', plan.newGroups.length],
              ['Bỏ qua', plan.skipped.length],
              ['Lỗi', plan.wrong.length],
            ]}
          />
          <WrongRows rows={plan.wrong} onBack={() => setPlan(undefined)} />
          {plan.cheap > 0 && (
            <p className="text-sm">{plan.cheap} giá dưới 1.000 ₫, xem lại có thiếu số 0 không.</p>
          )}
          {!!special && (
            <p className="text-sm">
              {special} dòng có kiểu bán, giá sỉ hoặc bảo hành. Mẫu chỉ giữ tên, giá, đơn vị.
            </p>
          )}
        </>
      ) : (
        <TableSource
          hint="Cột: Nhóm, Tên, Giá, Đơn vị. Tên đã có trong mẫu thì thay bằng dòng mới."
          placeholder={'Nhóm\tTên\tGiá\tĐơn vị\nCà phê\tCà phê sữa đá\t25000\t'}
          sample={{ name: 'mau-quan', rows: short(retail ? RETAIL_SAMPLE : SAMPLE) }}
          text={text}
          onText={setText}
          onRead={read}
          onProblem={setProblem}
        />
      )}
    </EditorSheet>
  )
}
