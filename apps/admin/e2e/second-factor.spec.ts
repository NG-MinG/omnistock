import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { totp } from '../../../infra/local/otp'
import { call, expect, expectAccessible, newPerson, newTaxCode, PASSWORD, test } from './support'

const REALM = 'http://localhost:8181/realms/omnistock'
async function inviteOwner(email: string) {
  const id = randomUUID()
  const { code } = await call<{ code: string }>('van.hanh', 'PUT', `/platform/tenants/${id}`, id, {
    name: 'Quán Hai Lớp',
    taxCode: newTaxCode(),
    ownerEmail: email,
    storeName: 'Chi nhánh 1',
  })
  return `/accept-invitation#${code}`
}

async function typePassword(page: Page, email: string, password = PASSWORD) {
  await page.locator('#username').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('#kc-login').click()
}

/** Từ thông báo của ứng dụng tới khi Keycloak trả về. Trả về khóa để tạo mã sau này. */
async function setUpAuthenticator(page: Page) {
  await page.getByRole('button', { name: 'Bật xác thực hai lớp' }).click()
  const secret = await page.locator('input[name=totpSecret]').inputValue()
  await page.locator('#totp').fill(totp(secret))
  await page.locator('#userLabel').fill('Điện thoại')
  await page.locator('#saveTOTPBtn').click()
  await page.locator('#kcRecoveryCodesConfirmationCheck').check()
  await page.locator('#saveRecoveryAuthnCodesBtn').click()
  await page.waitForURL((url) => url.port === '5173' && url.pathname !== '/auth/callback')
  return secret
}

test('chủ quán mới phải cài mã rồi mới vào được quán, lời mời không mất', async ({ page }) => {
  const email = await newPerson()
  await page.goto(await inviteOwner(email))
  await typePassword(page, email)
  await page.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(page.getByRole('heading', { name: 'Cần xác thực hai lớp' })).toBeVisible()
  await expectAccessible(page)

  const secret = await setUpAuthenticator(page)
  await page.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(page.getByText('Chưa có đơn nào trong ngày này.')).toBeVisible()
  await page.reload() // còn phiên thì không hỏi lại mã
  await expect(page.getByText('Chưa có đơn nào trong ngày này.')).toBeVisible()

  // Đổi điện thoại: phải chứng minh lại bằng cả mật khẩu và mã cũ.
  await page.waitForTimeout(1_100) // Keycloak tính tuổi đăng nhập theo giây tròn
  await page.getByRole('button', { name: /^Tài khoản/ }).click()
  await page.getByRole('menuitem', { name: 'Thêm điện thoại nhận mã' }).click()
  await page.locator('#password').fill(PASSWORD)
  await page.locator('#kc-login').click()
  await page.locator('#otp').fill(totp(secret))
  await page.locator('#kc-login').click()
  await expect(page.locator('#totp')).toBeVisible()
})

test('chỉ có mật khẩu và hộp thư thì không gỡ được lớp thứ hai', async ({ page, browser }) => {
  const email = await newPerson()
  // Kẻ gian đăng nhập bằng mật khẩu trước khi chủ quán cài mã, và giữ phiên đó.
  const thief = await (await browser.newContext()).newPage()
  await thief.goto('/')
  await typePassword(thief, email)
  await expect(thief.getByRole('heading', { name: 'Chọn cửa hàng' })).toBeVisible()
  const token = thief.waitForRequest((r) => r.url().includes('/api/v1/me/tenants'))
  await thief.reload()
  const authorization = (await (await token).allHeaders()).authorization ?? ''

  await page.goto(await inviteOwner(email))
  await typePassword(page, email)
  await page.getByRole('button', { name: 'Nhận lời mời' }).click()
  await page.getByRole('button', { name: 'Bật xác thực hai lớp' }).click()
  await page.locator('#logout-sessions').uncheck() // trường hợp xấu nhất: phiên cũ vẫn sống
  const secret = await page.locator('input[name=totpSecret]').inputValue()
  await page.locator('#totp').fill(totp(secret))
  await page.locator('#saveTOTPBtn').click()
  await page.locator('#logout-sessions').uncheck()
  await page.locator('#kcRecoveryCodesConfirmationCheck').check()
  await page.locator('#saveRecoveryAuthnCodesBtn').click()
  await page.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(page.getByText('Chưa có đơn nào trong ngày này.')).toBeVisible()

  // Phiên của kẻ gian vẫn còn, nhưng vào quán thì bị đòi mã.
  await thief.goto('/')
  await thief.getByRole('button', { name: 'Bật xác thực hai lớp' }).click()
  await expect(thief.locator('#otp')).toBeVisible()

  // Gắn điện thoại của mình, tạo mã dự phòng mới: hỏi mật khẩu rồi vẫn hỏi mã cũ.
  for (const action of ['CONFIGURE_TOTP', 'CONFIGURE_RECOVERY_AUTHN_CODES']) {
    const query = new URLSearchParams({
      client_id: 'omnistock-web',
      redirect_uri: 'http://localhost:5173/auth/callback',
      response_type: 'code',
      scope: 'openid',
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      code_challenge_method: 'S256',
      kc_action: action,
    })
    await thief.goto(`${REALM}/protocol/openid-connect/auth?${query}`)
    await thief.locator('#password').fill(PASSWORD)
    await thief.locator('#kc-login').click()
    await expect(thief.locator('#otp')).toBeVisible()
  }

  // API tài khoản của Keycloak xóa được mã mà không hỏi gì, nên phải tắt hẳn.
  const account = await fetch(`${REALM}/account/credentials`, {
    headers: { Authorization: authorization, Accept: 'application/json' },
  })
  expect(account.status).toBe(404)

  // Đọc được hộp thư: đổi được mật khẩu, nhưng vẫn cần mã.
  const reader = await (await browser.newContext()).newPage()
  await reader.goto('/')
  await reader.getByRole('link', { name: 'Quên mật khẩu' }).click()
  await reader.locator('#username').fill(email)
  await reader.locator('#kc-reset-password-form [type=submit]').click()
  await reader.goto(await resetLink(email))
  await reader.locator('#password-new').fill('mat-khau-ke-gian-8')
  await reader.locator('#password-confirm').fill('mat-khau-ke-gian-8')
  await reader.locator('#kc-passwd-update-form [type=submit]').click()
  await reader.goto('/')
  await typePassword(reader, email, 'mat-khau-ke-gian-8')
  await expect(reader.locator('#otp')).toBeVisible()
})

async function resetLink(email: string) {
  let link: string | undefined
  await expect(async () => {
    const found = await fetch(
      `http://localhost:8125/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    )
    const { messages } = (await found.json()) as { messages: { ID: string }[] }
    const mail = await fetch(`http://localhost:8125/api/v1/message/${messages[0]?.ID}`)
    const { Text } = (await mail.json()) as { Text: string }
    link = /http:\/\/localhost:8181\S+/.exec(Text)?.[0]
    expect(link).toBeTruthy()
  }).toPass({ timeout: 5_000 })
  return link ?? ''
}
