import { randomUUID } from 'node:crypto'
import {
  act,
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  rowOf,
  signIn,
  test,
} from './support'

test('nhập có số lô, thủ kho tìm được, chủ tra lô khi thu hồi', async ({ page, browser }) => {
  const shop = await openForSale('Mỹ Phẩm Có Lô')
  const [cream, soap] = [randomUUID(), randomUUID()]
  for (const [id, name] of [
    [cream, 'Kem chống nắng'],
    [soap, 'Sữa rửa mặt'],
  ]) {
    await shop.api('PUT', `/stock-items/${id}`, {
      name,
      unit: 'tuýp',
      lowAt: 0,
      active: true,
      tracksExpiry: true,
    })
  }
  const slip = (body: object) => shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, body)
  await slip({
    kind: 'RECEIPT',
    lines: [{ stockItemId: soap, quantity: 5, expiresOn: '2029-01-31', lot: 'xab 99' }],
  })
  await slip({
    kind: 'ISSUE',
    reason: 'INTERNAL_USE',
    lines: [{ stockItemId: soap, quantity: 5 }],
  })

  const kho = `/shops/${shop.id}/stock?store=${shop.store}`
  await signIn(page, 'chu.quan', kho)
  await page.getByRole('button', { name: 'Nhập', exact: true }).click()
  await page.getByLabel('Số lượng Kem chống nắng').fill('30')
  const lot = page.getByLabel('Số lô Kem chống nắng')
  await expect(lot).toHaveCount(0)
  await page.getByLabel('Hạn dùng Kem chống nắng').pressSequentially('31032029')
  await lot.fill(' ab  12 ')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Thêm lô Kem chống nắng' }).click()
  await page.getByLabel('Số lượng lô 2 Kem chống nắng').fill('12')
  await page.getByLabel('Hạn dùng Kem chống nắng lô 2').pressSequentially('31032029')
  await page.getByLabel('Số lô Kem chống nắng lô 2').fill('AB 12')
  await expect(page.getByText('Tổng 42 tuýp')).toBeVisible()
  await page.getByRole('button', { name: 'Nhập kho', exact: true }).click()
  await expect(page.getByText('Hai lô trùng hạn và số lô: Kem chống nắng')).toBeVisible()
  await page.getByLabel('Số lô Kem chống nắng lô 2').fill('cd 7')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Nhập kho', exact: true }).dblclick()
  await expect(page.getByText('Nhập kho: đã ghi sổ')).toBeVisible()

  await page.goto(`${kho}&view=expiry`)
  await expect(page.getByText('AB 12').filter({ visible: true })).toBeVisible()
  await act(page, 'Tra số lô')
  expect(
    (await shop.api<{ lines: { quantity: number }[] }[]>('GET', `${shop.at}/stock-documents`))[0]
      ?.lines,
  ).toMatchObject([{ quantity: 42 }])
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Số lô in trên vỏ').fill('ab')
  await expect(sheet.getByRole('region', { name: 'Ước còn trong kho' })).toContainText('30 tuýp')
  await expect(sheet.getByRole('region', { name: 'Đã hết hoặc đã bỏ' })).toContainText('XAB 99')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await sheet.getByLabel('Số lô in trên vỏ').fill('zz9')
  await expect(sheet.getByText('Chưa ghi lô nào có “zz9”.')).toBeVisible()

  await hire(shop, 'WAREHOUSE')
  const keeper = await (await browser.newContext({ viewport: page.viewportSize() })).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}/stock?view=expiry`)
  await keeper.getByLabel('Tìm hàng, số lô').fill('ab 12')
  await expect(keeper.getByText('AB 12').filter({ visible: true })).toBeVisible()
  await expect(keeper.getByText(/30 tuýp/)).toHaveCount(0)
  await keeper.getByRole('button', { name: /^Việc khác/ }).click()
  await expect(keeper.getByRole('menuitem', { name: 'Ghi hạn dùng' })).toBeVisible()
  await expect(keeper.getByRole('menuitem', { name: 'Tra số lô' })).toHaveCount(0)
  await keeper.context().close()
})

test('hộp, vỉ, viên: nhập theo hộp, kho đọc theo hộp', async ({ page }) => {
  const shop = await openForSale('Hàng Hộp Vỉ')
  const sample = await shop.addItem('Hàng mồi', 1000)
  const pill = randomUUID()
  const goods = (id: string, name: string, unit: string, size?: number) =>
    shop.api('PUT', `/menu/items/${id}`, {
      ...sample.body,
      name,
      goods: { unit, barcodes: [], pack: size ? { itemId: pill, size } : null },
    })
  await goods(pill, 'Viên C', 'viên')
  await goods(randomUUID(), 'Vỉ C', 'vỉ', 10)
  await goods(randomUUID(), 'Hộp C', 'hộp', 100)

  const kho = `/shops/${shop.id}/stock?store=${shop.store}`
  await signIn(page, 'chu.quan', kho)
  await page.getByRole('button', { name: 'Nhập', exact: true }).click()
  const amount = page.getByLabel('Số lượng Viên C')
  await amount.fill('2')
  await choose(page.getByLabel('Đơn vị Viên C'), /^hộp/)
  await expect(page.getByText('= 200 viên')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Nhập kho', exact: true }).click()
  await expect(page.getByText('Nhập kho: đã ghi sổ')).toBeVisible()
  await shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: pill, quantity: 34 }],
  })
  await page.goto(kho)
  await expect(rowOf(page, 'Viên C')).toContainText('234 viên')
  await expect(rowOf(page, 'Viên C')).toContainText('2 hộp 3 vỉ 4 viên')
  await expectNoSidewaysScroll(page)

  await act(page, 'Kiểm kê')
  await amount.fill('1')
  await choose(page.getByLabel('Đơn vị Viên C'), /^hộp/)
  await page.getByLabel('Số lẻ Viên C').fill('27')
  await expect(page.getByText('= 127 viên')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Gửi số đếm' }).click()
  await expect(rowOf(page, 'Viên C')).toContainText('127 viên')
})
