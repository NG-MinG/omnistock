import { randomUUID } from 'node:crypto'
import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openShop,
  signIn,
  test,
} from './support'

type Level = { id: string; name: string; unit: string; onHand: number }
const levels = (shop: Awaited<ReturnType<typeof openShop>>) =>
  shop.api<Level[]>('GET', `/stores/${shop.store}/stock`)
const seen = (list: Level[]) => list.map((l) => [l.name, l.unit, l.onHand]).sort()

test('nhập tồn đầu kỳ: xem trước, đứt mạng ở phiếu, bấm lại không cộng hai lần', async ({
  page,
}) => {
  const shop = await openShop('Quán Tồn Đầu')
  const beef = randomUUID()
  await shop.api('PUT', `/stock-items/${beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 0,
    active: true,
  })
  await shop.api('PUT', `/stores/${shop.store}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: beef, quantity: 5_000 }],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  const table = [
    'Tên\tĐơn vị\tTồn\tNhắc khi còn dưới',
    'thịt bò\tkg\t99\t',
    'Bia lon\tlon\t240\t48',
    'Sữa tươi\tlít\t12,5\t',
    'Đường\tkg\t1.250\t',
  ].join('\n')

  await act(page, 'Nhập tồn từ Excel')
  await page.getByLabel('Dán bảng').fill(table)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('region', { name: 'Dòng lỗi, chưa thêm' })).toContainText('Dòng 5')
  await expect(sheet.getByRole('region', { name: /Bỏ qua/ })).toContainText('Đang có 5 kg')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Phiếu đã tới máy chủ nhưng câu trả lời không về.
  let sent = 0
  await page.route('**/stock-documents/*', async (route) => {
    if (route.request().method() !== 'PUT' || ++sent > 1) return route.continue()
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'Ghi 2 nguyên liệu' }).click()
  await expect(page.getByText(/Bấm lại, không bị trùng/)).toBeVisible()
  await page.getByRole('button', { name: 'Ghi tiếp 2 nguyên liệu' }).click()
  await expect(sheet).toHaveCount(0)
  const expected = [
    ['Bia lon', 'lon', 240],
    ['Sữa tươi', 'ml', 12_500],
    ['Thịt bò', 'g', 5_000],
  ]
  expect(seen(await levels(shop))).toEqual(expected)
  const documents = await shop.api<{ note: string | null }[]>(
    'GET',
    `/stores/${shop.store}/stock-documents`,
  )
  expect(documents.filter((d) => d.note === 'Tồn đầu kỳ')).toHaveLength(1)

  await page.reload()
  await act(page, 'Nhập tồn từ Excel')
  await page.getByLabel('Dán bảng').fill(table)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(sheet.getByRole('region', { name: /Bỏ qua/ })).toContainText('Đang có 240 lon')
  await expect(sheet.getByRole('button', { name: 'Đóng', exact: true }).last()).toBeVisible()
  expect(seen(await levels(shop))).toEqual(expected)
})

test('người khác vừa ghi tồn thì không cộng chồng; thủ kho không có nút', async ({
  page,
  browser,
}) => {
  const shop = await openShop('Quán Hai Người Nhập')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  await page.getByRole('button', { name: 'Nhập tồn từ Excel' }).click()
  await page.getByLabel('Dán bảng').fill('Bia lon\tlon\t240\nTrà\thộp\t5')
  await page.getByRole('button', { name: 'Xem trước' }).click()
  const beer = randomUUID()
  await shop.api('PUT', `/stock-items/${beer}`, {
    name: 'Bia lon',
    unit: 'lon',
    lowAt: 0,
    active: true,
  })
  await shop.api('PUT', `/stores/${shop.store}/stock-documents/${randomUUID()}`, {
    kind: 'RECEIPT',
    lines: [{ stockItemId: beer, quantity: 100 }],
  })
  await page.getByRole('button', { name: 'Ghi 2 nguyên liệu' }).click()
  await expect(page.getByText(/Kho vừa có thay đổi/)).toBeVisible()
  await page.getByRole('button', { name: 'Ghi 1 nguyên liệu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(seen(await levels(shop))).toEqual([
    ['Bia lon', 'lon', 100],
    ['Trà', 'hộp', 5],
  ])

  await hire(shop, 'WAREHOUSE')
  const keeper = await (await browser.newContext()).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}/stock`)
  await keeper.getByRole('button', { name: 'Việc khác' }).click()
  await expect(keeper.getByRole('menuitem', { name: 'Kiểm kê' })).toBeVisible()
  await expect(keeper.getByRole('menuitem', { name: /Excel/ })).toHaveCount(0)
})

test('giá vốn đầu kỳ: phiếu đã ghi mà đứt mạng lúc ghi giá, bấm lại không trùng, không sinh nợ', async ({
  page,
}) => {
  const shop = await openShop('Quán Giá Vốn Đầu')
  await shop.api('PUT', `/suppliers/${randomUUID()}`, { name: 'Lò bò', phone: null, active: true })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  await page.getByRole('button', { name: 'Nhập tồn từ Excel' }).click()
  await page
    .getByLabel('Dán bảng')
    .fill(
      'Tên\tĐơn vị\tTồn\tGiá vốn\tHạn dùng\nThịt bò\tkg\t12,5\t250.000\t31/12/2030\nBia lon\tlon\t240\t',
    )
  await page.getByRole('button', { name: 'Xem trước' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('region', { name: 'Tồn đầu kỳ' })).toContainText('3.125.000')

  const sent: string[] = []
  await page.route('**/bills/*', async (route) => {
    sent.push(route.request().url())
    if (sent.length > 1) return route.continue()
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'Ghi 2 nguyên liệu' }).click()
  await expect(page.getByText(/Bấm lại, không bị trùng/)).toBeVisible()
  await page.getByRole('button', { name: 'Ghi tiếp 2 nguyên liệu' }).click()
  await expect(sheet).toHaveCount(0)

  type Slip = { needsBill: boolean; total: number | null; lines: { name: string }[] }
  const slips = await shop.api<Slip[]>('GET', `/stores/${shop.store}/stock-documents`)
  expect(slips.map((d) => [d.lines[0]?.name, d.needsBill, d.total]).sort()).toEqual([
    ['Bia lon', true, null],
    ['Thịt bò', false, 3_125_000],
  ])
  // Hai lần gửi cùng một mã nên máy chủ chỉ giữ một bản giá.
  expect(sent.length).toBe(2)
  expect(new Set(sent).size).toBe(1)
  const batches = await shop.api<{ name: string; expiresOn: string; left: number }[]>(
    'GET',
    `/stores/${shop.store}/stock-batches`,
  )
  expect(batches.map((b) => [b.name, b.expiresOn, b.left])).toEqual([
    ['Thịt bò', '2030-12-31', 12_500],
  ])
  const suppliers = await shop.api<{ debt: number }[]>('GET', `/stores/${shop.store}/suppliers`)
  expect(suppliers.map((s) => s.debt)).toEqual([0])
  expect(seen(await levels(shop))).toEqual([
    ['Bia lon', 'lon', 240],
    ['Thịt bò', 'g', 12_500],
  ])
})
