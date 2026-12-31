import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Building2, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { type Buyer, type InvoiceView, putInvoice, type StoreView } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { Problem } from '@/components/problem'
import { TextField } from '@/components/text-field'
import { showServerError } from '@/lib/form'
import { emailText, line, orNull, taxCodeText } from '@/lib/profile'

const schema = z
  .object({
    kind: z.enum(['PERSON', 'COMPANY']),
    name: line(200).min(1, 'Nhập tên người mua'),
    taxCode: taxCodeText,
    address: line(300),
    email: emailText,
  })
  .superRefine((v, ctx) => {
    if (v.kind !== 'COMPANY') return
    if (!v.taxCode) ctx.addIssue({ code: 'custom', path: ['taxCode'], message: 'Nhập mã số thuế' })
    if (!v.address) ctx.addIssue({ code: 'custom', path: ['address'], message: 'Nhập địa chỉ' })
  })

type Props = {
  store: StoreView
  orderId: string
  /** Lấy từ hồ sơ của khách gắn với đơn. */
  suggested?: Buyer | undefined
  /** Có thì đang sửa. */
  original?: InvoiceView
  onClose: () => void
}

/** Thông tin người mua trên hóa đơn. Số tiền do máy chủ lấy từ đơn nên không có ở đây. */
export function InvoiceAsk({ store, orderId, suggested, original, onClose }: Props) {
  const queries = useQueryClient()
  const [id] = useState(() => original?.id ?? crypto.randomUUID())
  const [problem, setProblem] = useState<string | null>(null)
  const known = original?.buyer ?? suggested
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: {
      kind: known?.kind ?? ('COMPANY' as Buyer['kind']),
      name: known?.name ?? '',
      taxCode: known?.taxCode ?? '',
      address: known?.address ?? '',
      email: known?.email ?? '',
    },
  })
  const company = form.watch('kind') === 'COMPANY'
  const submit = form.handleSubmit(async (v) => {
    setProblem(null)
    try {
      await putInvoice(store.id, id, {
        orderId,
        buyer: {
          kind: v.kind,
          name: v.name,
          taxCode: orNull(v.taxCode),
          address: orNull(v.address),
          email: orNull(v.email),
        },
        fromCustomer: !original && !!suggested,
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
      title={original ? 'Sửa thông tin hóa đơn' : 'Lấy hóa đơn'}
      submitLabel={original ? 'Lưu' : 'Ghi yêu cầu'}
      dirty={form.formState.isDirty}
      saving={form.formState.isSubmitting}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      <FormSection>
        <ChoiceGrid
          legend="Người mua"
          options={[
            { value: 'COMPANY', label: 'Đơn vị', icon: Building2 },
            { value: 'PERSON', label: 'Cá nhân', icon: UserRound },
          ]}
          value={form.watch('kind')}
          onChange={(kind) => {
            form.setValue('kind', kind, { shouldDirty: true })
            form.clearErrors()
          }}
        />
        <TextField
          form={form}
          name="taxCode"
          label="Mã số thuế"
          required={company}
          maxLength={14}
          placeholder="0312345678"
        />
        <TextField
          form={form}
          name="name"
          label={company ? 'Tên đơn vị' : 'Họ tên'}
          required
          maxLength={200}
          placeholder={company ? 'Công ty TNHH Hoa Sen' : 'Nguyễn Thị Lan'}
        />
        <TextField
          form={form}
          name="address"
          label="Địa chỉ"
          required={company}
          maxLength={300}
          placeholder="9 Hai Bà Trưng, Quận 1"
        />
        <TextField
          form={form}
          name="email"
          label="Email nhận hóa đơn"
          type="email"
          maxLength={254}
          placeholder="ketoan@hoasen.vn"
        />
      </FormSection>
    </EditorSheet>
  )
}
