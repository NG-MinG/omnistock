import { randomUUID } from 'node:crypto'
import {
  checkout,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  printSlip,
  rowOf,
  scan,
  signIn,
  test,
} from './support'

test('bán máy có bảo hành: ghi serial bằng máy quét, trùng thì bị chặn, tra lại ra đơn', async ({
  page,
}) => {
  const shop = await openForSale('Điện Máy Bà Tư')
  const seed = await shop.addItem('Hàng mồi', 1000)
  // Màn sửa hàng của quán ăn không hiện ô bảo hành khi chưa bật.
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    ...seed.body,
    name: 'Máy khoan',
    price: 900_000,
    goods: { unit: 'cái', barcodes: ['8930000000918'], warrantyMonths: 6 },
  })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })

  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await rowOf(page, 'Máy khoan').getByRole('button', { name: 'Máy khoan' }).click()
  const form = page.getByRole('dialog')
  const months = form.getByLabel('Thời hạn bảo hành')
  await expect(months).toHaveValue('6')
  await months.fill('12')
  await expectAccessible(page)
  await form.getByRole('button', { name: 'Lưu hàng' }).click()
  await expect(form).toHaveCount(0)

  async function sellOne() {
    await page.goto(`/shops/${shop.id}/counter`)
    await page
      .getByRole('button', { name: /^Máy khoan/ })
      .first()
      .click()
    await checkout(page)
    await page.getByRole('button', { name: /^Thu 900\.000/ }).click()
    await page.getByRole('link', { name: 'Ghi số serial' }).click()
    await expect(page.getByRole('heading', { name: 'Serial và bảo hành' })).toBeVisible()
  }
  const box = page.getByLabel('Serial của Máy khoan')

  await sellOne()
  await expect(page.getByText('0/1 máy')).toBeVisible()
  await expect(box).toBeVisible()
  await scan(page, 'sn77001')
  await expect(page.getByText('SN77001', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(page.getByText(/^Bảo hành tới /)).toBeVisible()
  await expect(box).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  await sellOne()
  await box.fill('SN 77001')
  await page.getByRole('button', { name: 'Ghi', exact: true }).click()
  await expect(page.getByText(/Serial này đã ghi ở .*số 1 ngày/)).toBeVisible()
  await expect(box).toHaveValue('SN 77001')
  await box.fill('SN77002')
  await page.getByRole('button', { name: 'Ghi', exact: true }).click()
  await page.getByRole('button', { name: 'Bỏ serial SN77002' }).click()
  await expect(page.getByText('0/1 máy')).toBeVisible()

  await page.goto(`/shops/${shop.id}/orders?q=sn77001`)
  await expect(page.getByText('Serial SN77001').filter({ visible: true })).toHaveCount(1)
})

test('trả một trong hai máy: chọn đúng serial, duyệt xong thì số đó bán lại được', async ({
  page,
}) => {
  const shop = await openForSale('Điện Máy Trả Hàng')
  const seed = await shop.addItem('Hàng mồi', 1000)
  const drill = randomUUID()
  await shop.api('PUT', `/menu/items/${drill}`, {
    ...seed.body,
    name: 'Máy khoan',
    price: 900_000,
    goods: { unit: 'cái', barcodes: [], warrantyMonths: 6 },
  })
  await shop.api('PUT', `${shop.at}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  const order = randomUUID()
  await shop.api('PUT', `${shop.at}/counter-sales/${order}`, {
    lines: [{ itemId: drill, optionIds: [], quantity: 2 }],
  })
  await shop.api('PUT', `${shop.at}/orders/${order}/payments/${randomUUID()}`, {
    amount: 1_800_000,
    tendered: 1_800_000,
  })
  await shop.api('PUT', `${shop.at}/counter-sales/${order}/handed-over`)
  for (const serial of ['SN-A1', 'SN-B2']) {
    await shop.api('PUT', `${shop.at}/orders/${order}/warranties/${randomUUID()}`, {
      itemId: drill,
      serial,
    })
  }
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${order}?view=return`)
  await page.getByRole('button', { name: 'Thêm Máy khoan', exact: true }).click()
  await choose(page.getByLabel('Lý do'), 'Hàng lỗi')
  const send = page.getByRole('button', { name: 'Gửi duyệt' })
  await send.click()
  await expect(page.getByRole('alert')).toContainText('Chọn serial của Máy khoan')
  await page.getByRole('button', { name: 'SN-B2' }).click()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await send.click()
  await expect(page.getByText(/đang chờ duyệt trả/)).toBeVisible()
  const { returns } = (await shop.api('GET', `${shop.at}/orders/${order}/returns`)) as {
    returns: { id: string }[]
  }
  await shop.api('PUT', `${shop.at}/returns/${returns[0]?.id}/decision`, { approve: true })
  await page.reload()
  await expect(page.getByText('1/1 máy')).toBeVisible()
  await expect(page.getByText('SN-A1', { exact: true }).filter({ visible: true })).toHaveCount(1)
  await expect(page.getByText('SN-B2')).toHaveCount(0)

  await printSlip(page, 'In phiếu thanh toán')
  await expect(page.getByText(/^tới hết /)).toBeVisible()
  await expect(page.getByText('SN-A1', { exact: true }).filter({ visible: true })).toHaveCount(1)
})
