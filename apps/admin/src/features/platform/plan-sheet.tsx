import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  type PlanTermView,
  type PlatformTenant,
  putPlanTerm,
  useListPlanTerms,
  voidPlanTerm,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { DayField } from '@/components/day-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { LoadError } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { UnitInput } from '@/components/unit-input'
import { showServerError } from '@/lib/form'
import { businessDay, formatDate, formatDay, formatVnd } from '@/lib/format'
import { addMonths } from './add-months'

const count = z
  .string()
  .regex(/^\d{0,5}$/, 'Nhập số')
  .refine((v) => v === '' || (Number(v) >= 1 && Number(v) <= 10_000), 'Từ 1 tới 10.000')
const schema = z.object({
  planName: z.string().trim().min(1, 'Nhập tên gói').max(100, 'Tối đa 100 ký tự'),
  endsOn: z.string(),
  maxStores: count,
  maxStaff: count,
  paidAmount: z
    .number({ error: 'Nhập số tiền, 0 nếu dùng thử' })
    .max(10_000_000_000, 'Số tiền quá lớn'),
  note: z.string().trim().max(500, 'Tối đa 500 ký tự'),
})
type Values = z.infer<typeof schema>

/** Ghi một lần cửa hàng đóng tiền thuê Omnistock, và xem các lần trước (docs/specs/TEN-4). */
export function PlanSheet({ tenant, onClose }: { tenant: PlatformTenant; onClose: () => void }) {
  const terms = useListPlanTerms(tenant.id, { query: { refetchOnMount: 'always' } })
  // Chờ gói đang dùng rồi mới hiện phiếu, để điền sẵn đúng số.
  if (terms.isPending) return null
  if (!terms.data) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          <DialogTitle className="sr-only">Gói cước của {tenant.name}</DialogTitle>
          <LoadError error={terms.error} retry={() => void terms.refetch()} />
        </DialogContent>
      </Dialog>
    )
  }
  return <PlanForm tenant={tenant} terms={terms.data} onClose={onClose} />
}

type FormProps = {
  tenant: PlatformTenant
  terms: PlanTermView[]
  onClose: () => void
}

function PlanForm({ tenant, terms, onClose }: FormProps) {
  const queries = useQueryClient()
  const [id] = useState(() => crypto.randomUUID())
  const [problem, setProblem] = useState<string | null>(null)
  const [voiding, setVoiding] = useState<PlanTermView | null>(null)
  const today = businessDay()
  const current = terms.find((t) => !t.voidedAt)
  // Đóng sớm thì cộng tiếp vào hạn cũ, đóng trễ thì tính từ hôm nay.
  const from = current && current.endsOn > today ? current.endsOn : today
  const form = useForm<Values, unknown, Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: {
      planName: current?.planName ?? '',
      endsOn: addMonths(from, 12),
      maxStores: current?.maxStores ? String(current.maxStores) : '',
      maxStaff: current?.maxStaff ? String(current.maxStaff) : '',
      note: '',
    },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const submit = form.handleSubmit(async ({ maxStores, maxStaff, note, ...rest }) => {
    setProblem(null)
    try {
      await putPlanTerm(tenant.id, id, {
        ...rest,
        maxStores: maxStores ? Number(maxStores) : null,
        maxStaff: maxStaff ? Number(maxStaff) : null,
        note: note || null,
      })
      await queries.invalidateQueries()
      onClose()
    } catch (error) {
      setProblem(showServerError(form, error))
    }
  })
  const digits = (text: string) => text.replace(/\D/g, '')
  return (
    <>
      <EditorSheet
        title={`Gói cước của ${tenant.name}`}
        submitLabel="Ghi lần đóng tiền"
        dirty={isDirty}
        saving={isSubmitting}
        onSubmit={submit}
        onClose={onClose}
        notice={problem && <Problem>{problem}</Problem>}
        aside={
          <FormSection title="Đã ghi">
            {terms.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Chưa ghi lần nào nên cửa hàng dùng không giới hạn.
              </p>
            )}
            <ul className="rows -my-2 empty:hidden">
              {terms.map((t) => (
                <Term key={t.id} term={t} onVoid={() => setVoiding(t)} />
              ))}
            </ul>
          </FormSection>
        }
      >
        <FormSection title="Lần đóng tiền mới">
          <LabeledField label="Tên gói" required error={errors.planName?.message}>
            {(c) => (
              <Input
                placeholder="Ví dụ: Gói năm, 1 chi nhánh"
                {...c}
                autoComplete="off"
                {...form.register('planName')}
              />
            )}
          </LabeledField>
          <Controller
            control={form.control}
            name="paidAmount"
            render={({ field }) => (
              <LabeledField
                label="Số tiền đã thu"
                required
                hint="Đã đối chiếu với sao kê. Dùng thử thì ghi 0."
                error={errors.paidAmount?.message}
              >
                {(c) => <MoneyInput {...c} {...field} />}
              </LabeledField>
            )}
          />
          <Controller
            control={form.control}
            name="endsOn"
            render={({ field }) => (
              <div className="grid grid-cols-1 gap-2">
                <LabeledField
                  label="Dùng tới hết ngày"
                  required
                  hint={`Tính từ ${formatDay(from)}. Quá hạn 7 ngày thì chỉ xem được.`}
                >
                  {(c) => (
                    <DayField
                      {...c}
                      label="Dùng tới hết ngày"
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                </LabeledField>
                <div className="flex flex-wrap gap-2">
                  {[1, 6, 12].map((months) => (
                    <Button
                      key={months}
                      type="button"
                      variant="secondary"
                      size="sm"
                      aria-pressed={field.value === addMonths(from, months)}
                      className="aria-pressed:bg-tint aria-pressed:text-tint-ink"
                      onClick={() => field.onChange(addMonths(from, months))}
                    >
                      {months} tháng
                    </Button>
                  ))}
                </div>
              </div>
            )}
          />
        </FormSection>
        <FormSection title="Hạn mức, trống là không giới hạn">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                ['maxStores', 'Số chi nhánh', '3'],
                ['maxStaff', 'Số nhân viên', '20'],
              ] as const
            ).map(([name, label, example]) => (
              <Controller
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <LabeledField label={label} error={errors[name]?.message}>
                    {(c) => (
                      <UnitInput
                        {...c}
                        {...field}
                        unit=""
                        placeholder={`Ví dụ ${example}`}
                        maxLength={5}
                        onChange={(e) => field.onChange(digits(e.target.value))}
                      />
                    )}
                  </LabeledField>
                )}
              />
            ))}
          </div>
          <LabeledField
            label="Ghi chú"
            hint="Chỉ người vận hành thấy."
            error={errors.note?.message}
          >
            {(c) => (
              <Textarea
                placeholder="Ví dụ: chuyển khoản ngày 24/12"
                {...c}
                rows={2}
                {...form.register('note')}
              />
            )}
          </LabeledField>
        </FormSection>
      </EditorSheet>
      {voiding && <VoidDialog tenant={tenant} term={voiding} onClose={() => setVoiding(null)} />}
    </>
  )
}

function Term({ term, onVoid }: { term: PlanTermView; onVoid: () => void }) {
  const gone = !!term.voidedAt
  return (
    <li className="grid grid-cols-1 gap-0.5 py-2.5 text-sm">
      <p className="flex items-baseline justify-between gap-3">
        <span className="line-clamp-2 min-w-0 break-words font-normal">{term.planName}</span>
        <span className={`shrink-0 font-medium tabular-nums ${gone ? 'line-through' : ''}`}>
          {formatVnd(term.paidAmount)}
        </span>
      </p>
      <p className="flex min-h-8 items-center justify-between gap-3 text-muted-foreground tabular-nums">
        <span>
          {formatDate(term.createdAt)}, tới {formatDay(term.endsOn)}
        </span>
        {!gone && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Hủy lần đóng ${formatVnd(term.paidAmount)} ngày ${formatDate(term.createdAt)}`}
            onClick={onVoid}
          >
            Hủy
          </Button>
        )}
      </p>
      {term.note && <p className="break-words">{term.note}</p>}
      {gone && <p className="break-words text-gone-ink">Đã hủy: {term.voidReason}</p>}
    </li>
  )
}

type VoidProps = { tenant: PlatformTenant; term: PlanTermView; onClose: () => void }

function VoidDialog({ tenant, term, onClose }: VoidProps) {
  const [reason, setReason] = useState('')
  return (
    <ActionDialog
      title={`Hủy lần đóng ${formatVnd(term.paidAmount)}`}
      description="Cửa hàng quay về gói ghi trước đó. Dòng này vẫn còn trong danh sách."
      submitLabel={`Hủy ${formatVnd(term.paidAmount)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!reason.trim()) return 'Ghi lý do trước'
        await voidPlanTerm(tenant.id, term.id, { reason })
        return undefined
      }}
    >
      <LabeledField label="Lý do" required>
        {(c) => (
          <Textarea
            placeholder="Ví dụ: ghi nhầm cửa hàng"
            {...c}
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
