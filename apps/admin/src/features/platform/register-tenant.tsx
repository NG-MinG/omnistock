import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { type Issued, registerPartner, registerTenant } from '@/api/generated/api'
import { PlainPage } from '@/components/plain-page'
import { Problem } from '@/components/problem'
import { Button, buttonVariants } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { InvitationLink } from '@/features/people/invitation-link'
import {
  EMPTY_SHOP,
  PartnerFields,
  partnerSchema,
  ShopFields,
  shopSchema,
  showTaken,
  toPartner,
  toShop,
} from '@/features/people/shop-fields'
import { showServerError } from '@/lib/form'
import { OperatorOnly } from './operator-only'

export const RegisterTenant = () => (
  <OperatorOnly>
    <Registration kind="cửa hàng" />
  </OperatorOnly>
)

export const RegisterPartner = () => (
  <OperatorOnly>
    <Registration kind="đại lý" />
  </OperatorOnly>
)

function Registration({ kind }: { kind: 'cửa hàng' | 'đại lý' }) {
  const isShop = kind === 'cửa hàng'
  // Giữ nguyên mã khi gửi lại: máy chủ nhận ra và không tạo cửa hàng thứ hai.
  const [id, setId] = useState(() => crypto.randomUUID())
  const [problem, setProblem] = useState<string | null>(null)
  const [done, setDone] = useState<{ name: string; email: string; issued: Issued } | null>(null)
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(isShop ? shopSchema : partnerSchema),
    defaultValues: EMPTY_SHOP,
  })
  const { isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    setProblem(null)
    try {
      const issued = await (isShop
        ? registerTenant(id, toShop(values))
        : registerPartner(id, toPartner(values)))
      setDone({ name: values.name, email: values.ownerEmail, issued })
    } catch (error) {
      if (!showTaken(form, error)) setProblem(showServerError(form, error))
    }
  })

  if (done) {
    return (
      <PlainPage title={`Đã mở ${done.name}`}>
        <InvitationLink email={done.email} issued={done.issued} />
        <div className="flex flex-wrap gap-2 pt-6">
          <Link to="/platform" className={buttonVariants({ variant: 'secondary' })}>
            Về danh sách
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setId(crypto.randomUUID())
              setDone(null)
              form.reset(EMPTY_SHOP)
            }}
          >
            Mở {kind} khác
          </Button>
        </div>
      </PlainPage>
    )
  }

  return (
    <PlainPage title={`Mở ${kind} mới`}>
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          {isShop ? <ShopFields form={form} /> : <PartnerFields form={form} />}
          {problem && <Problem>{problem}</Problem>}
          <Button type="submit" size="lg" disabled={isSubmitting} focusableWhenDisabled>
            {isSubmitting && <Spinner />}
            Mở {kind} và tạo lời mời
          </Button>
        </FieldGroup>
      </form>
    </PlainPage>
  )
}
