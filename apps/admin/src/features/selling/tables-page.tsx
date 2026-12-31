import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Armchair, Plus, QrCode } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  listTables,
  putTable,
  type StoreView,
  type TableView,
  useListTables,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ActiveField } from '@/components/active-field'
import { EditorSheet } from '@/components/editor-sheet'
import { EmptyState } from '@/components/empty-state'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { Section } from '@/components/section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'
import { useVersionedSave } from '@/lib/versioned-save'
import { useTenant } from '@/session/tenant'
import { byArea } from './labels'

type Props = { store: StoreView; onDone: () => void }

export function TablesPage({ store, onDone }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const tables = useListTables(store.id)
  const [editing, setEditing] = useState<TableView | null>(null)
  const [adding, setAdding] = useState(false)
  if (tables.isPending) return <LoadingPage shape="tiles" />
  if (!tables.data) return <LoadError error={tables.error} retry={() => void tables.refetch()} />
  return (
    <>
      <PageHeader
        title="Sắp xếp bàn"
        hint="Bàn không dùng nữa thì tắt đi; đơn cũ của bàn đó vẫn còn."
        back={{ label: 'Về sơ đồ bàn', onClick: onDone }}
        action={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                navigate({
                  to: '/shops/$tenantId/qr-codes',
                  params: { tenantId: tenant.id },
                  search: { store: store.id },
                })
              }
            >
              <QrCode aria-hidden />
              <span className="max-sm:sr-only">Mã QR</span>
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Thêm bàn
            </Button>
          </>
        }
      />
      {tables.data.length === 0 && (
        <EmptyState
          icon={Armchair}
          title="Chưa có bàn nào."
          detail="Thêm một lần được nhiều bàn, ví dụ Bàn 1 đến Bàn 20."
        />
      )}
      {byArea(tables.data).map(([area, list]) => (
        <Section key={area} title={area} count={list.length}>
          <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.map((t) => (
              <li
                key={t.id}
                className="flex min-h-13 items-center justify-between gap-3 border-t py-1.5"
              >
                <span className="min-w-0 break-words font-medium">
                  {t.name}
                  {!!t.hourlyRate && (
                    <span className="block font-normal text-muted-foreground text-xs">
                      {formatVnd(t.hourlyRate)}/giờ
                    </span>
                  )}
                  {!!t.surcharge && (
                    <span className="block font-normal text-muted-foreground text-xs">
                      phụ thu {formatVnd(t.surcharge)}
                    </span>
                  )}
                  {!t.active && (
                    <span className="block font-normal text-muted-foreground text-xs">đã tắt</span>
                  )}
                </span>
                <Button variant="ghost" className="-mr-4" onClick={() => setEditing(t)}>
                  Sửa<span className="sr-only"> {t.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      {adding && (
        <AddTables store={store} existing={tables.data} onClose={() => setAdding(false)} />
      )}
      {editing && <TableEditor store={store} original={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

const MAX_AT_ONCE = 50

function AddTables(props: { store: StoreView; existing: TableView[]; onClose: () => void }) {
  const { store, existing, onClose } = props
  const [area, setArea] = useState(existing.at(-1)?.area ?? 'Tầng trệt')
  const [prefix, setPrefix] = useState('Bàn')
  const [from, setFrom] = useState(String(nextNumber(existing)))
  const [count, setCount] = useState('10')
  const [hourlyRate, setHourlyRate] = useState<number | null>(null)
  const [minuteStep, setMinuteStep] = useState(DEFAULT_STEP)
  // Giữ mã cho từng số bàn: đang thêm mà đứt mạng, bấm lại không tạo bàn trùng.
  const [ids] = useState(() => new Map<string, string>())
  const [base] = useState(1 + Math.max(-1, ...existing.map((t) => t.position)))
  const start = Number(from)
  const amount = Number(count)

  async function submit() {
    if (!area.trim() || !prefix.trim()) return 'Nhập khu vực và tên bàn'
    if (!Number.isInteger(start) || start < 0) return 'Số bắt đầu phải là số nguyên'
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AT_ONCE) {
      return `Mỗi lần thêm từ 1 tới ${MAX_AT_ONCE} bàn`
    }
    if ((hourlyRate ?? 0) > MAX_EXTRA) return `Giá một giờ tối đa ${formatVnd(MAX_EXTRA)}`
    for (let i = 0; i < amount; i++) {
      const name = `${prefix.trim()} ${start + i}`
      const id = ids.get(name) ?? crypto.randomUUID()
      ids.set(name, id)
      await putTable(store.id, id, {
        id,
        area,
        name,
        position: base + i,
        active: true,
        hourlyRate: hourlyRate ?? 0,
        minuteStep,
      })
    }
    return undefined
  }

  return (
    <ActionDialog
      title="Thêm bàn"
      submitLabel={amount > 1 ? `Thêm ${amount} bàn` : 'Thêm bàn'}
      onSubmit={submit}
      onClose={onClose}
    >
      <LabeledField label="Khu vực" required hint="Ví dụ: Tầng trệt, Sân vườn">
        {(c) => (
          <Input
            placeholder="Tầng 1"
            {...c}
            value={area}
            maxLength={50}
            onChange={(e) => setArea(e.target.value)}
          />
        )}
      </LabeledField>
      <LabeledField
        label="Tên bàn"
        required
        hint={`Sẽ thành "${prefix.trim()} ${from}" và tiếp theo`}
      >
        {(c) => (
          <Input
            placeholder="Bàn"
            {...c}
            value={prefix}
            maxLength={40}
            onChange={(e) => setPrefix(e.target.value)}
          />
        )}
      </LabeledField>
      <div className="grid grid-cols-2 gap-3">
        <LabeledField label="Từ số" required>
          {(c) => (
            <UnitInput
              unit=""
              placeholder="1"
              {...c}
              inputMode="numeric"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          )}
        </LabeledField>
        <LabeledField label="Số lượng" required>
          {(c) => (
            <UnitInput
              placeholder="10"
              {...c}
              unit=""
              width="w-full"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          )}
        </LabeledField>
      </div>
      <HourlyFields
        rate={hourlyRate}
        step={minuteStep}
        onRate={setHourlyRate}
        onStep={setMinuteStep}
      />
    </ActionDialog>
  )
}

const nextNumber = (tables: TableView[]) =>
  1 + Math.max(0, ...tables.map((t) => Number(/(\d+)\s*$/.exec(t.name)?.[1] ?? 0)))

const MAX_EXTRA = 10_000_000
const DEFAULT_STEP = 15
const STEPS = [1, 5, 15, 30, 60]

/** Phòng hát, bàn bida: giá giờ và cách làm tròn. Chưa có giá thì chưa hỏi cách làm tròn. */
function HourlyFields(props: {
  rate: number | null
  step: number
  error?: string | undefined
  onRate: (rate: number | null) => void
  onStep: (step: number) => void
}) {
  return (
    <>
      <LabeledField label="Giá một giờ" hint="Bỏ trống nếu không tính giờ" error={props.error}>
        {(c) => (
          <MoneyInput
            placeholder="0"
            step={10_000}
            {...c}
            value={props.rate}
            onChange={props.onRate}
          />
        )}
      </LabeledField>
      {!!props.rate && (
        <LabeledField label="Làm tròn lên" hint="Cũng là số phút tối thiểu">
          {(c) => (
            <PickOne
              {...c}
              options={STEPS.map((s) => ({ value: String(s), label: `${s} phút` }))}
              value={String(props.step)}
              onChange={(s) => props.onStep(Number(s))}
            />
          )}
        </LabeledField>
      )}
    </>
  )
}

const schema = z.object({
  area: z.string().trim().min(1, 'Nhập khu vực').max(50, 'Tối đa 50 ký tự'),
  name: z.string().trim().min(1, 'Nhập tên bàn').max(50, 'Tối đa 50 ký tự'),
  position: z.number({ error: 'Nhập một số' }).int('Nhập số nguyên').min(0).max(1_000_000),
  active: z.boolean(),
  surcharge: z
    .number()
    .max(MAX_EXTRA, `Tối đa ${formatVnd(MAX_EXTRA)}`)
    .nullable(),
  hourlyRate: z
    .number()
    .max(MAX_EXTRA, `Tối đa ${formatVnd(MAX_EXTRA)}`)
    .nullable(),
  minuteStep: z.number(),
})
type Values = z.infer<typeof schema>
const toForm = ({ area, name, position, active, ...t }: TableView): Values => ({
  area,
  name,
  position,
  active,
  surcharge: t.surcharge || null,
  hourlyRate: t.hourlyRate || null,
  minuteStep: t.hourlyRate ? (t.minuteStep ?? DEFAULT_STEP) : DEFAULT_STEP,
})

function TableEditor(props: { store: StoreView; original: TableView; onClose: () => void }) {
  const { store, original, onClose } = props
  const queries = useQueryClient()
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toForm(original) })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, TableView>({
    form,
    original,
    toForm,
    save: (values, version) =>
      putTable(store.id, original.id, {
        ...values,
        surcharge: values.surcharge ?? 0,
        hourlyRate: values.hourlyRate ?? 0,
        id: original.id,
        version,
      }),
    reload: async () => (await listTables(store.id)).find((t) => t.id === original.id) ?? null,
    describe: (t) =>
      `${t.area}, ${t.name}, phụ thu ${formatVnd(t.surcharge ?? 0)}, ${formatVnd(t.hourlyRate ?? 0)}/giờ, ${t.active ? 'đang dùng' : 'đã tắt'}`,
    onSaved: async () => {
      await queries.invalidateQueries()
      onClose()
    },
  })
  return (
    <EditorSheet
      title="Sửa bàn"
      submitLabel="Lưu bàn"
      dirty={isDirty}
      saving={isSubmitting}
      notice={notice}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
    >
      <FormSection>
        <LabeledField label="Khu vực" required error={errors.area?.message}>
          {(c) => <Input placeholder="Tầng 1" {...c} {...form.register('area')} />}
        </LabeledField>
        <LabeledField label="Tên bàn" required error={errors.name?.message}>
          {(c) => <Input placeholder="Bàn 12" {...c} {...form.register('name')} />}
        </LabeledField>
        <LabeledField
          label="Phụ thu"
          hint="Cộng vào bill một lần cho mỗi lượt khách"
          error={errors.surcharge?.message}
        >
          {(c) => (
            <MoneyInput
              placeholder="0"
              step={5000}
              {...c}
              value={form.watch('surcharge')}
              onChange={(v) => form.setValue('surcharge', v, { shouldDirty: true })}
            />
          )}
        </LabeledField>
        <HourlyFields
          rate={form.watch('hourlyRate')}
          step={form.watch('minuteStep')}
          error={errors.hourlyRate?.message}
          onRate={(v) => form.setValue('hourlyRate', v, { shouldDirty: true })}
          onStep={(v) => form.setValue('minuteStep', v, { shouldDirty: true })}
        />
        <LabeledField label="Thứ tự" hint="Số nhỏ đứng trước" error={errors.position?.message}>
          {(c) => (
            <UnitInput
              unit=""
              placeholder="1"
              {...c}
              inputMode="numeric"
              {...form.register('position', { valueAsNumber: true })}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection>
        <ActiveField
          label="Đang dùng"
          hint="Tắt thì bàn không hiện trên sơ đồ."
          checked={form.watch('active')}
          onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
        />
      </FormSection>
    </EditorSheet>
  )
}
