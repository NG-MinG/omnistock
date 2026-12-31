import { act, expect, signIn, test } from '../e2e/support'
import { phonePage, sampleShop, shot } from './shots'

test('thực đơn', async ({ page }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  const add = page.getByRole('button', { name: 'Thêm món', exact: true })
  await expect(page.getByText('Trà sữa')).toBeVisible()
  await shot(page, '2-1-thuc-don', [
    page.getByLabel('Áp dụng cho'),
    page.getByRole('button', { name: 'Tùy chọn', exact: true }),
    add,
    page.getByRole('button', { name: /Bún chả/ }),
  ])
  await add.click()
  await page.getByLabel('Thêm ảnh').setInputFiles('preview/anh-mon.jpg')
  await page.getByLabel('Tên món').fill('Bún bò Huế')
  await page.getByLabel('Giá bán').fill('55000')
  await page.setViewportSize({ width: 1180, height: 960 })
  await shot(page, '2-2-them-mon', [
    page.getByText('Đổi ảnh'),
    page.getByLabel('Tên món'),
    page.getByLabel('Giá bán'),
    page.getByText('Cỡ ly', { exact: true }),
    page.getByRole('button', { name: 'Lưu món' }),
  ])
  await page.setViewportSize({ width: 1180, height: 760 })

  await page.goto(`/shops/${shop.id}/menu?view=options`)
  await page.getByRole('button', { name: 'Thêm nhóm tùy chọn' }).click()
  await page.getByLabel('Tên nhóm').fill('Topping')
  await page.getByLabel('Tên tùy chọn 1').fill('Trân châu')
  await page.getByLabel('Giá cộng thêm của tùy chọn 1').fill('7000')
  await shot(page, '2-3-nhom-tuy-chon', [
    page.getByLabel('Tên nhóm'),
    page.getByLabel('Khách chọn ít nhất'),
    page.getByLabel('Tên tùy chọn 1'),
    page.getByLabel('Giá cộng thêm của tùy chọn 1'),
    page.getByRole('button', { name: 'Lưu nhóm tùy chọn' }),
  ])
  const more = page.getByRole('button', { name: 'Kênh bán, bỏ tùy chọn 1' })
  await more.click()
  const guests = page.getByRole('menuitemcheckbox', { name: 'Khách quét QR' })
  await guests.click()
  await shot(page, '2-10-tuy-chon-theo-kenh', [more, guests, page.getByText(/^Không bán:/)])

  await page.goto(`/shops/${shop.id}/menu?store=${shop.store}`)
  const soldOut = page.getByRole('switch', { name: 'Còn Bún chả' })
  await soldOut.click()
  await expect(soldOut).not.toBeChecked()
  await shot(page, '2-4-gia-rieng-bao-het', [
    page.getByLabel('Áp dụng cho'),
    page.getByRole('button', { name: /Đổi giá Bún chả/ }),
    soldOut,
  ])
})

test('nhập thực đơn từ Excel', async ({ page }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await act(page, 'Nhập từ Excel')
  const table = page.getByLabel('Dán bảng')
  await table.fill(
    [
      'Nhóm\tTên\tGiá\tMô tả',
      'Món chính\tBún chả\t45.000\t',
      'Món chính\tCơm gà\t50.000\tGà ta, nước mắm gừng',
      'Tráng miệng\tChè bưởi\t25.000\t',
      '\tBánh flan\t15.000\t',
      '\tTrái cây\t\t',
    ].join('\n'),
  )
  const next = page.getByRole('button', { name: 'Xem trước' })
  await shot(page, '2-8-dan-bang', [table, page.getByText('Chọn tệp CSV'), next])
  await next.click()
  await shot(page, '2-9-xem-truoc', [
    page.getByRole('dialog').locator('dl'),
    page.getByRole('region', { name: 'Dòng lỗi, chưa thêm' }),
    page.getByRole('button', { name: /^Thêm \d+ món$/ }),
  ])
})

test('combo và giờ bán', async ({ page, browser }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await act(page, 'Thêm combo')
  await page.getByLabel('Tên combo').fill('Combo gia đình')
  await page.getByLabel('Giá bán').fill('115000')
  const add = page.getByLabel('Thêm món vào combo')
  for (const dish of ['Bún chả', 'Bia Hà Nội']) {
    await add.click()
    await page.getByRole('option', { name: new RegExp(dish) }).click()
    await page.getByRole('button', { name: `Thêm ${dish}` }).click()
  }
  const save = page.getByRole('button', { name: 'Lưu combo' })
  await page.setViewportSize({ width: 1180, height: 960 })
  await shot(page, '2-5-combo', [
    page.getByLabel('Tên combo'),
    page.getByLabel('Giá bán'),
    add,
    page.getByRole('button', { name: 'Thêm Bia Hà Nội' }),
    save,
  ])
  await save.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Chọn khung giờ chắc chắn không trùng lúc chụp, để ảnh của khách luôn là "chưa tới giờ".
  const hour = Number(
    new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit' }),
  )
  const [from, to] = hour < 16 ? ['17:00', '22:00'] : ['06:00', '10:00']
  await page.getByRole('button', { name: 'Sửa nhóm Món chính' }).filter({ visible: true }).click()
  const only = page.getByRole('switch', { name: 'Chỉ bán theo giờ' })
  await only.click()
  await page.getByLabel('Từ', { exact: true }).fill(from)
  await page.getByLabel('Đến', { exact: true }).fill(to)
  const keep = page.getByRole('button', { name: 'Lưu nhóm' })
  await shot(page, '2-6-gio-ban', [
    only,
    page.getByLabel('Từ', { exact: true }),
    page.getByRole('button', { name: 'T2', exact: true }),
    keep,
  ])
  await keep.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await phonePage(browser, 'http://localhost:5174')
  await guest.goto(`/#${code}`)
  const closed = guest.getByText(`Chưa tới giờ, bán ${from}–${to}`)
  await expect(closed).toBeVisible()
  await shot(guest, '2-7-khach-ngoai-gio', [closed])
})
