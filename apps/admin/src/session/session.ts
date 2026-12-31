import { InMemoryWebStorage, type User, UserManager, WebStorageStateStore } from 'oidc-client-ts'
import { ApiError, configureHttp } from '@/api/http'
import { readConfig } from '@/lib/config'
import { readAccessToken } from './access-token'
import { safeReturnPath } from './return-path'

export const CALLBACK_PATH = '/auth/callback'

export type Account = {
  /** Cùng mã với `requestedBy` mà máy chủ trả. */
  id: string
  email: string
  name: string
  isOperator: boolean
  secondFactor: boolean
}

let manager: UserManager

const createManager = (authority: string) =>
  new UserManager({
    authority,
    client_id: 'omnistock-web',
    redirect_uri: location.origin + CALLBACK_PATH,
    post_logout_redirect_uri: `${location.origin}/`,
    // Token chỉ nằm trong bộ nhớ. Tải lại trang thì đi qua Keycloak một lượt, còn phiên là vào thẳng.
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    stateStore: new WebStorageStateStore({ store: sessionStorage }),
    automaticSilentRenew: true,
  })

const otherTabs = new BroadcastChannel('omnistock-session')

const currentPath = () => location.pathname + location.search + location.hash

export const signIn = () => manager.signinRedirect({ state: currentPath() })

/** Qua lớp thứ hai. Chưa có mã thì Keycloak dẫn đi cài, xong quay về returnTo. */
export const confirmSecondFactor = (returnTo = currentPath()) =>
  manager.signinRedirect({ state: returnTo, acr_values: '2' })

/** Đổi điện thoại hay thêm máy dự phòng. Keycloak hỏi lại mật khẩu và mã cũ trước. */
export const addAuthenticator = () =>
  manager.signinRedirect({
    state: currentPath(),
    extraQueryParams: { kc_action: 'CONFIGURE_TOTP' },
  })

/** Kết thúc cả phiên Keycloak: máy ở quầy có nhiều người dùng chung. */
export const signOut = () => {
  otherTabs.postMessage('signed-out')
  return manager.signoutRedirect()
}

/** Tab khác vừa đăng xuất: bỏ token ngay, nơi gọi phải xóa màn hình. */
export const onSignedOutElsewhere = (clearScreen: () => void) => {
  otherTabs.onmessage = () => {
    void manager?.removeUser()
    clearScreen()
  }
}

/** Trả về null khi trình duyệt đang được chuyển sang trang đăng nhập. */
export async function startSession(): Promise<Account | null> {
  manager = createManager((await readConfig()).issuer)

  if (location.pathname !== CALLBACK_PATH) {
    await signIn()
    return null
  }
  const query = new URLSearchParams(location.search)
  if (!query.has('state')) {
    history.replaceState(null, '', '/')
    await signIn()
    return null
  }
  const user = await manager.signinCallback()
  if (!user) throw new Error('Không nhận được phiên đăng nhập')
  history.replaceState(null, '', safeReturnPath(user.state))
  configureHttp({ token, tenantId: tenantInUrl })
  return accountOf(user)
}

export const tenantInUrl = () => /^\/shops\/([^/]+)/.exec(location.pathname)?.[1] ?? null

async function token(): Promise<string> {
  let user = await manager.getUser()
  if (user?.expired) user = await manager.signinSilent().catch(() => null)
  if (!user) {
    throw new ApiError(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.')
  }
  return user.access_token
}

function accountOf(user: User): Account {
  return {
    id: user.profile.sub,
    email: user.profile.email ?? '',
    // Keycloak ghép tên trước họ; người Việt đọc họ trước.
    name:
      [user.profile.family_name, user.profile.given_name].filter(Boolean).join(' ') ||
      (user.profile.email ?? ''),
    ...readAccessToken(user.access_token),
  }
}
