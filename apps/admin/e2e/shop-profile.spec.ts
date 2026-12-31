import { fileURLToPath } from 'node:url'
import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  printSlip,
  signIn,
  test,
} from './support'

/** Nền trong suốt, để thử luôn việc đổi PNG sang JPEG. */
const LOGO = fileURLToPath(new URL('../preview/logo-mau.png', import.meta.url))
const ADDRESS = '12 Nguyễn Trãi, Quận 1'

test('logo, địa chỉ, điện thoại: chủ quán nhập, hiện trên phiếu và trang khách', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Có Logo')
  const { session } = await shop.seat(1)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)

  await act(page, 'Thêm logo')
  await page.getByLabel('Thêm ảnh').setInputFiles(LOGO)
  await expect(page.getByText('Đổi ảnh')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu logo' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Hiện ngay ở góc trên và trong trang, không phải tải lại.
  const logos = page.locator('img[src*="/public/photos/"]')
  await expect(logos).toHaveCount(2)
  await expect
    .poll(() => logos.first().evaluate((i) => (i as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(100)
  const corner = await logos.first().evaluate((i) => {
    const canvas = document.createElement('canvas')
    const draw = canvas.getContext('2d')
    draw?.drawImage(i as HTMLImageElement, 0, 0)
    return [...(draw?.getImageData(2, 2, 1, 1).data ?? [])]
  })
  expect(Math.min(...corner.slice(0, 3)), 'nền trong suốt thành trắng').toBeGreaterThan(245)

  await act(page, 'Sửa thông tin', 'Việc với Chi nhánh 1')
  await page.getByLabel('Địa chỉ').fill(ADDRESS)
  await page.getByLabel('Số điện thoại').fill('0901')
  await page.getByRole('button', { name: 'Lưu cửa hàng' }).click()
  await expect(page.getByText('Số điện thoại có 8 tới 15 chữ số')).toBeVisible()
  await page.getByLabel('Số điện thoại').fill('0901 234 567')
  await page.getByRole('button', { name: 'Lưu cửa hàng' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('main').getByText(ADDRESS)).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await page.goto(`/shops/${shop.id}/tables/${session}?store=${shop.store}`)
  await expect(page.getByRole('button', { name: /^Thu / }).first()).toBeVisible()
  await printSlip(page, 'In tạm tính')
  await expect(page.getByText(ADDRESS)).toBeVisible()
  await expect(page.getByText('ĐT: 0901 234 567')).toBeVisible()
  const printed = page.locator('img[src*="/public/photos/"]:visible')
  await expect(printed).toHaveCount(1)
  expect(await printed.evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(100)

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } })
  const guest = await context.newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByText(ADDRESS)).toBeVisible()
  await expect(guest.getByRole('link', { name: 'Gọi 0901 234 567' })).toHaveAttribute(
    'href',
    'tel:0901234567',
  )
  await expect(guest.locator('header img')).toBeVisible()
  await expectAccessible(guest)
  await expectNoSidewaysScroll(guest)
  await context.close()
})

test('hai người sửa một cửa hàng: người lưu sau được chọn, không mất địa chỉ', async ({ page }) => {
  const shop = await openForSale('Quán Sửa Chung')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await act(page, 'Sửa thông tin', 'Việc với Chi nhánh 1')
  await page.getByLabel('Số điện thoại').fill('0901234567')
  await shop.api('PUT', shop.at, { name: 'Chi nhánh 1', address: ADDRESS, version: 0 })
  await page.getByRole('button', { name: 'Lưu cửa hàng' }).click()
  await expect(page.getByText(`Bản mới: Chi nhánh 1 · ${ADDRESS}`)).toBeVisible()
  await page.getByRole('button', { name: 'Lấy bản mới' }).click()
  await expect(page.getByLabel('Địa chỉ')).toHaveValue(ADDRESS)
  await page.getByLabel('Số điện thoại').fill('0901234567')
  await page.getByRole('button', { name: 'Lưu cửa hàng' }).click()
  await expect(page.getByRole('main').getByText('0901234567')).toBeVisible()
  await expect(page.getByRole('main').getByText(ADDRESS)).toBeVisible()
})
