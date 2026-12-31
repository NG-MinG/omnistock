import { seatedBack } from '../../../infra/local/sql'
import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  signIn,
  test,
} from './support'

const ORDERING = 'http://localhost:5174'
const inVietnam = (at: number) =>
  new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(at)
const HOUR = 3_600_000

test('giá phòng theo khung giờ: đặt lịch, mở phòng theo giá mới, khách biết trước lúc đổi giá', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Hát Hai Giá')
  await shop.api('PUT', `${shop.at}/tables/${shop.table}`, {
    area: 'Tầng 2',
    name: 'Phòng 1',
    position: 1,
    active: true,
    hourlyRate: 60_000,
    minuteStep: 1,
    version: 0,
  })
  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )

  // Hai giờ quanh lúc này giá tăng 50%, sau đó về như thường.
  await signIn(page, 'chu.quan', `/shops/${shop.id}/offers?view=prices`)
  await page.getByRole('button', { name: 'Thêm lịch' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('radio', { name: 'Tăng giá' }).check()
  await form.getByLabel('Phần trăm tăng').fill('50')
  await form.getByLabel('Tên khách thấy').fill('Giờ đông')
  await form.getByLabel('Từ', { exact: true }).fill(inVietnam(Date.now() - HOUR))
  await form.getByLabel('Đến', { exact: true }).fill(inVietnam(Date.now() + HOUR))
  await form.getByRole('radio', { name: 'Tiền giờ của bàn' }).check()
  await expect(form.getByRole('switch', { name: 'Cả đơn web, kênh khác' })).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await form.getByRole('button', { name: 'Lưu lịch' }).click()
  await expect(form).toHaveCount(0)
  await expect(
    page.getByText(/Tiền giờ của bàn|Tăng 50% tiền giờ/).filter({ visible: true }),
  ).toBeVisible()

  const guest = await (
    await browser.newContext({ viewport: { width: 360, height: 740 } })
  ).newPage()
  await guest.goto(`${ORDERING}/#${code}`)
  await expect(guest.getByText(/90\.000\s₫\/giờ \(từ \d\d:\d\d là 60\.000\s₫\)/)).toBeVisible()
  await expect(guest.getByText(/50\.000\s₫/).first()).toBeVisible() // giá món không đổi
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await guest.context().close()

  await page.goto(`/shops/${shop.id}/tables`)
  await expect(page.getByText(/90\.000\s₫\/giờ/)).toBeVisible()
  const session = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/sessions/${session}`, { tableId: shop.table })
  seatedBack(session, 60)
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  const clocks = page.getByRole('region', { name: 'Tính giờ' })
  await clocks.getByRole('button', { name: /^Dừng/ }).click()
  await expect(page.getByRole('button', { name: 'Thu 90.000' })).toBeVisible()
})
