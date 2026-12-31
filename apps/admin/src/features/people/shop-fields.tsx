import type { UseFormReturn } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '@/api/http'
import { LabeledField } from '@/components/labeled-field'
import { TextField } from '@/components/text-field'
import { Input } from '@/components/ui/input'
import { contactSchema, toContact } from './contact-dialog'
import { type Line, TradeChoice, tradeOf } from './trade-choice'

const required = (message: string) => z.string().trim().min(1, message).max(200, 'Tối đa 200 ký tự')
export const shopSchema = z.object({
  name: required('Nhập tên cửa hàng'),
  taxCode: z
    .string()
    .trim()
    .regex(/^(\d{10}(-\d{3})?|\d{12})$/, 'Mã số thuế gồm 10 số, 10 số-3 số, hoặc 12 số'),
  ownerEmail: z.email('Email chưa đúng'),
  storeName: required('Nhập tên chi nhánh đầu tiên'),
  line: z.custom<Line>(),
  contact: contactSchema,
})
/** Đại lý không có cửa hàng; ô đó để trống và không gửi. */
export const partnerSchema = shopSchema.extend({
  name: required('Nhập tên đại lý'),
  storeName: z.string(),
})
export type ShopValues = z.infer<typeof shopSchema>
export const EMPTY_SHOP: ShopValues = {
  name: '',
  taxCode: '',
  ownerEmail: '',
  storeName: '',
  line: 'GROCERY',
  contact: { person: '', phone: '', address: '' },
}
/** Nhóm ngành suy ra từ ngành cụ thể, người mở không phải chọn hai lần. */
export const toShop = (values: ShopValues) => ({
  ...values,
  trade: tradeOf(values.line),
  contact: toContact(values.contact),
})
export const toPartner = ({ name, taxCode, ownerEmail, contact }: ShopValues) => ({
  name,
  taxCode,
  ownerEmail,
  contact: toContact(contact),
})

/** Chỉ đúng vào ô mã số thuế khi mã đó đã có người dùng. */
export function showTaken(form: UseFormReturn<ShopValues>, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.code !== 'TAX_CODE_TAKEN') return false
  form.setError('taxCode', { message: error.message }, { shouldFocus: true })
  return true
}

type Props = { form: UseFormReturn<ShopValues> }

export function ShopFields({ form }: Props) {
  return (
    <>
      <TradeChoice
        value={form.watch('line')}
        onChange={(line) => form.setValue('line', line, { shouldDirty: true })}
      />
      <BusinessFields form={form} name="Tên cửa hàng" email="Email chủ cửa hàng" />
      <LabeledField
        required
        label="Tên chi nhánh đầu tiên"
        error={form.formState.errors.storeName?.message}
      >
        {(c) => (
          <Input
            placeholder="Chi nhánh 1"
            {...c}
            autoComplete="off"
            {...form.register('storeName')}
          />
        )}
      </LabeledField>
    </>
  )
}

export const PartnerFields = ({ form }: Props) => (
  <BusinessFields form={form} name="Tên đại lý" email="Email người phụ trách" />
)

function BusinessFields({ form, name, email }: Props & { name: string; email: string }) {
  const { errors } = form.formState
  return (
    <>
      <LabeledField required label={name} error={errors.name?.message}>
        {(c) => (
          <Input
            placeholder="Tạp hóa Cô Sáu"
            {...c}
            autoComplete="off"
            {...form.register('name')}
          />
        )}
      </LabeledField>
      <LabeledField required label="Mã số thuế" error={errors.taxCode?.message}>
        {(c) => (
          <Input
            placeholder="0312345678"
            {...c}
            inputMode="numeric"
            autoComplete="off"
            {...form.register('taxCode')}
          />
        )}
      </LabeledField>
      <LabeledField
        required
        label={email}
        hint="Người này nhận quyền bằng đúng email đó."
        error={errors.ownerEmail?.message}
      >
        {(c) => (
          <Input
            placeholder="chuquan@gmail.com"
            {...c}
            type="email"
            autoComplete="off"
            {...form.register('ownerEmail')}
          />
        )}
      </LabeledField>
      <TextField form={form} name="contact.person" label="Người liên hệ" placeholder="Bà Lan" />
      <TextField
        form={form}
        name="contact.phone"
        label="Số điện thoại"
        type="tel"
        placeholder="0901 234 567"
      />
      <TextField
        form={form}
        name="contact.address"
        label="Địa chỉ"
        placeholder="12 Nguyễn Trãi, Quận 1, TP.HCM"
      />
    </>
  )
}
