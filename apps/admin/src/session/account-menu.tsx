import { useQuery } from '@tanstack/react-query'
import { Link, useRouteContext } from '@tanstack/react-router'
import { BookOpen, LogOut, Smartphone, Store } from 'lucide-react'
import type { MyTenant } from '@/api/generated/api'
import { PersonIcon } from '@/components/person'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { readConfig } from '@/lib/config'
import { say } from '@/lib/wording'
import { addAuthenticator, signOut } from './session'
import { roleName } from './tenant'

type Props = {
  /** Quán đang mở, nếu có. */
  tenant?: MyTenant
  /** Có quán khác để đổi sang. */
  mayChange?: boolean
}

/** Luôn ở góc phải trên của mọi trang: tôi là ai, và đường ra. */
export function AccountMenu({ tenant, mayChange = false }: Props) {
  const { account } = useRouteContext({ from: '__root__' })
  const guide = useQuery({ queryKey: ['config'], queryFn: readConfig, staleTime: Infinity }).data
    ?.guideUrl
  const name = account.name || account.email
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Tài khoản ${account.email}`}
        className="grid size-11 shrink-0 place-items-center rounded-full outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring data-popup-open:bg-secondary"
      >
        <PersonIcon name={name} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 text-sm">
            <PersonIcon name={name} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-foreground">{name}</span>
              {name !== account.email && (
                <span className="block truncate font-normal text-xs" title={account.email}>
                  {account.email}
                </span>
              )}
              {tenant && <span className="block font-normal text-xs">{roleName(tenant)}</span>}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {mayChange && (
            <DropdownMenuItem className={ITEM} render={<Link to="/" />}>
              <Store aria-hidden />
              {say('Chọn quán khác')}
            </DropdownMenuItem>
          )}
          {account.secondFactor && (
            <DropdownMenuItem className={ITEM} onClick={() => addAuthenticator()}>
              <Smartphone aria-hidden />
              Thêm điện thoại nhận mã
            </DropdownMenuItem>
          )}
          {guide && (
            <DropdownMenuItem
              className={ITEM}
              render={<a href={guide} target="_blank" rel="noreferrer" />}
            >
              <BookOpen aria-hidden />
              Hướng dẫn sử dụng
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={ITEM} onClick={() => signOut()}>
          <LogOut aria-hidden />
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const ITEM = 'min-h-10 gap-3 px-2.5'
