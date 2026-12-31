import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { SENDING } from '../playwright.config'

test('đăng ký: số sai thì báo, số đúng thì soạn tin, không gửi gì đi', async ({ page }) => {
  await page.goto('/#contact')
  const sent: string[] = []
  page.on('request', (r) => r.method() !== 'GET' && sent.push(r.url()))
  await page.getByLabel('Tên của bạn').fill('Nguyễn Thị Lan')
  await page.getByLabel('Bạn bán gì?').selectOption('Nhà thuốc')
  await expect(page.getByText('nên chưa hợp để dùng')).toBeVisible()
  const phone = page.getByLabel('Số điện thoại')
  await phone.fill('0912')
  await page.getByRole('button', { name: 'Soạn tin đăng ký' }).click()
  await expect(page.getByText('Số này chưa đủ')).toBeVisible()
  await expect(phone).toBeFocused()
  await phone.fill('+84 912 345 678')
  await page.getByLabel(/Việc đang vướng nhất/).fill('Két lệch <b>hoài</b>')
  await page.getByRole('button', { name: 'Soạn tin đăng ký' }).click()
  const ready = page.getByRole('group', { name: 'Tin đã soạn xong, chưa gửi' })
  await expect(ready).toContainText('Điện thoại: 0912345678')
  await expect(ready).toContainText('Két lệch <b>hoài</b>')
  const { violations } = await new AxeBuilder({ page }).include('.sign-up').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await ready.getByRole('button', { name: 'Sửa lại' }).click()
  await expect(phone).toHaveValue('+84 912 345 678')
  expect(sent).toEqual([])
})

test('điện thoại: menu mở, đóng bằng Esc, dẫn tới đúng phần', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 })
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Menu gọn' })
  await page.locator('.menu summary').click()
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await page.locator('.menu summary').click()
  await menu.getByRole('link', { name: 'Câu hỏi thường gặp' }).click()
  await expect(menu).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Câu hỏi thường gặp' })).toBeInViewport()
})

test('trang quyền riêng tư đọc được, không lỗi tiếp cận', async ({ page }) => {
  await page.goto('/privacy/')
  await expect(page.getByRole('heading', { name: 'Quyền riêng tư', level: 1 })).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test.describe('gửi đăng ký vào hệ thống', () => {
  test.use({ baseURL: SENDING })
  const submit = (page: Page) => page.getByRole('button', { name: 'Gửi đăng ký' })

  async function fill(page: Page) {
    await page.goto('/#contact')
    await page.getByLabel('Tên của bạn').fill('Nguyễn Thị Lan')
    await page.getByLabel('Số điện thoại', { exact: true }).fill('+84 912 345 678')
    await page.getByLabel('Bạn bán gì?').selectOption('Nhà thuốc')
  }

  /** Trả lời lần lượt theo `answers`; 0 là mất mạng. */
  async function api(page: Page, answers: number[]) {
    const calls: { id: string; body: Record<string, unknown> }[] = []
    await page.route('**/api/v1/public/pilot-requests/*', async (route) => {
      const request = route.request()
      calls.push({ id: request.url().split('/').pop() ?? '', body: request.postDataJSON() })
      const status = answers[calls.length - 1] ?? 204
      await (status ? route.fulfill({ status }) : route.abort())
    })
    return calls
  }

  test('chưa đồng ý thì không gửi, đồng ý rồi thì báo đã nhận', async ({ page }) => {
    const calls = await api(page, [204])
    await fill(page)
    const consent = page.getByRole('checkbox')
    await expect(consent).not.toBeChecked()
    await submit(page).click()
    expect(calls).toEqual([])
    await consent.check()
    await submit(page).dblclick()
    const done = page.getByRole('group', { name: 'Đã nhận đăng ký' })
    await expect(done).toContainText('0912345678')
    await expect(done).toBeFocused()
    expect(calls).toHaveLength(1)
    expect(calls[0]?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
    expect(calls[0]?.body).toMatchObject({ phone: '0912345678', trade: 'Nhà thuốc', consent: true })
  })

  test('hỏng thì giữ chữ đã gõ, bấm lại vẫn một mã, và tự gửi được', async ({ page }) => {
    const calls = await api(page, [0, 500, 429, 500])
    await fill(page)
    await page.getByRole('checkbox').check()
    const alert = page.locator('.sign-up').getByRole('alert')
    await submit(page).click()
    await expect(alert).toContainText('Chưa gửi được')
    await expect(page.getByLabel('Tên của bạn')).toHaveValue('Nguyễn Thị Lan')
    await submit(page).click()
    await expect.poll(() => calls.length).toBe(2)
    await expect(alert).toContainText('Chưa gửi được')
    await submit(page).click()
    await expect(alert).toContainText('chờ một phút')
    await page.getByLabel('Tên của bạn').fill('Nguyễn Thị Lan Anh')
    await submit(page).click()
    await expect(alert).toContainText('Chưa gửi được')
    expect(new Set(calls.slice(0, 3).map((c) => c.id)).size).toBe(1)
    expect(calls[3]?.id).not.toBe(calls[0]?.id)
    const { violations } = await new AxeBuilder({ page }).include('.sign-up').analyze()
    expect(violations.map((v) => v.id)).toEqual([])
    await page.getByRole('button', { name: 'Tự gửi tin' }).click()
    await expect(page.getByRole('group', { name: 'Tin đã soạn xong, chưa gửi' })).toContainText(
      'Tên: Nguyễn Thị Lan Anh',
    )
  })

  test('trang quyền riêng tư nói đúng là có lưu', async ({ page }) => {
    await page.goto('/privacy/')
    await expect(page.getByText('Quá 12 tháng, đăng ký tự xóa')).toBeVisible()
    await expect(page.getByText('không giữ bản nào')).toHaveCount(0)
  })
})
