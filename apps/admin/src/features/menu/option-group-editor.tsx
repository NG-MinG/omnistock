import { zodResolver } from '@hookform/resolvers/zod'
import { Ellipsis, Plus, Trash2 } from 'lucide-react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { z } from 'zod'
import { type OptionGroupView, OptionViewNotSoldOnItem, putOptionGroup } from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { channelOf, channelsFor, type SalesChannel } from '@/lib/channels'
import { useVersionedSave } from '@/lib/versioned-save'
import { say, servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { price } from './item-editor'
import { useMenuCache } from './menu-cache'

const count = z.number({ error: 'Nhập một số' }).int('Nhập số nguyên')
const schema = z
  .object({
    name: z.string().trim().min(1, 'Nhập tên nhóm').max(100, 'Tối đa 100 ký tự'),
    minSelect: count.min(0, 'Từ 0 trở lên'),
    maxSelect: count.min(1, 'Từ 1 trở lên'),
    options: z
      .array(
        z.object({
          id: z.string(),
          name: z.string().trim().min(1, 'Nhập tên tùy chọn').max(100, 'Tối đa 100 ký tự'),
          price,
          notSoldOn: z.array(z.enum(OptionViewNotSoldOnItem)),
        }),
      )
      .max(100),
  })
  .refine((v) => v.minSelect <= v.maxSelect, {
    path: ['minSelect'],
    message: 'Không được nhiều hơn số tối đa',
  })
  .refine((v) => v.maxSelect <= v.options.length, {
    path: ['maxSelect'],
    message: 'Không được nhiều hơn số tùy chọn bên dưới',
  })
type Values = z.infer<typeof schema>

const toForm = (g: OptionGroupView): Values => ({
  name: g.name,
  minSelect: g.minSelect,
  maxSelect: g.maxSelect,
  options: g.options,
})
const newOption = () => ({
  id: crypto.randomUUID(),
  name: '',
  price: 0,
  notSoldOn: [] as SalesChannel[],
})

type Props = { id: string; original: OptionGroupView | null; onClose: () => void }

export function OptionGroupEditor({ id, original, onClose }: Props) {
  const cache = useMenuCache()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : { name: '', minSelect: 0, maxSelect: 1, options: [newOption()] },
  })
  const options = useFieldArray({ control: form.control, name: 'options', keyName: 'key' })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, OptionGroupView>({
    form,
    original,
    toForm,
    save: (values, version) => putOptionGroup(id, { ...values, id, version }),
    reload: async () => (await cache.latest()).optionGroups.find((g) => g.id === id) ?? null,
    describe: (g) => `${g.name}: ${g.options.map((o) => o.name).join(', ')}`,
    onSaved: async () => {
      await cache.changed()
      onClose()
    },
  })
  return (
    <EditorSheet
      title={original ? 'Sửa nhóm tùy chọn' : 'Thêm nhóm tùy chọn'}
      description={say('Đổi ở đây là đổi cho mọi món đang dùng nhóm này.')}
      submitLabel="Lưu nhóm tùy chọn"
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
    >
      <FormSection>
        <LabeledField
          label="Tên nhóm"
          required
          hint="Ví dụ: Cỡ ly, Topping"
          error={errors.name?.message}
        >
          {(c) => (
            <Input placeholder="Cỡ ly" {...c} autoComplete="off" {...form.register('name')} />
          )}
        </LabeledField>
        <div className="grid grid-cols-2 gap-3">
          <LabeledField
            label="Khách chọn ít nhất"
            required
            hint="0 là không bắt buộc"
            error={errors.minSelect?.message}
          >
            {(c) => (
              <UnitInput
                {...c}
                unit=""
                width="w-full"
                {...form.register('minSelect', { valueAsNumber: true })}
              />
            )}
          </LabeledField>
          <LabeledField label="Nhiều nhất" required error={errors.maxSelect?.message}>
            {(c) => (
              <UnitInput
                {...c}
                unit=""
                width="w-full"
                {...form.register('maxSelect', { valueAsNumber: true })}
              />
            )}
          </LabeledField>
        </div>
      </FormSection>
      <FormSection
        title="Các tùy chọn"
        action={<span className="pr-13 text-muted-foreground text-xs">Giá cộng thêm</span>}
      >
        <div className="grid gap-2">
          {options.fields.map((option, i) => {
            const problem = errors.options?.[i]
            return (
              <div
                key={option.key}
                className="grid grid-cols-[minmax(0,1fr)_8.5rem_auto] sm:grid-cols-[minmax(0,1fr)_13.5rem_auto] items-start gap-2"
              >
                <div>
                  <Input
                    aria-label={`Tên tùy chọn ${i + 1}`}
                    placeholder={i === 0 ? 'Vừa' : 'Lớn'}
                    aria-invalid={!!problem?.name}
                    autoComplete="off"
                    {...form.register(`options.${i}.name`)}
                  />
                  {(problem?.name ?? problem?.price) && (
                    <p role="alert" className="pt-1 text-destructive">
                      {problem?.name?.message ?? problem?.price?.message}
                    </p>
                  )}
                </div>
                <Controller
                  control={form.control}
                  name={`options.${i}.price`}
                  render={({ field }) => (
                    <MoneyInput
                      placeholder="0"
                      step={1000}
                      {...field}
                      aria-label={`Giá cộng thêm của tùy chọn ${i + 1}`}
                      aria-invalid={!!problem?.price}
                    />
                  )}
                />
                <Controller
                  control={form.control}
                  name={`options.${i}.notSoldOn`}
                  render={({ field }) => (
                    <OptionMenu
                      name={`tùy chọn ${i + 1}`}
                      off={field.value}
                      onOff={field.onChange}
                      {...(options.fields.length > 1 && { onRemove: () => options.remove(i) })}
                    />
                  )}
                />
              </div>
            )
          })}
          <Button
            type="button"
            variant="ghost"
            className="-ml-2 justify-self-start text-primary"
            onClick={() => options.append(newOption())}
          >
            <Plus aria-hidden />
            Thêm tùy chọn
          </Button>
        </div>
      </FormSection>
    </EditorSheet>
  )
}

type OptionMenuProps = {
  name: string
  off: SalesChannel[]
  onOff: (off: SalesChannel[]) => void
  onRemove?: () => void
}

/** Kênh nào không bán thì ghi ngay dưới hàng, để không phải mở menu mới biết. */
function OptionMenu({ name, off, onOff, onRemove }: OptionMenuProps) {
  const channels = channelsFor(servesFood(useTenant().trade))
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button type="button" variant="ghost" size="icon" aria-label={`Kênh bán, bỏ ${name}`} />
          }
        >
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Bán ở kênh</DropdownMenuLabel>
            {channels.map((c) => (
              <DropdownMenuCheckboxItem
                key={c.value}
                className="min-h-9 pl-2.5"
                checked={!off.includes(c.value)}
                closeOnClick={false}
                onCheckedChange={(on) =>
                  onOff(on ? off.filter((v) => v !== c.value) : [...off, c.value])
                }
              >
                {c.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
          {onRemove && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onRemove}>
                <Trash2 aria-hidden />
                Bỏ tùy chọn này
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {off.length > 0 && (
        <p className="col-span-full text-muted-foreground text-xs">
          Không bán: {off.map((c) => channelOf(c).label).join(', ')}
        </p>
      )}
    </>
  )
}
