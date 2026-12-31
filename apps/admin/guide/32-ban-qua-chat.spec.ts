import { randomUUID } from 'node:crypto'
import { choose, expect, signIn, test } from '../e2e/support'
import { phonePage, sampleShop, shot } from './shots'

const ORDERING = 'http://localhost:5174'
const settings = {
  accepting: true,
  opensAt: 0,
  closesAt: 1440,
  pickup: true,
  delivery: true,
  leadMinutes: 30,
  minTotal: 0,
  freeShipFrom: 300_000,
  checkStock: false,
  zones: [{ id: randomUUID(), name: 'Dưới 3 km', fee: 15_000 }],
  feeBy: 'ZONE',
  distanceFees: [],
  version: null,
}

test('đăng đường dẫn, nhập đơn khách chốt trong tin nhắn', async ({ page, browser }) => {
  test.slow()
  const shop = await sampleShop()
  const { code } = await shop.api<{ code: string }>('PUT', `${shop.at}/web-shop`, settings)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 1280, height: 900 })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/web-orders`)
  await page.getByRole('button', { name: 'Trang đặt hàng' }).click()
  const setup = page.getByRole('dialog', { name: 'Trang đặt hàng' })
  await setup.getByRole('radio', { name: 'Facebook' }).check()
  await choose(setup.getByLabel('Mở sẵn'), 'Khăn giấy hộp')
  const copy = setup.getByRole('button', { name: 'Chép' })
  await shot(page, '32-1-duong-dan', [
    setup.locator('label').filter({ hasText: 'Facebook' }),
    setup.getByLabel('Mở sẵn'),
    copy,
  ])
  await copy.click()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  await setup.getByRole('button', { name: 'Bỏ qua' }).click()

  const guest = await phonePage(browser)
  expect(link).toContain(`${ORDERING}/s/${code}?from=facebook`)
  await guest.goto(link)
  const dish = guest.getByRole('dialog', { name: 'Khăn giấy hộp' })
  await shot(guest, '32-2-khach-mo-duong-dan', [dish.getByRole('button', { name: /^Thêm/ }).last()])

  await page.getByRole('button', { name: 'Nhập đơn', exact: true }).click()
  await page.getByRole('button', { name: /^Khăn giấy hộp/ }).click()
  await page.getByRole('button', { name: /^Khăn giấy hộp/ }).click()
  await page.getByRole('button', { name: /^Bia Hà Nội/ }).click()
  await page.getByRole('radio', { name: 'Zalo' }).check()
  const save = page.getByRole('button', { name: /^Lưu đơn/ })
  const who = page.getByRole('button', { name: 'Nhập người nhận' })
  await shot(page, '32-3-nhap-don', [
    page.getByRole('button', { name: /^Khăn giấy hộp/ }).first(),
    page.locator('label').filter({ hasText: 'Zalo' }),
    who,
    save,
  ])
  await who.click()
  const box = page.getByRole('dialog', { name: 'Người nhận' })
  await box.getByLabel('Tên khách').fill('Cô Sáu')
  await box.getByLabel('Số điện thoại').fill('0912345678')
  await box.getByLabel('Địa chỉ').fill('12 Nguyễn Trãi, Quận 1')
  await box.getByLabel('Phí giao').fill('15000')
  await shot(page, '32-4-nguoi-nhan', [
    box.getByLabel('Số điện thoại'),
    box.getByLabel('Phí giao'),
    box.locator('label').filter({ hasText: 'Hẹn giờ' }),
    box.getByRole('button', { name: 'Xong' }),
  ])
  await box.getByRole('button', { name: 'Xong' }).click()
  await save.click()
  const sheet = page.getByRole('dialog', { name: 'Cô Sáu' })
  await shot(page, '32-5-chep-tin-nhan', [
    sheet.getByText('Zalo, nhân viên nhập'),
    sheet.getByRole('button', { name: 'Chép tin nhắn' }),
  ])
})
