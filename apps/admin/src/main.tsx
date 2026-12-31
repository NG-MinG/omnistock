import { ConfirmHost } from '@/components/confirm-dialog'
import './app.css'
import { CSPProvider } from '@base-ui/react/csp-provider'
import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { z } from 'zod'
import { LoadingPage, Message, NotFoundPage, RouteErrorPage } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/toast'
import { TooltipProvider } from '@/components/ui/tooltip'
import { newQueryClient } from '@/lib/query'
import { type Account, onSignedOutElsewhere, startSession } from '@/session/session'
import { routeTree } from './routeTree.gen'

z.config({ jitless: true }) // CSP cấm new Function

const router = createRouter({
  routeTree,
  context: { account: undefined as unknown as Account },
  defaultPreload: 'intent',
  defaultPendingMs: 200,
  defaultPendingComponent: LoadingPage,
  defaultErrorComponent: RouteErrorPage,
  defaultNotFoundComponent: NotFoundPage,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const container = document.getElementById('root')
if (!container) throw new Error('Thiếu #root')
const root = createRoot(container)

// Không tự tải lại trang: phiên Keycloak có thể chưa kịp kết thúc và sẽ đăng nhập lại người cũ.
onSignedOutElsewhere(() =>
  root.render(
    <Message
      title="Đã đăng xuất"
      detail="Bạn vừa đăng xuất ở một tab khác."
      action={<Button onClick={() => location.assign('/')}>Đăng nhập</Button>}
    />,
  ),
)

startSession()
  .then((account) => {
    if (!account) return // đang chuyển sang trang đăng nhập
    router.update({ context: { account } })
    root.render(
      <StrictMode>
        <CSPProvider disableStyleElements>
          <QueryClientProvider client={newQueryClient()}>
            <Toaster>
              <TooltipProvider delay={400}>
                <RouterProvider router={router} />
                <ConfirmHost />
              </TooltipProvider>
            </Toaster>
          </QueryClientProvider>
        </CSPProvider>
      </StrictMode>,
    )
  })
  .catch(() => {
    root.render(
      <Message
        title="Chưa đăng nhập được"
        detail="Có thể mạng chập chờn, hoặc trang đăng nhập đã mở quá lâu."
        action={<Button onClick={() => location.assign('/')}>Đăng nhập lại</Button>}
      />,
    )
  })
