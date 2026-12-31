import { API, signIn, test } from '../e2e/support'
import { shot } from './shots'

test('người vận hành gọi lại người đăng ký chạy thí điểm', async ({ page }) => {
  const people = [
    ['Trần Văn Bình', '0987654321', 'Tạp hóa, siêu thị nhỏ', 'Hàng gần hết hạn không ai báo'],
    ['Nguyễn Thị Lan', '0912345678', 'Điện thoại, điện máy', 'Tiền chuyển khoản không khớp bill'],
  ]
  for (const [name, phone, trade, note] of people) {
    await fetch(`${API}/public/pilot-requests/${crypto.randomUUID()}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...{ name, phone, trade, note, shopSize: '1 chi nhánh' },
        ...{ consent: true, consentVersion: '2026-12-28' },
      }),
    })
  }
  await signIn(page, 'van.hanh', '/platform/pilot-requests')
  const lan = page.getByRole('button', { name: 'Việc với Nguyễn Thị Lan' }).first()
  await shot(page, '8-5-dang-ky-moi', [page.getByLabel('Tên, số điện thoại, ngành'), lan])
  await lan.click()
  await page.getByRole('menuitem', { name: 'Ghi kết quả' }).click()
  await page.getByRole('radio', { name: 'Muốn chạy thử' }).check()
  await page.getByLabel('Ghi chú').fill('Hẹn ghé cửa hàng sáng thứ Hai')
  await shot(page, '8-6-ghi-ket-qua', [
    page.getByRole('dialog').locator('fieldset'),
    page.getByLabel('Ghi chú'),
    page.getByRole('button', { name: 'Lưu kết quả' }),
  ])
})
