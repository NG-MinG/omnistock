import { randomUUID } from 'node:crypto'
import { expect, hire, holdPrint, printSlip, signIn, test } from '../e2e/support'
import { sampleShop, shot, slipShot } from './shots'

test('in phiếu, sổ phiếu đã in, mẫu in', async ({ page }) => {
  const shop = await sampleShop()
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const { session, orderId } = await shop.seat(2)
  const bill = { kind: 'BILL', documentId: orderId }
  await cashier('PUT', `${shop.at}/prints/${randomUUID()}`, bill)
  await page.setViewportSize({ width: 1180, height: 760 })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables/${session}`)
  const again = page.getByRole('button', { name: 'In lại lần 2' })
  await expect(again).toBeVisible()
  await page.getByRole('button', { name: 'Việc khác với bill' }).click()
  await shot(page, '29-1-nut-in', [again, page.getByRole('menuitem', { name: 'In phiếu bếp' })])
  await page.keyboard.press('Escape')

  await printSlip(page, 'In lại lần 2')
  await page.setViewportSize({ width: 302, height: 520 })
  await slipShot(page, '29-2-in-lai')
  await page.emulateMedia({ media: 'screen' })
  await page.setViewportSize({ width: 1180, height: 760 })
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))

  await page.goto(`/shops/${shop.id}/kitchen`)
  const ticket = page.getByRole('button', { name: 'In phiếu bếp, Bàn 1' })
  await expect(ticket).toBeVisible()
  await shot(page, '29-3-bep', [ticket])
  await holdPrint(page)
  await ticket.click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))

  await cashier('PUT', `${shop.at}/orders/${orderId}/payments/${randomUUID()}`, {
    method: 'CASH',
    amount: 100_000,
    tendered: 100_000,
  })
  await page.goto(`/shops/${shop.id}/orders/${orderId}`)
  await printSlip(page, 'In phiếu thanh toán')
  await page.setViewportSize({ width: 302, height: 480 })
  await slipShot(page, '29-4-thanh-toan')
  await page.emulateMedia({ media: 'screen' })
  await page.setViewportSize({ width: 1180, height: 760 })

  await page.goto(`/shops/${shop.id}/prints`)
  await expect(page.getByRole('link', { name: 'Bàn 1' }).first()).toBeVisible()
  await shot(page, '29-5-da-in', [
    page.getByRole('combobox', { name: 'Loại phiếu' }),
    page.getByRole('combobox', { name: 'Lần in' }),
    page.getByText('Lần 2', { exact: true }),
  ])
  await page.setViewportSize({ width: 1180, height: 860 })
  await page.goto(`/shops/${shop.id}/prints?view=templates`)
  const save = page.getByRole('button', { name: 'Lưu mẫu' })
  await expect(save).toBeVisible()
  await shot(page, '29-6-mau-in', [
    page.getByRole('combobox', { name: 'Loại phiếu' }),
    page.getByRole('group', { name: 'Khổ giấy' }),
    page.getByRole('button', { name: 'Thêm khối' }),
    page.getByRole('button', { name: 'Dời Điện thoại' }),
    page.getByRole('combobox', { name: 'Dữ liệu mẫu' }),
    save,
    page.getByRole('button', { name: 'In thử' }),
  ])
  await page.getByRole('button', { name: 'Lời cuối phiếu', exact: true }).click()
  await page.getByRole('button', { name: 'Thêm khối' }).click()
  await page.getByRole('menuitem', { name: 'Dòng chữ' }).click()
  await page.keyboard.type('Cảm ơn ')
  await page.getByRole('button', { name: 'Chèn biến' }).click()
  await page.getByRole('menuitem', { name: 'Tên khách' }).click()
  const text = page.getByRole('textbox', { name: 'Nội dung dòng chữ' })
  await expect(text).toContainText('Tên khách')
  await page.keyboard.type(', hẹn gặp lại!')
  await shot(page, '29-7-dong-chu', [
    text,
    page.getByRole('button', { name: 'Chèn biến' }),
    page.getByRole('group', { name: 'Cỡ chữ' }),
    page.getByRole('button', { name: 'Lên', exact: true }),
  ])
})
