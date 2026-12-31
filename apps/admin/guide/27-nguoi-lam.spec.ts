import { randomUUID } from 'node:crypto'
import { closedBack } from '../../../infra/local/sql'
import { act, choose, expect, openForSale, signIn, test } from '../e2e/support'
import { businessDay } from '../src/lib/format'
import { shot } from './shots'

test('người làm dịch vụ và hoa hồng', async ({ page }) => {
  const shop = await openForSale('Salon Cô Ba')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'SERVICES' })
  const sample = await shop.addItem('Hàng mồi', 1000)
  await shop.api('PUT', `/menu/items/${sample.id}`, { ...sample.body, active: false, version: 0 })
  for (const [name, price] of [
    ['Cắt tóc', 80_000],
    ['Gội đầu', 50_000],
  ] as const) {
    await shop.api('PUT', `/menu/items/${randomUUID()}`, {
      ...sample.body,
      name,
      price,
      goods: { unit: 'lần', barcodes: [], service: true },
    })
  }
  for (const name of ['Hoa', 'Minh']) {
    await shop.api('PUT', `${shop.at}/workers/${randomUUID()}`, {
      name,
      active: true,
      commissionPercent: name === 'Hoa' ? 30 : 0,
    })
  }
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/appointments`)
  await page.setViewportSize({ width: 1180, height: 860 })
  const box = page.getByRole('dialog')
  await act(page, 'Người làm')
  await box.getByLabel('Hoa hồng của Minh').fill('40')
  await shot(page, '27-1-muc-hoa-hong', [
    box.getByLabel('Hoa hồng của Minh'),
    box.getByRole('button', { name: 'Lưu' }),
  ])
  const more = box.getByRole('button', { name: 'Ngày nghỉ, mức riêng của Hoa' })
  await more.click()
  await box.getByRole('button', { name: 'CN', exact: true }).click()
  await choose(box.getByLabel('Hoa hồng riêng cho'), 'Gội đầu')
  await box.getByLabel('Hoa hồng Gội đầu').fill('40')
  await shot(page, '27-7-muc-rieng', [
    box.getByRole('button', { name: /của Hoa$/ }),
    box.getByRole('button', { name: 'CN', exact: true }),
    box.getByRole('button', { name: /^Thêm ngày nghỉ/ }),
    box.getByLabel('Hoa hồng Gội đầu'),
    box.getByLabel('Hoa hồng riêng cho'),
  ])
  await box.getByRole('button', { name: 'Lưu' }).click()
  await expect(box).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/counter`)
  await page
    .getByRole('button', { name: /^Cắt tóc/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /^Gội đầu/ })
    .first()
    .click()
  await choose(page.getByLabel('Người làm Cắt tóc'), 'Hoa')
  const pay = page.getByRole('button', { name: /^Thu 130\.000/ })
  await shot(page, '27-2-chon-nguoi', [
    page.getByLabel('Người làm Cắt tóc'),
    page.getByLabel('Người làm Gội đầu'),
    pay,
  ])
  await pay.click()
  await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()
  // Chỉ chốt được tới hôm qua, nên đơn mẫu phải là của hôm qua.
  for (const { id } of await shop.api<{ id: string }[]>(
    'GET',
    `${shop.at}/orders?date=${businessDay()}`,
  )) {
    closedBack(id, 1)
  }

  await page.goto(`/shops/${shop.id}/reports?view=staff`)
  const hoa = page.getByRole('button', { name: /^Hoa/ })
  await expect(hoa).toBeVisible()
  const missing = page.getByRole('button', { name: /^Chưa ghi người làm/ })
  await shot(page, '27-3-bao-cao', [hoa, missing])
  await hoa.click()
  const settle = box.getByRole('button', { name: 'Chốt hoa hồng' })
  await shot(page, '27-8-tung-lan-cua-mot-nguoi', [settle])
  await settle.click()
  await shot(page, '27-9-chot-hoa-hong', [
    box.getByRole('button', { name: /^Từ ngày/ }),
    box.getByRole('button', { name: /^Đến hết ngày/ }),
    box.getByRole('button', { name: /^Đã trả/ }),
  ])
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await missing.click()
  const order = box.getByRole('link', { name: /^Quầy/ })
  await shot(page, '27-4-tung-lan-lam', [order])
  await order.click()
  const write = page.getByRole('button', { name: 'Ghi người làm: Gội đầu' })
  await shot(page, '27-5-don-da-dong', [write])
  await write.click()
  await choose(box.getByLabel('Người làm'), 'Minh')
  await shot(page, '27-6-ghi-bu', [
    box.getByLabel('Người làm'),
    box.getByRole('button', { name: 'Lưu người làm' }),
  ])
  await box.getByRole('button', { name: 'Lưu người làm' }).click()
  await expect(box).toHaveCount(0)
})
