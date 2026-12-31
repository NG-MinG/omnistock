import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openShop,
  signIn,
  test,
} from './support'

type Menu = { items: { name: string; price: number; goods?: { unit: string } }[] }

test('nhập thực đơn từ bảng Excel: xem trước, bỏ qua món đã có, nhập lại không trùng', async ({
  page,
}) => {
  const shop = await openShop('Quán Nhập Bảng')
  await shop.addItem('Nước rửa chén', 50_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  const odd = '<img src=x onerror=alert(1)>'
  const table = [
    'Tên hàng\tNhóm\tGiá bán\tĐơn vị',
    'NƯỚC RỬA CHÉN\tGia dụng\t99.000\t',
    'Khăn giấy hộp\tGia dụng\t45.000đ\t',
    `${odd}\t\t30k\t`,
    'Nước suối\tĐồ uống\t10000\tchai',
    'Túi vải\t\tmiễn phí\t',
  ].join('\n')

  await act(page, 'Nhập từ Excel')
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(page.getByText(/Chưa có dòng nào/)).toBeVisible()
  await page.getByLabel('Dán bảng').fill(table)
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('region', { name: 'Dòng lỗi, chưa thêm' })).toContainText('Dòng 6')
  await expect(sheet.getByRole('region', { name: 'Trùng, không thêm' })).toContainText(
    /giữ giá 50\.000/,
  )
  await expect(sheet.getByText(odd)).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)

  // Món thứ hai tới máy chủ nhưng câu trả lời không về; bấm lại thì làm tiếp.
  let sent = 0
  await page.route('**/menu/items/*', async (route) => {
    sent++
    if (sent !== 2) return route.continue()
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'Thêm 3 mặt hàng' }).click()
  await expect(page.getByText(/Bấm lại để thêm tiếp/)).toBeVisible()
  await page.getByRole('button', { name: 'Thêm tiếp 2 mặt hàng' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Khăn giấy hộp')).toBeVisible()

  const { items } = await shop.api<Menu>('GET', '/menu')
  expect(items.map((i) => [i.name, i.price, i.goods?.unit ?? null]).sort()).toEqual(
    [
      ['Nước rửa chén', 50_000, 'cái'],
      ['Khăn giấy hộp', 45_000, 'cái'],
      [odd, 30_000, 'cái'],
      ['Nước suối', 10_000, 'chai'],
    ].sort(),
  )

  await page.reload()
  await act(page, 'Nhập từ Excel')
  await page.getByLabel('Dán bảng').fill(table)
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(
    page.getByRole('dialog').getByRole('region', { name: 'Trùng, không thêm' }),
  ).toContainText('Nước suối')
  await expect(page.getByRole('button', { name: 'Đóng', exact: true }).last()).toBeVisible()
})

test('quán mới tinh nhập bằng tệp mẫu; tệp Excel thì được chỉ cách làm', async ({ page }) => {
  const shop = await openShop('Quán Tệp Mẫu', true)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  await page.getByLabel('Chọn tệp CSV').setInputFiles({
    name: 'menu.xlsx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([0x50, 0x4b, 3, 4]),
  })
  await expect(page.getByText(/Đây là tệp Excel/)).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải tệp mẫu' }).click()
  await page.getByLabel('Chọn tệp CSV').setInputFiles(await (await download).path())
  await page.getByRole('button', { name: /^Thêm \d+ mặt hàng/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Áo thun trắng cỡ M')).toBeVisible()
  const { items } = await shop.api<Menu>('GET', '/menu')
  expect(items).toHaveLength(5)
})

test('cửa hàng bán lẻ nhập tệp mẫu: giá sỉ, bảo hành, bán cân, dịch vụ lưu đúng loại', async ({
  page,
}) => {
  const shop = await openShop('Tạp Hóa Tệp Mẫu', true)
  await shop.api('PUT', '/trade', { line: 'GROCERY' })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Nhập từ Excel' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải tệp mẫu' }).click()
  await page.getByLabel('Chọn tệp CSV').setInputFiles(await (await download).path())
  await expect(page.getByText('cân theo kg')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: /^Thêm 5 / }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const { items } = await shop.api<Menu>('GET', '/menu')
  const of = (name: string) => items.find((i) => i.name === name)
  expect(of('Cam sành')).toMatchObject({ measure: 'KILOGRAM', goods: { unit: 'kg' } })
  expect(of('Giao tận nhà')).toMatchObject({ goods: { service: true } })
  expect(of('Quạt bàn')).toMatchObject({ goods: { warrantyMonths: 12 } })
  expect(of('Tất cổ ngắn')).toMatchObject({
    goods: {
      tiers: [
        { from: 10, price: 22_000 },
        { from: 50, price: 20_000 },
      ],
    },
  })
})
