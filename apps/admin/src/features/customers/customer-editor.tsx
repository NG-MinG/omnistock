import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { type CustomerView, putCustomer, useListActivePriceGroups } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { TextField } from '@/components/text-field'
import { UnitInput } from '@/components/unit-input'
import { showServerError } from '@/lib/form'
import {
  birthdayText,
  emailText,
  line,
  orNull,
  parseDay,
  showDay,
  taxCodeText,
} from '@/lib/profile'

const schema = z.object({
  name: line(100).min(1, 'Nhập tên khách'),
  phone: z.string(),
  marketing: z.boolean(),
  creditLimit: z.number().nullable(),
  creditDays: z
    .string()
    .refine((d) => Number(d) >= 1 && Number(d) <= 365, 'Số ngày được nợ từ 1 đến 365'),
  priceGroupId: z.string(),
  details: z.object({
    email: emailText,
    birthday: birthdayText,
    address: line(),
    note: line(500),
    companyName: line(),
    taxCode: taxCodeText,
    billingAddress: line(),
  }),
})

type Props = { original: CustomerView | null; onClose: () => void }

export function CustomerEditor({ original, onClose }: Props) {
  const queries = useQueryClient()
  const [id] = useState(() => original?.id ?? crypto.randomUUID())
  const [problem, setProblem] = useState<string | null>(null)
  const groups = useListActivePriceGroups()
  const known = original?.details
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: {
      name: original?.name ?? '',
      phone: original?.phone ?? '',
      marketing: original?.marketing ?? false,
      creditLimit: (original?.creditLimit ?? 0) as number | null,
      creditDays: String(original?.creditDays ?? 30),
      priceGroupId: original?.priceGroupId ?? '',
      details: {
        email: known?.email ?? '',
        birthday: showDay(known?.birthday),
        address: known?.address ?? '',
        note: known?.note ?? '',
        companyName: known?.companyName ?? '',
        taxCode: known?.taxCode ?? '',
        billingAddress: known?.billingAddress ?? '',
      },
    },
  })
  const { control, formState } = form
  const group = form.watch('priceGroupId')
  const submit = form.handleSubmit(async ({ details: d, ...v }) => {
    setProblem(null)
    try {
      await putCustomer(id, {
        name: v.name,
        phone: orNull(v.phone),
        marketing: v.marketing,
        creditLimit: v.creditLimit ?? 0,
        creditDays: Number(v.creditDays),
        priceGroupId: v.priceGroupId || null,
        details: {
          email: orNull(d.email),
          birthday: parseDay(d.birthday),
          address: orNull(d.address),
          note: orNull(d.note),
          companyName: orNull(d.companyName),
          taxCode: orNull(d.taxCode),
          billingAddress: orNull(d.billingAddress),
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
      title={original ? original.name : 'Thêm khách'}
      submitLabel="Lưu khách"
      dirty={formState.isDirty}
      saving={formState.isSubmitting}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      aside={
        <FormSection title="Xuất hóa đơn">
          <TextField
            form={form}
            name="details.companyName"
            label="Đơn vị"
            placeholder="Công ty TNHH Hoa Sen"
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
            name="details.billingAddress"
            label="Địa chỉ trên hóa đơn"
            placeholder="9 Hai Bà Trưng, Quận 1"
          />
        </FormSection>
      }
    >
      <FormSection>
        <TextField form={form} name="name" label="Tên" required placeholder="Chị Lan" />
        <TextField
          form={form}
          name="phone"
          label="Số điện thoại"
          type="tel"
          maxLength={20}
          placeholder="0901 234 567"
        />
      </FormSection>
      <FormSection title="Mua hàng">
        {(!!groups.data?.length || !!group) && (
          <LabeledField label="Nhóm giá">
            {(c) => (
              <PickOne
                {...c}
                value={group}
                onChange={(next) => form.setValue('priceGroupId', next, { shouldDirty: true })}
                options={[
                  { value: '', label: 'Giá thường' },
                  ...(groups.data ?? []).map((g) => ({ value: g.id, label: g.name })),
                  // Nhóm đã tắt vẫn phải thấy, để không bỏ nhầm khi sửa thứ khác.
                  ...(group && groups.data && !groups.data.some((g) => g.id === group)
                    ? [{ value: group, label: 'Nhóm đã tắt' }]
                    : []),
                ]}
              />
            )}
          </LabeledField>
        )}
        <LabeledField label="Được nợ tối đa" hint="Ghi 0 là không cho nợ">
          {(c) => (
            <Controller
              control={control}
              name="creditLimit"
              render={({ field }) => (
                <MoneyInput
                  placeholder="2.000.000"
                  step={100000}
                  {...c}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          )}
        </LabeledField>
        <LabeledField label="Trả trong" error={formState.errors.creditDays?.message}>
          {(c) => (
            <Controller
              control={control}
              name="creditDays"
              render={({ field }) => (
                <UnitInput
                  placeholder="30"
                  {...c}
                  unit="ngày"
                  inputMode="numeric"
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(e) => field.onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
                />
              )}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Liên hệ, chăm sóc">
        <TextField
          form={form}
          name="details.address"
          label="Địa chỉ"
          placeholder="5 Lê Lợi, Quận 1"
        />
        <TextField
          form={form}
          name="details.email"
          label="Email"
          type="email"
          placeholder="lan@gmail.com"
        />
        <TextField
          form={form}
          name="details.birthday"
          label="Ngày sinh"
          placeholder="28/02/1990"
          maxLength={10}
        />
        <TextField
          form={form}
          name="details.note"
          label="Ghi chú"
          hint="Đừng ghi chuyện riêng tư như sức khỏe."
          placeholder="Hay lấy hàng sáng thứ Hai"
          rows={2}
          maxLength={500}
        />
        <Controller
          control={control}
          name="marketing"
          render={({ field }) => (
            <ActiveField
              label="Nhận tin khuyến mãi"
              hint="Chỉ bật khi khách đã đồng ý."
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </FormSection>
    </EditorSheet>
  )
}
