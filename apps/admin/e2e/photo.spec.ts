import { act, expect, expectAccessible, openForSale, rowOf, signIn, test } from './support'

const PHOTO = 'preview/anh-mon.jpg'

/** Ảnh quán tự thêm, không phải ảnh mẫu. */
const OWN = 'img[src*="/public/photos/"]'

test('thêm ảnh món: nhân viên và khách cùng thấy; bỏ ảnh thì về ảnh mẫu', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Có Ảnh')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  const dish = page.getByRole('main').getByRole('button', { name: /^Phở bò/ })
  await dish.click()
  await page.getByLabel('Thêm ảnh').setInputFiles({
    name: 'don-hang.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('không phải ảnh'),
  })
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Thêm ảnh').setInputFiles(PHOTO)
  await expect(page.getByText('Đổi ảnh')).toBeVisible()
  await expectAccessible(page)

  // Rớt mạng lúc gửi ảnh: giữ ảnh đã chọn, bấm lại là xong.
  await page.route('**/api/v1/photos', (route) => route.abort(), { times: 1 })
  await page.getByRole('button', { name: 'Lưu món' }).click()
  await expect(page.getByText('Không kết nối được')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu món' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => shownWidth(rowOf(page, 'Phở bò').locator(OWN))).toBeGreaterThan(0)

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect.poll(() => shownWidth(guest.locator('li img').first())).toBeGreaterThan(0)
  await expectAccessible(guest)
  await guest.context().close()

  await dish.click()
  await page.getByRole('button', { name: 'Bỏ ảnh' }).click()
  await page.getByRole('button', { name: 'Lưu món' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rowOf(page, 'Phở bò').locator(OWN)).toHaveCount(0)
})

test('ảnh mẫu chỉ quán thấy, tới khi chủ quán chọn dùng', async ({ page, browser }) => {
  const shop = await openForSale('Quán Ảnh Mẫu')
  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByText('Phở bò').first()).toBeVisible()
  await expect(guest.locator('li img')).toHaveCount(0)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await expect.poll(() => shownWidth(rowOf(page, 'Phở bò').locator('img'))).toBeGreaterThan(0)
  await expect(rowOf(page, 'Phở bò').locator(OWN)).toHaveCount(0)
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Phở bò/ })
    .click()
  await expect(page.getByText('Ảnh mẫu, khách chưa thấy')).toBeVisible()
  await page.getByRole('button', { name: 'Dùng ảnh mẫu' }).click()
  await expect(page.getByText('Đổi ảnh')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu món' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => shownWidth(rowOf(page, 'Phở bò').locator(OWN))).toBeGreaterThan(0)
  await guest.reload()
  await expect.poll(() => shownWidth(guest.locator('li img').first())).toBeGreaterThan(0)
  await guest.context().close()
})

test('thêm nguyên liệu kèm ảnh thì ảnh hiện ở danh sách kho', async ({ page }) => {
  const shop = await openForSale('Quán Kho Có Ảnh')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  await act(page, 'Thêm nguyên liệu')
  await page.getByLabel('Tên').fill('Thịt bò')
  await page.getByLabel('Thêm ảnh').setInputFiles(PHOTO)
  await expect(page.getByText('Đổi ảnh')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu nguyên liệu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => shownWidth(rowOf(page, 'Thịt bò').locator(OWN))).toBeGreaterThan(0)
})

/** 0 khi trình duyệt không tải được ảnh. */
const shownWidth = (image: import('@playwright/test').Locator) =>
  image.evaluate((e: HTMLImageElement) => e.naturalWidth)
