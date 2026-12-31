import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { type Issued, openPartnerShop, useListShopTemplates } from '@/api/generated/api'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { InvitationDialog } from '@/features/people/owner-invitation'
import {
  EMPTY_SHOP,
  ShopFields,
  shopSchema,
  showTaken,
  toShop,
} from '@/features/people/shop-fields'
import { showServerError } from '@/lib/form'
import { countOf } from './template'

const NONE = 'none'

export function OpenShop({ onClose }: { onClose: () => void }) {
  const queries = useQueryClient()
  // Giữ nguyên mã khi gửi lại: máy chủ nhận ra và không tạo cửa hàng thứ hai.
  const [id] = useState(() => crypto.randomUUID())
  const [problem, setProblem] = useState<string | null>(null)
  const [sent, setSent] = useState<{ email: string; issued: Issued } | null>(null)
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(shopSchema),
    defaultValues: EMPTY_SHOP,
  })
  const { isDirty, isSubmitting } = form.formState
  const templates = (useListShopTemplates().data ?? []).filter((t) => t.active)
  const [picked, setPicked] = useState('')
  // Đổi sang ngành khác sau khi chọn mẫu thì mẫu không còn hợp.
  const line = form.watch('line')
  const template = templates.find((t) => t.id === picked && t.line === line)
  const submit = form.handleSubmit(async (values) => {
    setProblem(null)
    try {
      const issued = await openPartnerShop(
        id,
        toShop(values),
        template && { templateId: template.id },
      )
      setSent({ email: values.ownerEmail, issued })
      void queries.invalidateQueries()
    } catch (error) {
      if (!showTaken(form, error)) setProblem(showServerError(form, error))
    }
  })
  if (sent) return <InvitationDialog {...sent} onClose={onClose} />
  return (
    <EditorSheet
      title="Mở cửa hàng"
      submitLabel="Mở cửa hàng và tạo lời mời"
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      {templates.length > 0 && (
        <FormSection>
          <LabeledField
            label="Mẫu cửa hàng"
            hint="Có sẵn hàng và nhịp làm việc, chủ cửa hàng sửa sau."
          >
            {(c) => (
              <PickOne
                {...c}
                value={template?.id ?? NONE}
                onChange={(next) => {
                  setPicked(next)
                  const chosen = templates.find((t) => t.id === next)
                  if (chosen) form.setValue('line', chosen.line, { shouldDirty: true })
                }}
                options={[
                  { value: NONE, label: 'Không dùng mẫu' },
                  ...templates.map((t) => ({
                    value: t.id,
                    label: t.name,
                    detail: `${countOf(t.content)} mặt hàng`,
                  })),
                ]}
              />
            )}
          </LabeledField>
        </FormSection>
      )}
      <FormSection>
        <ShopFields form={form} />
      </FormSection>
    </EditorSheet>
  )
}
