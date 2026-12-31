import { type FormEvent, useRef, useState } from 'react'
import { type Menu, putCategory, putItem } from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { Problem } from '@/components/problem'
import { Figures, TableRows, TableSource, WrongRows } from '@/components/table-import'
import { toast } from '@/components/ui/toast'
import { errorText } from '@/lib/form'
import { formatVnd } from '@/lib/format'
import { type NewItem, type Plan, planOf, RETAIL_SAMPLE, SAMPLE } from '@/lib/menu-table'
import { sameKey } from '@/lib/table'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { useMenuCache } from './menu-cache'

/** Dán bảng, xem trước, rồi thêm từng món qua đúng API thêm món. */
export function ImportSheet({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const cache = useMenuCache()
  // Giữ thực đơn lúc mở phiếu: đang thêm dở mà tải lại thì kế hoạch và mã món không được đổi.
  const [before] = useState(menu)
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [problem, setProblem] = useState<string>()
  const [done, setDone] = useState(0)
  const [saving, setSaving] = useState(false)
  // Mã sinh một lần cho mỗi món, nên bấm lại sau khi đứt mạng không thêm hai lần.
  const ids = useRef(new Map<string, string>())
  const idOf = (key: string) => {
    const id = ids.current.get(key) ?? crypto.randomUUID()
    ids.current.set(key, id)
    return id
  }

  function read(source: string) {
    setText(source)
    const result = planOf(source, before, retail)
    setPlan(typeof result === 'string' ? null : result)
    setProblem(typeof result === 'string' ? result : undefined)
  }

  const retail = useTenant().trade === 'RETAIL'
  async function add({ items, newGroups }: Plan) {
    const groupIds = new Map(before.categories.map((c) => [sameKey(c.name), c.id]))
    const after = (list: { position: number }[]) => 1 + Math.max(-1, ...list.map((x) => x.position))
    const nextGroup = after(before.categories)
    const nextItem = after([...before.items, ...before.products])
    for (const [i, name] of newGroups.entries()) {
      const id = idOf(`nhóm ${sameKey(name)}`)
      groupIds.set(sameKey(name), id)
      if (done === 0) await putCategory(id, { id, name, position: nextGroup + i, active: true })
    }
    for (const [i, item] of items.entries()) {
      if (i < done) continue
      const id = idOf(`món ${sameKey(item.name)}`)
      await putItem(id, {
        id,
        categoryId: groupIds.get(sameKey(item.group)) ?? '',
        name: item.name,
        description: item.description || null,
        price: item.price,
        position: nextItem + i,
        active: true,
        optionGroupIds: [],
        parts: [],
        ...(item.goods && { goods: item.goods }),
        ...(item.measure && { measure: item.measure }),
      })
      setDone(i + 1)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!plan) return read(text)
    if (plan.items.length === 0) return onClose()
    setSaving(true)
    setProblem(undefined)
    try {
      await add(plan)
      toast.add({ type: 'success', title: say(`Đã thêm ${plan.items.length} món`) })
      onClose()
    } catch (error) {
      setProblem(`${errorText(error)} Bấm lại để thêm tiếp, không bị trùng.`)
    } finally {
      setSaving(false)
      void cache.changed()
    }
  }

  const count = plan?.items.length ?? 0
  return (
    <EditorSheet
      title={say('Nhập thực đơn từ Excel')}
      submitLabel={
        !plan
          ? 'Xem trước'
          : saving
            ? say(`Đã thêm ${done}/${count} món`)
            : count > 0
              ? say(`Thêm ${done > 0 ? 'tiếp ' : ''}${count - done} món`)
              : 'Đóng'
      }
      dirty={!!text && (!plan || count > 0)}
      saving={saving}
      notice={problem && <Problem>{problem}</Problem>}
      onSubmit={submit}
      onClose={onClose}
    >
      {plan ? (
        <Preview plan={plan} locked={saving || done > 0} onBack={() => setPlan(null)} />
      ) : (
        <TableSource
          hint="Cần có cột Nhóm, Tên, Giá. Cột khác xem ở tệp mẫu."
          placeholder={say('Món chính\tPhở bò\t50.000\nMón chính\tBún chả\t45.000')}
          sample={{ name: 'thuc-don-mau.csv', rows: retail ? RETAIL_SAMPLE : SAMPLE }}
          text={text}
          onText={setText}
          onRead={read}
          onProblem={setProblem}
        />
      )}
    </EditorSheet>
  )
}

function Preview({ plan, locked, onBack }: { plan: Plan; locked: boolean; onBack: () => void }) {
  const { items, newGroups, skipped, wrong, cheap } = plan
  const groups = [...new Set(items.map((i) => i.group))]
  return (
    <>
      <Figures
        of={[
          [say('Món mới'), items.length],
          ['Nhóm mới', newGroups.length],
          ['Trùng', skipped.length],
          ['Lỗi', wrong.length],
        ]}
      />
      <WrongRows rows={wrong} onBack={locked ? undefined : onBack} />
      {cheap > 0 && (
        <Problem tone="attention">
          {cheap}
          {say(' món giá dưới ')}
          {formatVnd(1000)}. Xem lại có thiếu ba số 0 không.
        </Problem>
      )}
      {groups.map((group) => {
        const list = items.filter((i) => i.group === group)
        return (
          <FormSection key={group} title={group} action={<Count of={list} />}>
            <ul className="-my-2 divide-y">
              {list.map((i) => (
                <li key={i.line} className="flex justify-between gap-4 py-2">
                  <span className="min-w-0 break-words">
                    {i.name}
                    {i.goods && (
                      <span className="block text-muted-foreground text-xs">{detailOf(i)}</span>
                    )}
                  </span>
                  <span className="shrink-0 font-normal tabular-nums">{formatVnd(i.price)}</span>
                </li>
              ))}
            </ul>
          </FormSection>
        )
      })}
      {skipped.length > 0 && (
        <FormSection title="Trùng, không thêm">
          <TableRows rows={skipped} />
        </FormSection>
      )}
    </>
  )
}

const detailOf = ({ goods, measure }: NewItem) =>
  goods &&
  [
    `${measure ? 'cân ' : ''}theo ${goods.unit}`,
    goods.service && 'dịch vụ',
    ...goods.barcodes,
    ...(goods.tiers ?? []).map((t) => `từ ${t.from}: ${formatVnd(t.price)}`),
    goods.warrantyMonths !== undefined && `serial, bảo hành ${goods.warrantyMonths} tháng`,
  ]
    .filter(Boolean)
    .join(', ')

const Count = ({ of }: { of: NewItem[] }) => (
  <span className="text-muted-foreground text-sm tabular-nums">{of.length}</span>
)
