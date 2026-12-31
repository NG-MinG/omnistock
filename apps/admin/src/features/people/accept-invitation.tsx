import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouteContext } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { acceptInvitation } from '@/api/generated/api'
import { PlainPage } from '@/components/plain-page'
import { Problem } from '@/components/problem'
import { SecondFactorNotice } from '@/components/second-factor'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { errorText, needsSecondFactor } from '@/lib/form'

export function AcceptInvitation() {
  const { account } = useRouteContext({ from: '__root__' })
  const navigate = useNavigate()
  const queries = useQueryClient()
  // Mã nằm sau dấu # nên không vào log máy chủ; đọc xong thì xóa khỏi thanh địa chỉ.
  const [code] = useState(() => decodeURIComponent(location.hash.slice(1)))
  const [busy, setBusy] = useState(false)
  const [needsMore, setNeedsMore] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => history.replaceState(history.state, '', location.pathname), [])

  async function accept() {
    setBusy(true)
    setProblem(null)
    try {
      const { tenantId } = await acceptInvitation({ code })
      await queries.invalidateQueries()
      await navigate({ to: '/shops/$tenantId', params: { tenantId }, replace: true })
    } catch (error) {
      if (needsSecondFactor(error)) setNeedsMore(true)
      else setProblem(errorText(error))
      setBusy(false)
    }
  }

  if (needsMore) {
    return (
      <PlainPage title="Cần xác thực hai lớp">
        <SecondFactorNotice returnTo={`${location.pathname}#${encodeURIComponent(code)}`} />
      </PlainPage>
    )
  }
  return (
    <PlainPage title="Nhận lời mời làm việc">
      {code ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-muted-foreground">
            Lời mời chỉ dùng được với đúng email được mời. Bạn đang đăng nhập bằng{' '}
            <strong className="text-foreground">{account.email}</strong>.
          </p>
          {problem && (
            <Problem>
              {problem}. Nếu đang dùng nhầm tài khoản, hãy đăng xuất rồi mở lại liên kết.
            </Problem>
          )}
          <Button size="lg" onClick={accept} disabled={busy} focusableWhenDisabled>
            {busy && <Spinner />}
            Nhận lời mời
          </Button>
        </div>
      ) : (
        <p className="text-muted-foreground">
          Liên kết thiếu mã mời. Hãy mở lại đúng liên kết đã nhận.
        </p>
      )}
    </PlainPage>
  )
}
