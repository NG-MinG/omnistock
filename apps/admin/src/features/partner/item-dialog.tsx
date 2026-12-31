import { useState } from 'react'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { SuggestInput } from '@/components/suggest-input'
import { Input } from '@/components/ui/input'
import { tidy } from '@/lib/table'
import type { TemplateRow } from './template'

type Props = {
  groups: string[]
  taken: (name: string) => boolean
  onAdd: (item: TemplateRow) => void
  onClose: () => void
}

export function ItemDialog({ groups, taken, onAdd, onClose }: Props) {
  const [item, setTemplateRow] = useState<TemplateRow>({
    group: groups.at(-1) ?? '',
    name: '',
    price: null,
    unit: '',
  })
  const change = (part: Partial<TemplateRow>) => setTemplateRow((now) => ({ ...now, ...part }))
  return (
    <ActionDialog
      title="Thêm mặt hàng"
      submitLabel="Thêm mặt hàng"
      onClose={onClose}
      onSubmit={async () => {
        const next = { ...item, group: tidy(item.group), name: tidy(item.name) }
        if (!next.group || !next.name) return 'Nhập nhóm và tên'
        if (next.price === null) return 'Nhập giá'
        if (next.price > 1_000_000_000) return 'Giá quá lớn'
        if (taken(next.name)) return `Mẫu đã có ${next.name}`
        onAdd({ ...next, unit: tidy(item.unit) })
        return undefined
      }}
    >
      <LabeledField label="Nhóm" required>
        {(c) => (
          <SuggestInput
            {...c}
            placeholder="Bánh kẹo"
            maxLength={100}
            suggestions={groups}
            value={item.group}
            onChange={(group) => change({ group })}
          />
        )}
      </LabeledField>
      <LabeledField label="Tên mặt hàng" required>
        {(c) => (
          <Input
            {...c}
            placeholder="Bánh quy bơ 200g"
            maxLength={200}
            autoComplete="off"
            value={item.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        )}
      </LabeledField>
      <LabeledField label="Giá gợi ý" required>
        {(c) => (
          <MoneyInput
            {...c}
            step={1000}
            value={item.price}
            onChange={(price) => change({ price })}
          />
        )}
      </LabeledField>
      <LabeledField label="Đơn vị" hint="Để trống là cái.">
        {(c) => (
          <Input
            {...c}
            placeholder="gói"
            maxLength={20}
            autoComplete="off"
            value={item.unit}
            onChange={(e) => change({ unit: e.target.value })}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
