import { FolderOpen, X } from 'lucide-react'
import type { Menu } from '@/api/generated/api'
import { FoodTile, tileKind } from '@/components/food-tile'
import { FormSection } from '@/components/form-section'
import { IconTile } from '@/components/icon-tile'
import { LabeledField } from '@/components/labeled-field'
import { Paged } from '@/components/pager'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { UnitInput } from '@/components/unit-input'
import { say } from '@/lib/wording'
import { cleanPercent, exampleText, MOST_RATES, newRate, permilleOf, type RateRow } from './formula'
import { menuChoices, targetOf } from './menu-choices'

type Props = { menu: Menu; rows: RateRow[]; onChange: (rows: RateRow[]) => void }

export function RateFields({ menu, rows, onChange }: Props) {
  const photos = new Map(menu.items.map((i) => [i.id, i]))
  const used = new Set(rows.map((r) => r.itemId ?? r.categoryId ?? ''))
  return (
    <FormSection>
      <LabeledField
        label={say('Thêm món hoặc nhóm')}
        hint={say(
          'Áp cho mọi hạng. Món có mức riêng thì không theo mức của nhóm. 0% là không tích.',
        )}
      >
        {(c) => (
          <PickOne
            {...c}
            value=""
            placeholder={say('Chọn món hoặc cả nhóm')}
            disabled={rows.length >= MOST_RATES}
            options={menuChoices(menu, used, true)}
            onChange={(picked) => onChange([newRate(targetOf(menu, picked)), ...rows])}
          />
        )}
      </LabeledField>
      {rows.length > 0 && (
        <Paged rows={rows} label={say('mức riêng')} inset>
          {(page) => (
            <ul aria-label="Mức riêng đang đặt" className="divide-y">
              {page.map((r) => {
                const item = r.itemId ? photos.get(r.itemId) : undefined
                const name = r.categoryId ? `Cả nhóm ${r.name}` : r.name
                const permille = permilleOf(r.percent)
                return (
                  <li
                    key={r.key}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[auto_minmax(0,1fr)_10rem_auto]"
                  >
                    {r.categoryId ? (
                      <IconTile icon={FolderOpen} />
                    ) : (
                      <FoodTile
                        kind={tileKind(item?.goods)}
                        size="sm"
                        name={r.name}
                        photoId={item?.photoId}
                      />
                    )}
                    <span className="min-w-0">
                      <span className="line-clamp-2 break-words" title={name}>
                        {name}
                      </span>
                      <span className="block text-muted-foreground text-xs tabular-nums">
                        {permille !== null && exampleText(permille)}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="sm:order-last"
                      aria-label={`Bỏ mức riêng của ${name}`}
                      onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
                    >
                      <X aria-hidden />
                    </Button>
                    <div className="col-start-2 sm:col-start-auto">
                      <UnitInput
                        aria-label={`Mức của ${name}`}
                        placeholder="0,5"
                        inputMode="decimal"
                        unit="%"
                        width="w-40!"
                        max={20}
                        maxLength={4}
                        value={r.percent}
                        onChange={(e) => {
                          const percent = cleanPercent(e.target.value)
                          onChange(rows.map((x) => (x.key === r.key ? { ...x, percent } : x)))
                        }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Paged>
      )}
    </FormSection>
  )
}
