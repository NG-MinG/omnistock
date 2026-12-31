import { useState } from 'react'
import type { Menu } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FoodTile } from '@/components/food-tile'
import { FormSection } from '@/components/form-section'
import { ItemName } from '@/components/item-name'
import { LabelPaper, type Paper, type Tag } from '@/components/label-paper'
import { Paged } from '@/components/pager'
import { Problem } from '@/components/problem'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatVnd, searchKey } from '@/lib/format'

const MAX_LABELS = 500

/** Chọn số tem từng loại rồi in. Chỉ hàng đã có mã. */
export function LabelSheet({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const [paper, setPaper] = useState<Paper>('tem')
  const [find, setFind] = useState('')
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<string>()
  const goods = menu.items.flatMap((i) => {
    const code = i.active && i.goods?.barcodes[0]
    return code ? [{ ...i, code }] : []
  })
  const tags = goods.flatMap((g): Tag[] => {
    const count = Number(counts[g.id])
    return Number.isInteger(count) && count > 0
      ? Array.from({ length: Math.min(count, MAX_LABELS) }, () => ({
          code: g.code,
          name: g.name,
          price: g.price,
        }))
      : []
  })
  const shown = goods.filter(
    (g) => searchKey(g.name).includes(searchKey(find)) || g.code === find.trim(),
  )
  return (
    <>
      <EditorSheet
        title="In tem mã vạch"
        submitLabel={tags.length > 0 ? `In ${tags.length} tem` : 'In tem'}
        dirty={false}
        saving={false}
        onSubmit={(e) => {
          e.preventDefault()
          const wrong =
            tags.length === 0
              ? 'Nhập số tem ở ít nhất một hàng'
              : tags.length > MAX_LABELS
                ? `Mỗi lần in tối đa ${MAX_LABELS} tem`
                : undefined
          setProblem(wrong)
          if (!wrong) window.print()
        }}
        onClose={onClose}
        notice={problem && <Problem>{problem}</Problem>}
      >
        <FormSection>
          <ChoiceGrid
            legend="Giấy"
            options={[
              { value: 'tem', label: 'Tem 40 × 30 mm' },
              { value: 'a4', label: 'Giấy A4' },
            ]}
            value={paper}
            onChange={setPaper}
          />
        </FormSection>
        <FormSection>
          {goods.length > 8 && (
            <Input
              type="search"
              aria-label="Tìm hàng"
              placeholder="Tìm hàng"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          )}
          <Paged rows={shown} label="hàng" filter={find} inset>
            {(rows) => (
              <ul className="divide-y">
                {rows.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 py-2">
                    <FoodTile kind="stock" size="sm" name={g.name} photoId={g.photoId} />
                    <span className="min-w-0 flex-1">
                      <ItemName className="font-normal" name={g.name} />
                      <span className="block text-muted-foreground text-xs tabular-nums">
                        {formatVnd(g.price)}
                      </span>
                    </span>
                    <UnitInput
                      aria-label={`Số tem ${g.name}`}
                      unit="tem"
                      width="w-44 shrink-0"
                      value={counts[g.id] ?? ''}
                      onChange={(e) =>
                        setCounts((now) => ({ ...now, [g.id]: e.target.value.replace(/\D/g, '') }))
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        </FormSection>
      </EditorSheet>
      <LabelPaper paper={paper} tags={tags} />
    </>
  )
}
