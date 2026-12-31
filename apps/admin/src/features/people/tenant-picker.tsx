import { Link, Navigate, useRouteContext } from '@tanstack/react-router'
import { Building2 } from 'lucide-react'
import { useListMyTenants } from '@/api/generated/api'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PlainBar } from '@/components/plain-page'
import { buttonVariants } from '@/components/ui/button'
import { ShopBrowser } from './shop-browser'

/** Chỉ làm ở một cửa hàng thì vào thẳng; từ hai cửa hàng trở lên mới phải chọn. */
export function TenantPicker() {
  const { account } = useRouteContext({ from: '__root__' })
  const tenants = useListMyTenants()
  const [only, second] = tenants.data ?? []
  if (only && !second && !only.suspended && !account.isOperator) {
    return <Navigate to="/shops/$tenantId" params={{ tenantId: only.id }} replace />
  }
  const platform = account.isOperator && (
    <Link to="/platform" className={buttonVariants({ variant: only ? 'secondary' : 'default' })}>
      <Building2 aria-hidden />
      <span>
        Vận hành<span className="max-sm:sr-only"> Omnistock</span>
      </span>
    </Link>
  )
  return (
    <div className="min-h-dvh bg-card">
      <PlainBar />
      {only ? (
        <ShopBrowser tenants={tenants.data ?? []} action={platform} />
      ) : (
        <main className="mx-auto max-w-5xl px-4 py-6 md:px-7">
          <div className="flex min-h-11 items-center justify-between gap-3 pb-4">
            <h1 className="display text-2xl">Chọn cửa hàng</h1>
            {platform}
          </div>
          {tenants.isPending && <LoadingPage shape="rows" />}
          {tenants.isError && !tenants.data && (
            <LoadError error={tenants.error} retry={() => void tenants.refetch()} />
          )}
          {tenants.data && !only && (
            <p className="max-w-lg text-muted-foreground">
              {account.isOperator ? (
                'Tài khoản vận hành không thuộc cửa hàng nào.'
              ) : (
                <>
                  Tài khoản này chưa thuộc cửa hàng nào. Nhờ chủ cửa hàng gửi lời mời tới đúng email{' '}
                  <strong className="break-all text-foreground">{account.email}</strong>, rồi mở
                  liên kết trong lời mời.
                </>
              )}
            </p>
          )}
        </main>
      )}
    </div>
  )
}
