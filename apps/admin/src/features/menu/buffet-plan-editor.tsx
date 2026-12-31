import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  type BuffetPlanView,
  type CategoryView,
  listBuffetPlans,
  putBuffetPlan,
} from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { CheckGrid } from '@/components/check-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { useVersionedSave } from '@/lib/versioned-save'
import { say } from '@/lib/wording'

const MOST_TICKETS = 10
const SHORTEST = 30
const LONGEST = 300

const schema = z
  .object({
    name: z.string().trim().min(1, 'Nhập tên loại vé').max(60, 'Tối đa 60 ký tự'),
    tickets: z.array(
      z.object({
        itemId: z.string(),
        name: z.string().trim().min(1, 'Nhập tên vé').max(100, 'Tối đa 100 ký tự'),
        price: z
          .number()
          .int()
          .min(0)
          .nullable()
          .refine((v): boolean => v !== null, 'Nhập giá, vé miễn phí thì nhập 0'),
        version: z.number().nullable(),
      }),
    ),
    /** Tắt là ngồi bao lâu cũng được. */
    timed: z.boolean(),
    minutes: z.string(),
    lastOrder: z.string(),
    categoryIds: z.array(z.string()).min(1, 'Chọn ít nhất một nhóm'),
    active: z.boolean(),
  })
  .superRefine((v, c) => {
    if (!v.timed) return
    const minutes = Number(v.minutes)
    const last = Number(v.lastOrder)
    if (!(minutes >= SHORTEST && minutes <= LONGEST)) {
      c.addIssue({
        code: 'custom',
        path: ['minutes'],
        message: `Từ ${SHORTEST} tới ${LONGEST} phút`,
      })
    }
    if (last > 60 || last >= minutes) {
      c.addIssue({
        code: 'custom',
        path: ['lastOrder'],
        message: 'Tối đa 60 phút và ngắn hơn giờ ăn',
      })
    }
  })
type Values = z.infer<typeof schema>

const newTicket = (name = '') => ({
  itemId: crypto.randomUUID(),
  name,
  price: null as number | null,
  version: null as number | null,
})

const toForm = (p: BuffetPlanView): Values => ({
  name: p.name,
  tickets: p.tickets.map((t) => ({ ...t, version: t.version ?? null })),
  timed: p.minutes != null,
  minutes: `${p.minutes ?? 120}`,
  lastOrder: `${p.minutes != null ? p.lastOrderMinutes : 20}`,
  categoryIds: p.categoryIds,
  active: p.active,
})

type Props = {
  id: string
  original: BuffetPlanView | null
  categories: CategoryView[]
  onClose: () => void
}

export function BuffetPlanEditor({ id, original, categories, onClose }: Props) {
  const queries = useQueryClient()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : {
          name: '',
          tickets: [newTicket('Người lớn'), newTicket('Trẻ em')],
          timed: true,
          minutes: '120',
          lastOrder: '20',
          categoryIds: [],
          active: true,
        },
  })
  const tickets = useFieldArray({ control: form.control, name: 'tickets', keyName: 'key' })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, BuffetPlanView>({
    form,
    original,
    toForm,
    save: ({ timed, minutes, lastOrder, ...v }, version) =>
      putBuffetPlan(id, {
        ...v,
        // Ô trống đã bị phiếu chặn; máy chủ cũng từ chối giá trống.
        tickets: v.tickets.map((t) => ({ ...t, price: t.price as number })),
        id,
        minutes: timed ? Number(minutes) : null,
        lastOrderMinutes: timed ? Number(lastOrder) : 0,
        version,
      }),
    reload: async () => (await listBuffetPlans()).find((p) => p.id === id) ?? null,
    describe: (p) => `${p.name}: ${p.tickets.map((t) => t.name).join(', ')}`,
    onSaved: async () => {
      await queries.invalidateQueries()
      onClose()
    },
  })
  const timed = form.watch('timed')
  return (
    <EditorSheet
      title={original ? 'Sửa loại vé' : 'Thêm loại vé'}
      {...(original && {
        description: 'Bàn đã mua vé giữ nguyên giá và giờ lúc mua.',
      })}
      submitLabel="Lưu loại vé"
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
    >
      <FormSection>
        <LabeledField label="Tên loại vé" required error={errors.name?.message}>
          {(c) => (
            <Input
              placeholder="Buffet lẩu 299"
              {...c}
              autoComplete="off"
              {...form.register('name')}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Giá vé">
        <div className="grid gap-2">
          {tickets.fields.map((ticket, i) => {
            const problem = errors.tickets?.[i]
            return (
              <div
                key={ticket.key}
                className="grid grid-cols-[minmax(0,1fr)_8.5rem_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_13.5rem_auto]"
              >
                <div>
                  <Input
                    aria-label={`Tên vé ${i + 1}`}
                    placeholder={i === 0 ? 'Người lớn' : 'Trẻ em dưới 1m3'}
                    aria-invalid={!!problem?.name}
                    autoComplete="off"
                    {...form.register(`tickets.${i}.name`)}
                  />
                  {(problem?.name ?? problem?.price) && (
                    <p role="alert" className="pt-1 text-destructive">
                      {problem?.name?.message ?? problem?.price?.message}
                    </p>
                  )}
                </div>
                <Controller
                  control={form.control}
                  name={`tickets.${i}.price`}
                  render={({ field }) => (
                    <MoneyInput
                      placeholder="299.000"
                      step={1000}
                      {...field}
                      aria-label={`Giá vé ${i + 1}`}
                      aria-invalid={!!problem?.price}
                    />
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Bỏ vé ${i + 1}`}
                  disabled={tickets.fields.length === 1}
                  onClick={() => tickets.remove(i)}
                >
                  <X aria-hidden />
                </Button>
              </div>
            )
          })}
          {tickets.fields.length < MOST_TICKETS && (
            <Button
              type="button"
              variant="ghost"
              className="-ml-2 justify-self-start text-primary"
              onClick={() => tickets.append(newTicket())}
            >
              <Plus aria-hidden />
              Thêm vé
            </Button>
          )}
        </div>
      </FormSection>
      <FormSection title="Giờ ăn">
        <ActiveField
          label="Giới hạn giờ ăn"
          hint="Tính từ lúc bán vé đầu tiên của bàn."
          checked={timed}
          onChange={(on) => form.setValue('timed', on, { shouldDirty: true })}
        />
        {timed && (
          <div className="grid grid-cols-2 items-start gap-3">
            <LabeledField label="Được ngồi" required error={errors.minutes?.message}>
              {(c) => (
                <UnitInput
                  {...c}
                  unit="phút"
                  width="w-full"
                  maxLength={3}
                  placeholder="120"
                  {...form.register('minutes')}
                />
              )}
            </LabeledField>
            <LabeledField
              label={say('Ngừng nhận món trước')}
              required
              error={errors.lastOrder?.message}
            >
              {(c) => (
                <UnitInput
                  {...c}
                  unit="phút"
                  width="w-full"
                  maxLength={2}
                  placeholder="20"
                  {...form.register('lastOrder')}
                />
              )}
            </LabeledField>
          </div>
        )}
      </FormSection>
      <FormSection title={say('Món trong vé')}>
        <Controller
          control={form.control}
          name="categoryIds"
          render={({ field }) => (
            <CheckGrid
              legend={say('Nhóm món gọi không tính tiền')}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              values={field.value}
              onChange={field.onChange}
              error={errors.categoryIds?.message}
            />
          )}
        />
      </FormSection>
      <FormSection>
        <ActiveField
          label="Đang bán"
          hint="Tắt thì không bán vé mới, bàn đang ăn không đổi."
          checked={form.watch('active')}
          onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
        />
      </FormSection>
    </EditorSheet>
  )
}
