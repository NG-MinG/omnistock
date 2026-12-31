import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { putSupplier, type SupplierDebtView } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { Problem } from '@/components/problem'
import { TextField } from '@/components/text-field'
import { UnitInput } from '@/components/unit-input'
import { showServerError } from '@/lib/form'
import { emailText, line, orNull, taxCodeText } from '@/lib/profile'

const schema = z.object({
  name: line(100).min(1, 'Nhập tên'),
  phone: z.string(),
  termDays: z.string().refine((d) => Number(d) <= 365, 'Nhiều nhất 365 ngày'),
  active: z.boolean(),
  details: z.object({
    contactName: line(100),
    email: emailText,
    address: line(),
    taxCode: taxCodeText,
    note: line(500),
  }),
})

type Props = { original: SupplierDebtView | null; onClose: () => void }

export function SupplierEditor({ original, onClose }: Props) {
  const queries = useQueryClient()
  const [id] = useState(() => original?.id ?? crypto.randomUUID())
  const [problem, setProblem] = useState<string | null>(null)
  const known = original?.details
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: {
      name: original?.name ?? '',
      phone: original?.phone ?? '',
      termDays: `${original?.termDays ?? ''}`,
      active: original?.active ?? true,
      details: {
        contactName: known?.contactName ?? '',
        email: known?.email ?? '',
        address: known?.address ?? '',
        taxCode: known?.taxCode ?? '',
        note: known?.note ?? '',
      },
    },
  })
  const { control, formState } = form
  const submit = form.handleSubmit(async ({ details: d, ...v }) => {
    setProblem(null)
    try {
      await putSupplier(id, {
        name: v.name,
        phone: orNull(v.phone),
        termDays: v.termDays === '' ? null : Number(v.termDays),
        active: v.active,
        details: {
          contactName: orNull(d.contactName),
          email: orNull(d.email),
          address: orNull(d.address),
          taxCode: orNull(d.taxCode),
          note: orNull(d.note),
        },
        version: original?.version ?? null,
      })
      await queries.invalidateQueries()
      onClose()
    } catch (error) {
      setProblem(showServerError(form, error))
    }
  })
  return (
    <EditorSheet
      title={original ? original.name : 'Thêm nhà cung cấp'}
      submitLabel="Lưu nhà cung cấp"
      dirty={formState.isDirty}
      saving={formState.isSubmitting}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      <FormSection>
        <TextField form={form} name="name" label="Tên" required placeholder="Cô Tư chợ Bến Thành" />
        <TextField
          form={form}
          name="phone"
          label="Số điện thoại"
          type="tel"
          maxLength={20}
          placeholder="0901 234 567"
        />
        <LabeledField
          label="Được nợ"
          hint="Tính từ ngày nhận hàng. Trống thì không nhắc hạn."
          error={formState.errors.termDays?.message}
        >
          {(c) => (
            <Controller
              control={control}
              name="termDays"
              render={({ field }) => (
                <UnitInput
                  placeholder="30"
                  {...c}
                  unit="ngày"
                  maxLength={3}
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(e) => field.onChange(e.target.value.replace(/\D/g, ''))}
                />
              )}
            />
          )}
        </LabeledField>
        {original && (
          <Controller
            control={control}
            name="active"
            render={({ field }) => (
              <ActiveField
                label="Còn mua hàng"
                hint="Tắt thì không hiện khi đặt và nhận hàng. Sổ nợ vẫn còn."
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}
      </FormSection>
      <FormSection title="Hồ sơ">
        <TextField
          form={form}
          name="details.contactName"
          label="Người liên hệ"
          placeholder="Anh Tài giao hàng"
        />
        <TextField
          form={form}
          name="details.address"
          label="Địa chỉ"
          placeholder="Sạp 12, chợ Bến Thành"
        />
        <TextField
          form={form}
          name="details.taxCode"
          label="Mã số thuế"
          placeholder="0312345678"
          maxLength={14}
        />
        <TextField
          form={form}
          name="details.email"
          label="Email"
          type="email"
          placeholder="donhang@gmail.com"
        />
        <TextField
          form={form}
          name="details.note"
          label="Ghi chú"
          placeholder="Giao trước 6 giờ sáng"
          rows={2}
          maxLength={500}
        />
      </FormSection>
    </EditorSheet>
  )
}
