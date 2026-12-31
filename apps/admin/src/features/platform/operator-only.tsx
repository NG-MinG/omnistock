import { useRouteContext } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Message } from '@/components/page-states'
import { PlainPage } from '@/components/plain-page'
import { SecondFactorNotice } from '@/components/second-factor'

/** Chỉ để khỏi hiện màn hình vô ích; API mới là nơi chặn. */
export function OperatorOnly({ children }: { children: ReactNode }) {
  const { account } = useRouteContext({ from: '__root__' })
  if (!account.isOperator) return <Message title="Bạn không có quyền xem phần này" />
  if (!account.secondFactor) {
    return (
      <PlainPage title="Cần xác thực hai lớp">
        <SecondFactorNotice />
      </PlainPage>
    )
  }
  return children
}
