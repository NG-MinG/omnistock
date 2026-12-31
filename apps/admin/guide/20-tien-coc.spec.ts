import { randomUUID } from 'node:crypto'
import { choose, expect, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('tiền cọc', async ({ page }) => {
  const shop = await sampleShop()
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const take = (guestName: string, amount: number, note: string) =>
    shop.api('PUT', `${shop.at}/deposits/${randomUUID()}`, {
      guestName,
      phone: '0901234567',
      amount,
      note,
      bookingId: null,
    })
  await take('Anh Tuấn', 1_000_000, 'Tiệc 30 người')
  await take('Cô Sáu', 100_000, 'Bánh sinh nhật')

  await signIn(page, 'chu.quan', `/shops/${shop.id}/shifts?view=deposits`)
  await page.getByRole('button', { name: 'Nhận cọc' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Tên khách/).fill('Chị Lan')
  await dialog.getByLabel('Số điện thoại').fill('0912 345 678')
  await dialog.getByLabel(/^Tiền cọc/).fill('300000')
  await dialog.getByLabel('Cọc cho việc gì').fill('Tiệc 12 người, tối mai')
  const save = dialog.getByRole('button', { name: /^Đã nhận 300\.000/ })
  await shot(page, '20-1-nhan-coc', [
    dialog.getByLabel(/^Tên khách/),
    dialog.getByLabel(/^Tiền cọc/),
    save,
  ])
  await save.click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Chị Lan', exact: true })).toBeVisible()
  await shot(page, '20-2-dang-giu-coc', [
    page.getByRole('navigation', { name: 'Phần của Tiền và ca' }).getByRole('button', {
      name: 'Tiền cọc',
    }),
    page.getByRole('button', { name: 'Chị Lan', exact: true }),
    page.getByRole('button', { name: 'Việc khác của Chị Lan' }),
  ])

  const { session } = await shop.seat(4)
  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await page
    .getByRole('button', { name: /^Thu \d/ })
    .first()
    .click()
  await page.getByRole('radio', { name: 'Trừ cọc' }).check()
  await choose(dialog.getByLabel(/^Cọc của/), /^Chị Lan/)
  await shot(page, '20-3-tru-coc', [
    dialog.locator('label').filter({ hasText: 'Trừ cọc' }),
    dialog.getByLabel(/^Cọc của/),
    dialog.getByRole('button', { name: /^Trừ cọc/ }),
  ])
  await dialog.getByRole('button', { name: /^Trừ cọc/ }).click()
  await expect(dialog).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/shifts?view=deposits`)
  await page.getByRole('button', { name: 'Việc khác của Anh Tuấn' }).click()
  await page.getByRole('menuitem', { name: 'Giữ cọc' }).click()
  await dialog.getByLabel(/^Lý do/).fill('Khách không tới, đã báo trước điều kiện')
  await shot(page, '20-4-giu-coc', [
    dialog.getByLabel(/^Lý do/),
    dialog.getByRole('button', { name: /^Giữ 1/ }),
  ])
})
