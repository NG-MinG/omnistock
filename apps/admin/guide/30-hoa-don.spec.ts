import { randomUUID } from 'node:crypto'
import { expect, hire, printSlip, signIn, test } from '../e2e/support'
import { phonePage, sampleShop, shot, slipShot } from './shots'

test('ghi yêu cầu hóa đơn, khách tự điền, ghi số', async ({ page, browser }) => {
  const shop = await sampleShop()
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  await shop.api('PUT', '/settings', { changes: [{ name: 'INVOICE_BY_GUEST', value: 1 }] })
  const sell = async (quantity: number) => {
    const { session, orderId } = await shop.seat(quantity)
    await cashier('PUT', `${shop.at}/orders/${orderId}/payments/${randomUUID()}`, {
      method: 'CASH',
      amount: 50_000 * quantity,
      tendered: 50_000 * quantity,
    })
    await shop.api('PUT', `${shop.at}/sessions/${session}/closed`)
    return orderId
  }
  const [orderId, second] = [await sell(3), await sell(2)]
  await sell(1)
  await cashier('PUT', `${shop.at}/invoices/${randomUUID()}`, {
    orderId: second,
    buyer: { kind: 'PERSON', name: 'Trần Văn Bình', email: 'binh@vidu.vn' },
    fromCustomer: false,
  })
  await page.setViewportSize({ width: 1180, height: 760 })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${orderId}`)
  const ask = page.getByRole('button', { name: 'Lấy hóa đơn' })
  await expect(ask).toBeVisible()
  await shot(page, '30-1-lay-hoa-don', [ask])
  await ask.click()
  await page.getByLabel('Mã số thuế').fill('0312345678')
  await page.getByLabel('Tên đơn vị').fill('Công ty TNHH Hoa Sen')
  await page.getByLabel('Địa chỉ').fill('9 Hai Bà Trưng, Quận 1, TP. Hồ Chí Minh')
  await page.getByLabel('Email nhận hóa đơn').fill('ketoan@hoasen.vn')
  await shot(page, '30-2-thong-tin', [
    page.getByRole('group', { name: 'Người mua' }),
    page.getByLabel('Mã số thuế'),
    page.getByRole('button', { name: 'Ghi yêu cầu' }),
  ])
  await page.getByRole('button', { name: 'Ghi yêu cầu' }).click()
  await expect(page.getByRole('region', { name: 'Hóa đơn' })).toBeVisible()

  await printSlip(page, 'In phiếu thanh toán')
  await page.setViewportSize({ width: 302, height: 520 })
  await slipShot(page, '30-3-ma-tren-phieu')
  await page.emulateMedia({ media: 'screen' })
  await page.setViewportSize({ width: 1180, height: 760 })

  const third = await sell(2)
  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/orders/${third}/invoice-code`,
  )
  const phone = await phonePage(browser, 'http://localhost:5174')
  await phone.goto(`/#bill=${code}`)
  await phone.getByLabel('Mã số thuế').fill('0312345678')
  await phone.getByLabel('Tên đơn vị').fill('Công ty TNHH Hoa Sen')
  await phone.getByLabel('Địa chỉ').fill('9 Hai Bà Trưng, Quận 1')
  await shot(phone, '30-4-khach-tu-dien', [
    phone.getByRole('group', { name: 'Người mua' }),
    phone.getByRole('button', { name: 'Gửi cho cửa hàng' }),
  ])
  await phone.context().close()

  await page.goto(`/shops/${shop.id}/invoices`)
  const buyer = page.getByRole('button', { name: 'Công ty TNHH Hoa Sen' })
  await expect(buyer).toBeVisible()
  await shot(page, '30-5-danh-sach', [
    page.getByRole('button', { name: /^Chờ xuất/ }),
    page.getByRole('button', { name: /^Chưa có hóa đơn/ }),
    page.getByRole('button', { name: 'Tải bảng kê (CSV)' }),
    buyer,
  ])
  await buyer.click()
  await shot(page, '30-6-chi-tiet', [
    page.getByRole('button', { name: 'Ghi số hóa đơn' }),
    page.getByRole('button', { name: 'Chép thông tin người mua' }),
  ])
  await page.getByRole('button', { name: 'Ghi số hóa đơn' }).click()
  await page.getByLabel('Ký hiệu').fill('1C26TAA')
  await page.getByPlaceholder('00000125').fill('126')
  await shot(page, '30-7-ghi-so', [
    page.getByLabel('Ký hiệu'),
    page.getByPlaceholder('00000125'),
    page.getByRole('button', { name: 'Ngày hóa đơn' }),
    page.getByRole('button', { name: 'Ghi số', exact: true }),
  ])

  await page.goto(`/shops/${shop.id}/settings?part=invoices`)
  const guests = page.getByRole('switch', { name: 'Khách tự điền thông tin hóa đơn' })
  await expect(guests).toBeVisible()
  await shot(page, '30-8-thiet-lap', [guests, page.getByLabel('Điền được sau khi trả tiền')])
})
