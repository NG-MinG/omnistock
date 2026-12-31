import { expect, test } from '@playwright/test'
import { seatedBack } from '../../../infra/local/sql'
import { act, expectAccessible, expectNoSidewaysScroll, openForSale, signIn } from './support'

const openShift = (shop: Awaited<ReturnType<typeof openForSale>>) =>
  shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })

test('bida không gọi món: đặt giá giờ, dừng, sửa số phút, thu tiền, đóng bàn', async ({ page }) => {
  const shop = await openForSale('Quán Bida')
  await openShift(shop)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables?view=arrange`)
  await act(page, 'Sửa Bàn 1')
  await page.getByLabel('Giá một giờ').fill('60000')
  await page.getByLabel('Làm tròn lên').click()
  await page.getByRole('option', { name: '30 phút' }).click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu bàn' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/60\.000\s₫\/giờ/)).toBeVisible()

  const session = crypto.randomUUID()
  await shop.api('PUT', `${shop.at}/sessions/${session}`, { tableId: shop.table })
  seatedBack(session, 125)
  await page.goto(`/shops/${shop.id}/tables`)
  await page.getByRole('button', { name: /Bàn 1.*150\.000.*Đang tính giờ/ }).click()
  const clocks = page.getByRole('region', { name: 'Tính giờ' })
  await expect(clocks).toContainText('tính 2 giờ 30')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await act(page, 'Đóng bàn')
  await expect(page.getByText(/còn đang tính giờ/)).toBeVisible()

  await clocks.getByRole('button', { name: /^Dừng/ }).click()
  await expect(page.getByRole('button', { name: 'Thu 150.000' })).toBeVisible()

  await clocks.getByRole('button', { name: 'Sửa giờ Bàn 1' }).click()
  await page.getByRole('menuitem', { name: 'Sửa số phút' }).click()
  await page.getByLabel('Khách ngồi thật').fill('300')
  await page.getByLabel('Lý do').fill('Quên bấm dừng')
  await page.getByRole('button', { name: 'Lưu số phút' }).click()
  await expect(page.getByText('Nhập từ 0 tới 125 phút')).toBeVisible()
  await page.getByLabel('Khách ngồi thật').fill('90')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu số phút' }).click()
  await page.getByRole('button', { name: 'Thu 90.000' }).click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  await expect(page).toHaveURL(/tables(\?|$)/)
  await page.goto(`/shops/${shop.id}/reports`)
  await page.getByRole('button', { name: 'Bán được gồm gì' }).click()
  await expect(page.getByText(/^Tiền giờ90\.000\s₫$/)).toBeVisible()
})

test('khách ngồi tiếp: chạy tiếp từ đầu, tiền giờ rút khỏi bill', async ({ page }) => {
  const shop = await openForSale('Quán Hát')
  await shop.api('PUT', `${shop.at}/tables/${shop.table}`, {
    area: 'Tầng trệt',
    name: 'Phòng 1',
    position: 1,
    active: true,
    hourlyRate: 120_000,
    minuteStep: 60,
    version: 0,
  })
  const { session } = await shop.seat(1)
  seatedBack(session, 30)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  const clocks = page.getByRole('region', { name: 'Tính giờ' })
  await clocks.getByRole('button', { name: /^Dừng/ }).click()
  await expect(page.getByRole('list', { name: 'Cách tính' })).toContainText('Tiền giờ')
  await expect(page.getByRole('button', { name: 'Thu 170.000' })).toBeVisible()
  await clocks.getByRole('button', { name: 'Sửa giờ Phòng 1' }).click()
  await page.getByRole('menuitem', { name: 'Chạy tiếp' }).click()
  await expect(page.getByRole('button', { name: 'Thu 50.000' })).toBeVisible()
  await expect(clocks.getByRole('button', { name: /^Dừng/ })).toBeVisible()
})
