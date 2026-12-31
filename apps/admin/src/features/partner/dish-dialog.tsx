import { useState } from 'react'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { SuggestInput } from '@/components/suggest-input'
import { Input } from '@/components/ui/input'
import { tidy } from '@/lib/table'
import type { Dish } from './template'

type Props = {
  thing: string
  groups: string[]
  taken: (name: string) => boolean
  onAdd: (dish: Dish) => void
  onClose: () => void
}

export function DishDialog({ thing, groups, taken, onAdd, onClose }: Props) {
  const [dish, setDish] = useState<Dish>({
    group: groups.at(-1) ?? '',
    name: '',
    price: null,
    unit: '',
  })
  const change = (part: Partial<Dish>) => setDish((now) => ({ ...now, ...part }))
  return (
    <ActionDialog
      title={`Thêm ${thing}`}
      submitLabel={`Thêm ${thing}`}
      onClose={onClose}
      onSubmit={async () => {
        const next = { ...dish, group: tidy(dish.group), name: tidy(dish.name) }
        if (!next.group || !next.name) return 'Nhập nhóm và tên'
        if (next.price === null) return 'Nhập giá'
        if (next.price > 1_000_000_000) return 'Giá quá lớn'
        if (taken(next.name)) return `Mẫu đã có ${next.name}`
        onAdd({ ...next, unit: tidy(dish.unit) })
        return undefined
      }}
    >
      <LabeledField label="Nhóm" required>
        {(c) => (
          <SuggestInput
            {...c}
            placeholder="Cà phê"
            maxLength={100}
            suggestions={groups}
            value={dish.group}
            onChange={(group) => change({ group })}
          />
        )}
      </LabeledField>
      <LabeledField label={`Tên ${thing}`} required>
        {(c) => (
          <Input
            {...c}
            placeholder="Cà phê sữa đá"
            maxLength={200}
            autoComplete="off"
            value={dish.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        )}
      </LabeledField>
      <LabeledField label="Giá gợi ý" required>
        {(c) => (
          <MoneyInput
            {...c}
            step={1000}
            value={dish.price}
            onChange={(price) => change({ price })}
          />
        )}
      </LabeledField>
      <LabeledField label="Đơn vị" hint="Chỉ ghi cho hàng bán nguyên món, có đếm tồn kho.">
        {(c) => (
          <Input
            {...c}
            placeholder="chai"
            maxLength={20}
            autoComplete="off"
            value={dish.unit}
            onChange={(e) => change({ unit: e.target.value })}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
