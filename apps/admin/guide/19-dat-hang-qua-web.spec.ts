import { randomUUID } from 'node:crypto'
import { expect, hire, rowOf, signIn, test } from '../e2e/support'
import { phonePage, sampleShop, shot } from './shots'

const ORDERING = 'http://localhost:5174'

test('khách đặt qua web, giao tận nơi', async ({ page, browser }) => {
  test.slow()
  const shop = await sampleShop()
  await hire(shop, 'DRIVER')
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const open = (version: number | null) =>
    shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
      accepting: true,
      opensAt: 0,
      closesAt: 1440,
      pickup: true,
      delivery: true,
      leadMinutes: 30,
      minTotal: 50_000,
      freeShipFrom: 300_000,
      checkStock: true,
      booking: false,
      zones: [
        { id: randomUUID(), name: 'Dưới 3 km', fee: 15_000 },
        { id: randomUUID(), name: 'Từ 3 tới 6 km', fee: 25_000 },
      ],
      feeBy: 'ZONE',
      distanceFees: [],
      version,
    })

  // Khung cao để thấy trọn phiếu.
  await page.setViewportSize({ width: 1280, height: 900 })
  const { code } = await open(null)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  const setting = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await expect(setting.getByRole('button', { name: 'Chép' })).toBeVisible()
  await shot(page, '19-1-trang-dat-hang', [
    setting.getByLabel('Từ', { exact: true }),
    setting.getByRole('switch', { name: /^Giao tận nơi/ }),
    setting.getByRole('switch', { name: /^Chặn đặt quá tồn/ }),
    setting.getByRole('button', { name: 'Chép' }),
  ])
  await setting.getByRole('button', { name: 'Bỏ qua' }).click()

  const guest = await phonePage(browser)
  await guest.goto(`${ORDERING}/#shop=${code}`)
  await guest.getByRole('button', { name: 'Thêm Bún chả' }).click()
  await guest.getByRole('button', { name: 'Thêm Bia Hà Nội' }).click()
  await shot(guest, '19-2-khach-chon', [
    guest.getByLabel('Số lượng Bún chả'),
    guest.getByRole('button', { name: /^Xem 2 món đã chọn/ }),
  ])
  await guest.getByRole('button', { name: /^Xem 2 món đã chọn/ }).click()
  await guest.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  const form = guest.getByRole('dialog', { name: 'Đặt hàng' })
  await form.getByText('Dưới 3 km').click()
  await form.getByLabel('Địa chỉ').fill('12 Nguyễn Trãi, Quận 1')
  await form.getByLabel('Tên của bạn').fill('Chị Hoa')
  await form.getByLabel('Số điện thoại').fill('0912345678')
  await form.getByText('Cách nhận').scrollIntoViewIfNeeded()
  const send = form.getByRole('button', { name: /^Gửi đơn/ })
  await shot(guest, '19-3-khach-dat', [
    form.getByText('Giao tận nơi'),
    form.getByText('Dưới 3 km'),
    form.getByText('Hẹn giờ'),
    send,
  ])
  await send.click()
  await expect(guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' })).toBeVisible()
  await shot(guest, '19-4-khach-theo-doi', [
    guest.getByRole('heading', { name: 'Chờ cửa hàng nhận' }),
    guest.getByRole('button', { name: 'Hủy đơn' }),
  ])

  await page.reload()
  const order = rowOf(page, 'Chị Hoa')
  await order.getByRole('button', { name: /^Xem, nhận/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Chị Hoa' })
  await shot(page, '19-5-nhan-don', [
    sheet.getByRole('link', { name: '0912345678' }),
    sheet.getByRole('button', { name: 'Từ chối' }),
    sheet.getByRole('button', { name: 'Nhận đơn' }),
  ])
  await sheet.getByRole('button', { name: 'Nhận đơn' }).click()
  await expect(sheet).toHaveCount(0)
  const [cooking] = await shop.api<{ id: string }[]>('GET', `${shop.at}/web-orders`)
  const sale = await shop.api<{ lines: { id: string }[] }>(
    'GET',
    `${shop.at}/orders/${cooking?.id}`,
  )
  for (const line of sale.lines) {
    for (const status of ['PREPARING', 'READY']) {
      await shop.api('PUT', `${shop.at}/order-lines/${line.id}/status`, { status })
    }
  }
  await order.getByRole('button', { name: /^Giao đi/ }).click({ timeout: 15_000 })
  const dispatch = page.getByRole('dialog')
  await dispatch.getByRole('radio', { name: 'thu.ngan' }).check()
  await shot(page, '19-6-chon-nguoi-giao', [
    dispatch.locator('label').filter({ hasText: 'thu.ngan' }),
    dispatch.getByRole('button', { name: 'Giao đi' }),
  ])
  await dispatch.getByRole('button', { name: 'Giao đi' }).click()
  await expect(dispatch).toHaveCount(0)

  const rider = await phonePage(browser)
  await signIn(rider, 'thu.ngan', `/shops/${shop.id}/web-orders`)
  const done = rider.getByRole('button', { name: /^Đã giao, thu/ })
  await shot(rider, '19-7-tai-xe', [
    rider.getByRole('link', { name: 'Gọi khách' }),
    rider.getByRole('button', { name: /^Không giao được/ }),
    done,
  ])
  await done.click()
  await expect(rider.getByRole('region', { name: /Phải nộp thu ngân/ })).toBeVisible()

  await order.getByRole('button', { name: /^Nhận tiền/ }).click({ timeout: 15_000 })
  const collect = page.getByRole('dialog')
  await shot(page, '19-8-tai-xe-nop-tien', [
    collect.locator('label').filter({ hasText: 'Chị Hoa' }),
    collect.getByRole('button', { name: /^Đã nhận/ }),
  ])
})

test('phí giao theo km', async ({ page, browser }) => {
  test.slow()
  const shop = await sampleShop()
  const { code } = await shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, {
    accepting: true,
    opensAt: 0,
    closesAt: 1440,
    pickup: true,
    delivery: true,
    leadMinutes: 30,
    minTotal: 0,
    freeShipFrom: 300_000,
    checkStock: false,
    booking: false,
    zones: [{ id: randomUUID(), name: 'Trong phường', fee: 15_000 }],
    feeBy: 'DISTANCE',
    place: {
      label: '12 Đường Lê Lợi, Phường Sài Gòn, Thành phố Hồ Chí Minh',
      region: 'Thành phố Hồ Chí Minh',
      latitude: 10_776_900,
      longitude: 106_700_000,
    },
    distanceFees: [
      { km: 3, fee: 15_000 },
      { km: 5, fee: 25_000 },
    ],
    freeShipWithinKm: 3,
    version: null,
  })
  await page.setViewportSize({ width: 1280, height: 1000 })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  const setting = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await setting.getByLabel('Thử một địa chỉ').fill('227 Nguyễn Văn Cừ')
  await page.getByRole('option', { name: /^227 Đường/ }).click()
  await expect(setting.getByText(/^2,4 km, phí/)).toBeVisible()
  await setting.getByRole('heading', { name: 'Phí giao' }).scrollIntoViewIfNeeded()
  await shot(page, '19-9-phi-theo-km', [
    setting.getByText('Theo km', { exact: true }),
    setting.getByRole('button', { name: 'Đổi vị trí' }),
    setting.getByLabel('Bậc 1, tới bao nhiêu km'),
    setting.getByLabel('Thử một địa chỉ'),
  ])

  const guest = await phonePage(browser)
  await guest.goto(`${ORDERING}/#shop=${code}`)
  await guest.getByRole('button', { name: 'Thêm Bún chả' }).click()
  await guest.getByRole('button', { name: /^Xem 1 món đã chọn/ }).click()
  await guest.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  const form = guest.getByRole('dialog', { name: 'Đặt hàng' })
  await form.getByLabel('Địa chỉ giao').fill('227 Nguyễn Văn Cừ')
  const first = form.getByRole('button', { name: /^227 Đường/ })
  await expect(first).toBeVisible()
  await shot(guest, '19-10-khach-tim-dia-chi', [form.getByLabel('Địa chỉ giao'), first])
  await first.click()
  await expect(form.getByText(/^2,4 km/)).toBeVisible()
  await shot(guest, '19-11-khach-thay-phi', [
    form.getByText(/^2,4 km/),
    form.getByLabel('Số nhà, hẻm, tầng'),
    form.getByRole('button', { name: /^Gửi đơn/ }),
  ])
})
