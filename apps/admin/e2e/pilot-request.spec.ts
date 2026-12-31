import { API, act, expect, expectAccessible, expectNoSidewaysScroll, signIn, test } from './support'

test('đăng ký thí điểm: gửi không cần đăng nhập, vận hành thấy, ghi kết quả, xóa', async ({
  page,
}) => {
  const name = `Chị Lan ${crypto.randomUUID().slice(0, 8)}`
  const sent = await fetch(`${API}/public/pilot-requests/${crypto.randomUUID()}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      phone: '0912345678',
      trade: 'Tạp hóa',
      shopSize: '1 chi nhánh',
      note: 'Két lệch <b>hoài</b>',
      consent: true,
      consentVersion: '2026-12-28',
    }),
  })
  expect(sent.status).toBe(204)
  expect((await fetch(`${API}/platform/pilot-requests`)).status).toBe(401)

  await signIn(page, 'van.hanh', '/platform')
  await page.getByRole('link', { name: 'Đăng ký mới' }).click()
  await page.getByLabel('Tên, số điện thoại, ngành').fill(name)
  await expect(page.getByText('Két lệch <b>hoài</b>')).toBeVisible()
  await expectNoSidewaysScroll(page)
  await act(page, 'Ghi kết quả', `Việc với ${name}`)
  await page.getByRole('button', { name: 'Lưu kết quả' }).click()
  await expect(page.getByText('Chọn kết quả trước')).toBeVisible()
  await page.getByRole('radio', { name: 'Muốn chạy thử' }).check()
  await page.getByLabel('Ghi chú').fill('Hẹn thứ Hai')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu kết quả' }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Hẹn thứ Hai')).toBeVisible()

  await act(page, 'Xóa', `Việc với ${name}`)
  await page.getByRole('button', { name: 'Xóa đăng ký' }).click()
  await expect(page.getByText('Hẹn thứ Hai')).toHaveCount(0)
})
