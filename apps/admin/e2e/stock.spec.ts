import { randomUUID } from 'node:crypto'
import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  signIn,
  test,
} from './support'

/** Hàng hóa tự trừ kho một đổi một; định lượng riêng để khai thêm hộp, túi cho combo. */
async function addCombo(shop: Awaited<ReturnType<typeof openForSale>>) {
  const [cup, tea] = [await shop.addItem('Ly sứ', 20_000), await shop.addItem('Trà gói', 15_000)]
  const id = randomUUID()
  await shop.api('PUT', `/menu/items/${id}`, {
    categoryId: tea.body.categoryId,
    name: 'Hộp quà',
    price: 50_000,
    position: 0,
    active: true,
    optionGroupIds: [],
    parts: [
      { itemId: cup.id, quantity: 1 },
      { itemId: tea.id, quantity: 1 },
    ],
  })
  return id
}

test('định lượng, bán tự trừ kho, thủ kho xuất hàng hỏng, chủ quán duyệt', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Có Kho')
  await hire(shop, 'WAREHOUSE')
  const combo = await addCombo(shop)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  await act(page, 'Thêm vật tư')
  await page.getByLabel('Tên').fill('Giấy gói')
  await page.getByRole('button', { name: 'Lưu vật tư' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Định lượng' }).click()
  await page.getByRole('button', { name: /Hộp quà/ }).click()
  await page.getByLabel('Số lượng Giấy gói').fill('100')
  await page.getByRole('button', { name: 'Lưu định lượng' }).click()
  await expect(page.getByText('Giấy gói 100 g')).toBeVisible()

  const keeper = await (await browser.newContext()).newPage()
  await signIn(keeper, 'thu.ngan', `/shops/${shop.id}`)
  await expect(keeper.getByRole('heading', { name: 'Kho' })).toBeVisible()
  await keeper.getByRole('button', { name: 'Nhập', exact: true }).click()
  await keeper.getByLabel('Số lượng Giấy gói').fill('2,5')
  await keeper.getByRole('button', { name: 'Nhập kho' }).click()
  await expect(keeper.getByText('Nhập kho: đã ghi sổ')).toBeVisible()
  await shop.api('PUT', `${shop.at}/takeaways/${randomUUID()}`, {
    lines: [{ itemId: combo, optionIds: [], quantity: 3 }],
  })

  await keeper.getByRole('button', { name: 'Xuất', exact: true }).click()
  await keeper.getByLabel('Số lượng Giấy gói').fill('nửa cân')
  await keeper.getByRole('button', { name: 'Xuất kho' }).click()
  await expect(keeper.getByText('Xem lại số lượng: Giấy gói')).toBeVisible()
  await keeper.getByLabel('Số lượng Giấy gói').fill('0,5')
  await keeper.getByRole('button', { name: 'Xuất kho' }).click()
  await expect(keeper.getByText('Chọn lý do xuất')).toBeVisible()
  await keeper.getByRole('radio', { name: 'Hỏng' }).check()
  await keeper.getByLabel('Chụp ảnh hàng').setInputFiles('preview/anh-hang.jpg')
  await expect(keeper.getByText('Chụp lại')).toBeVisible()
  await expectAccessible(keeper)
  await keeper.getByRole('button', { name: 'Xuất kho' }).click()
  await expect(keeper.getByText('Đã gửi, chờ người khác duyệt')).toBeVisible()
  // Người giữ kho chỉ thấy còn hay hết.
  await expect(keeper.getByRole('main').getByText(/\d (kg|g)\b/)).toHaveCount(0)
  await expectNoSidewaysScroll(keeper)
  await keeper.context().close()

  await page.goto(`/shops/${shop.id}/approvals`)
  await page.getByRole('button', { name: 'Xem ảnh hàng' }).click()
  const picture = page.getByRole('img', { name: 'Hàng xuất bỏ' })
  await expect(picture).toBeVisible()
  expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Cho xuất' }).click()
  await expect(page.getByText('Không có việc nào đang chờ')).toBeVisible()
  await page.goto(`/shops/${shop.id}/stock`)
  await page.getByRole('button', { name: /^Giấy gói/ }).click()
  await expect(page.getByRole('dialog').getByText('1,7 kg').first()).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Ra vào' }).click()
  await expect(page.getByRole('main').getByText('300 g').locator('visible=true')).toBeVisible()
  await expect(page.getByRole('main').getByText('500 g').locator('visible=true')).toBeVisible()
  await expectNoSidewaysScroll(page)
  // Cùng số đó, xem theo người lập phiếu. Chưa ghi giá phiếu nhập nên không được hiện 0 đồng.
  await page.getByRole('button', { name: 'Theo người' }).click()
  await expect(page.getByText('Chưa có giá').locator('visible=true').first()).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await page.getByRole('button', { name: /^thu\.ngan/ }).click()
  const slips = page.getByRole('dialog').getByRole('list', { name: 'Phiếu' })
  await expect(slips.getByRole('listitem')).toHaveCount(1)
  await expect(slips.getByText('Hỏng Giấy gói 500 g')).toBeVisible()
  await expect(slips.getByRole('button', { name: 'Xem ảnh hàng' })).toBeVisible()
  await expectAccessible(page)
})

test('hai người sửa cùng một định lượng thì người sau không ghi đè', async ({ page }) => {
  const shop = await openForSale('Quán Sửa Định Lượng')
  const beef = randomUUID()
  await shop.api('PUT', `/stock-items/${beef}`, {
    name: 'Giấy gói',
    unit: 'g',
    lowAt: 0,
    active: true,
  })
  const combo = await addCombo(shop)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock?view=recipes`)
  await page.getByRole('button', { name: /Hộp quà/ }).click()
  await page.getByLabel('Số lượng Giấy gói').fill('80')
  await shop.api('PUT', `/recipes/${combo}`, {
    target: 'ITEM',
    lines: [{ stockItemId: beef, quantity: 100 }],
  })
  await page.getByRole('button', { name: 'Lưu định lượng' }).click()
  await expect(page.getByText('Người khác vừa sửa mục này')).toBeVisible()
  await expect(page.getByLabel('Số lượng Giấy gói')).toHaveValue('80')
})

test('thẻ kho dài: xem được tới lần nhập đầu tiên, số còn lại vẫn khớp', async ({ page }) => {
  const shop = await openForSale('Quán Nhập Nhiều')
  const item = randomUUID()
  await shop.api('PUT', `/stock-items/${item}`, {
    name: 'Đường',
    unit: 'g',
    lowAt: 0,
    active: true,
    version: null,
  })
  for (let i = 0; i < 103; i++) {
    await shop.api('PUT', `/stores/${shop.store}/stock-documents/${randomUUID()}`, {
      kind: 'RECEIPT',
      lines: [{ stockItemId: item, quantity: 7 }],
    })
  }
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stock`)
  await page.getByRole('button', { name: 'Đường' }).click()
  const card = page.getByRole('dialog')
  await expect(card.getByText('1–20 trong 100')).toBeVisible()
  await card.getByRole('button', { name: 'Tải dòng cũ hơn' }).click()
  await expect(card.getByText('1–20 trong 103')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Tải dòng cũ hơn' })).toHaveCount(0)
  for (let i = 0; i < 5; i++) await card.getByRole('button', { name: 'Trang sau' }).click()
  await expect(card.getByText('101–103 trong 103')).toBeVisible()
  await expect(card.getByText('còn 7 g', { exact: true })).toBeVisible()
})
