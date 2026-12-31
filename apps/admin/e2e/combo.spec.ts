import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  openForSale,
  signIn,
  test,
} from './support'

const clock = (plusHours: number) =>
  new Date(Date.now() + plusHours * 3_600_000).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
  })

test('combo: tạo, bán, bếp thấy món bên trong, hết một món thì hết cả combo', async ({ page }) => {
  const shop = await openForSale('Quán Combo')
  await shop.addItem('Trà đá', 5_000)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await act(page, 'Thêm combo')
  await page.getByLabel('Tên combo').fill('Combo trưa')
  await page.getByLabel('Giá bán').fill('55000')
  const add = page.getByLabel('Thêm món vào combo')
  await add.click()
  await page.getByRole('option', { name: /Phở bò/ }).click()
  await page.getByRole('button', { name: 'Lưu combo' }).click()
  await expect(page.getByText('Cần ít nhất 2 phần')).toBeVisible()
  await add.click()
  await expect(page.getByRole('option', { name: /Phở bò/ })).toHaveCount(0)
  await page.getByRole('option', { name: /Trà đá/ }).click()
  await page.getByRole('button', { name: 'Thêm Trà đá' }).click()
  await expect(page.getByText('Mua lẻ 60.000')).toContainText('combo rẻ hơn 5.000')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu combo' }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Phở bò, 2 × Trà đá').filter({ visible: true })).toHaveCount(1)

  // Mở lại phải thấy đúng thứ vừa lưu, và không cho chọn combo vào combo khác.
  await page.getByRole('button', { name: 'Combo trưa', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Bỏ Trà đá' })).toBeVisible()
  await page.getByRole('button', { name: 'Đóng' }).click()
  await act(page, 'Thêm combo')
  await add.click()
  await expect(page.getByRole('option', { name: /Combo trưa/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  const { session } = await shop.seat(1)
  await page.goto(`/shops/${shop.id}/tables/${session}?store=${shop.store}&view=add-items`)
  await page.getByRole('button', { name: /^Combo trưa/ }).click()
  await page.getByRole('button', { name: /Gửi bếp/ }).click()
  await expect(page.getByText(/Phở bò, 2 × Trà đá/).first()).toBeVisible()
  await page.goto(`/shops/${shop.id}/kitchen?store=${shop.store}`)
  await expect(page.getByText(/2 × Trà đá/)).toBeVisible()

  await page.goto(`/shops/${shop.id}/menu?store=${shop.store}`)
  await page.getByRole('switch', { name: 'Còn Trà đá' }).click()
  await expect(page.getByText('Hết vì Trà đá không còn')).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Còn Combo trưa' })).toHaveCount(0)
  await expectAccessible(page)
})

test('giờ bán: khách ngoài giờ thấy món mà không gọi được, nhân viên vẫn bán', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Bán Sáng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/menu`)
  await page.getByRole('button', { name: 'Sửa nhóm Trà' }).filter({ visible: true }).click()
  await page.getByRole('switch', { name: 'Chỉ bán theo giờ' }).click()
  // Lấy giờ một lần: gọi lại sau khi lưu thì phút có thể đã nhảy.
  const [from, to] = [clock(2), clock(3)]
  await page.getByLabel('Từ', { exact: true }).fill(from)
  await page.getByLabel('Đến', { exact: true }).fill(from)
  await page.getByRole('button', { name: 'Lưu nhóm' }).click()
  await expect(page.getByText('Phải khác giờ bắt đầu')).toBeVisible()
  await page.getByLabel('Đến', { exact: true }).fill(to)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: 'Lưu nhóm' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const hours = `${from}–${to}`
  await expect(page.getByText(hours).filter({ visible: true })).toHaveCount(1)

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } })
  const guest = await context.newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByText(`Chưa tới giờ, bán ${hours}`)).toBeVisible()
  await expect(guest.getByRole('button', { name: /Phở bò/ })).toBeDisabled()
  await expectAccessible(guest)
  await context.close()

  const { session } = await shop.seat(1)
  await page.goto(`/shops/${shop.id}/tables/${session}?store=${shop.store}&view=add-items`)
  await expect(page.getByText('Ngoài giờ bán')).toBeVisible()
  await page.getByRole('button', { name: /^Phở bò/ }).click()
  await page.getByRole('button', { name: /Gửi bếp/ }).click()
  await expect(page.getByRole('button', { name: /Gửi bếp/ })).toHaveCount(0)
  await page.goto(`/shops/${shop.id}/kitchen?store=${shop.store}`)
  // Một phần gọi sẵn lúc mở bàn, một phần vừa gọi ngoài giờ.
  await expect(page.getByText('1× Phở bò')).toHaveCount(2)
})
