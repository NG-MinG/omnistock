import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoSidewaysScroll } from './support'

/**
 * Giao diện đăng nhập ở infra/keycloak/themes. Nâng cấp Keycloak làm vỡ hình thì hỏng ở đây trước.
 * Hai lỗi có sẵn trong template của Keycloak 26.8.4, ta không chép template nên chưa sửa được:
 * - ô email chỉ đọc ở trang nhập mã không gắn nhãn;
 * - trang tạo tài khoản báo lỗi script khi mật khẩu đặt ở bước sau. Vì vậy dùng test gốc của
 *   Playwright, không dùng bản hỏng khi có lỗi script.
 */
test('trang đăng nhập dùng giao diện Omnistock', async ({ page }, info) => {
  const look = async (name: string) => {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true })
    await expectNoSidewaysScroll(page)
    await expectAccessible(page, ['#kc-attempted-username'])
  }
  await page.goto('/')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(238, 246, 241)')
  await expect(page.locator('#kc-header')).toHaveText('Omnistock')
  await look('dang-nhap')

  await page.locator('#username').fill('khong.co@omnistock.localhost')
  await page.locator('#password').fill('sai-mat-khau')
  await page.locator('#kc-login').click()
  await expect(page.getByText('không đúng')).toBeVisible()
  await look('sai-mat-khau')

  await page.getByRole('link', { name: 'Quên mật khẩu' }).click()
  await look('quen-mat-khau')
  await page.goBack()
  await page.getByRole('link', { name: 'Tạo tài khoản' }).click()
  await look('dang-ky')

  await page.goto('/')
  await page.locator('#username').fill('chu.quan')
  await page.locator('#password').fill('local-only')
  await page.locator('#kc-login').click()
  await expect(page.locator('#otp')).toBeVisible()
  await look('nhap-ma')
})
