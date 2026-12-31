import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import {
  choose,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  scan,
  signIn,
  test,
} from './support'

const MEDIUM = '8930000000109'
const LARGE = '8930000000116'

/** Quán bán áo M 150.000 và áo L 180.000, đã bán một đơn 3 áo M có giảm 1.000. */
async function soldShirts(name: string, seller?: 'thu.ngan') {
  const shop = await openForSale(name)
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  const medium = randomUUID()
  const add = (id: string, itemName: string, price: number, code: string) =>
    shop.api('PUT', `/menu/items/${id}`, {
      categoryId: categories[0]?.id,
      name: itemName,
      price,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods: { unit: 'cái', barcodes: [code] },
    })
  await add(medium, 'Áo cỡ M', 150_000, MEDIUM)
  await add(randomUUID(), 'Áo cỡ L', 180_000, LARGE)
  const by = seller ? await hire(shop, 'CASHIER') : shop.api
  await by('PUT', `${shop.at}/shifts/${randomUUID()}`, { drawerId: shop.drawer, openingCash: 0 })
  const order = randomUUID()
  await by('PUT', `${shop.at}/counter-sales/${order}`, {
    lines: [{ itemId: medium, optionIds: [], quantity: 3 }],
  })
  await shop.api('PUT', `${shop.at}/orders/${order}/discounts/${randomUUID()}`, {
    amount: 1_000,
    reason: 'REGULAR_CUSTOMER',
  })
  await by('PUT', `${shop.at}/orders/${order}/payments/${randomUUID()}`, {
    amount: 449_000,
    tendered: 449_000,
  })
  await by('PUT', `${shop.at}/counter-sales/${order}/handed-over`)
  type Level = { name: string; onHand: number }
  const left = async (item: string) =>
    (await shop.api<Level[]>('GET', `${shop.at}/stock`)).find((i) => i.name === item)?.onHand
  return { ...shop, order, left }
}

const slip = (page: Page) => page.getByRole('form', { name: 'Phiếu đổi, trả' })
const ticket = (page: Page) => page.getByRole('region', { name: 'Đổi, trả hàng' })

test('trả một phần: quét hàng, chọn tình trạng, duyệt, hàng về kho', async ({ page }) => {
  const shop = await soldShirts('Quán Trả Hàng')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${shop.order}`)
  await page.getByRole('button', { name: 'Đổi, trả hàng' }).click()
  await expect(page.getByRole('list', { name: 'Hàng trong đơn' })).toBeVisible()
  await scan(page, LARGE)
  await expect(page.getByText('Đơn này không có Áo cỡ L')).toBeVisible()
  await scan(page, MEDIUM)
  await scan(page, MEDIUM)
  await expect(page.getByLabel('Số trả Áo cỡ M')).toHaveValue('2')
  await page.getByLabel('Số trả Áo cỡ M').fill('9')
  await expect(page.getByLabel('Số trả Áo cỡ M')).toHaveValue('3')
  await page.getByRole('button', { name: 'Bớt Áo cỡ M' }).click()
  // 449.000 × 2 / 3 = 299.333,3
  await expect(slip(page).getByRole('status')).toContainText('299.333')
  await slip(page).getByRole('button', { name: 'Gửi duyệt' }).click()
  await expect(slip(page).getByText('Chọn lý do', { exact: true })).toBeVisible()
  await choose(slip(page).getByLabel('Lý do'), 'Hàng lỗi')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await slip(page).getByRole('button', { name: 'Gửi duyệt' }).dblclick()

  await expect(ticket(page).getByText('Chờ duyệt')).toBeVisible()
  await expect(ticket(page).getByRole('article')).toHaveCount(1)
  expect(await shop.left('Áo cỡ M')).toBe(-3)
  await ticket(page)
    .getByRole('button', { name: /^Duyệt 299\.333/ })
    .click()
  await expect(ticket(page).getByText('Đã duyệt')).toBeVisible()
  expect(await shop.left('Áo cỡ M')).toBe(-1)
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Đổi, trả hàng' }).click()
  await expect(page.getByText(/đã trả 2/)).toBeVisible()
  await page.getByRole('button', { name: 'Thêm Áo cỡ M' }).click()
  await expect(slip(page).getByRole('status')).toContainText('149.667')
})

test('đổi cỡ: thu ngân lập, chủ quán duyệt, khách bù tiền rồi nhận hàng', async ({
  page,
  browser,
}) => {
  const shop = await soldShirts('Quán Đổi Cỡ', 'thu.ngan')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/orders/${shop.order}?view=return`)
  await expect(page.getByRole('list', { name: 'Hàng trong đơn' })).toBeVisible()
  await scan(page, MEDIUM)
  await page.getByRole('button', { name: /^Khách lấy thay/ }).click()
  await scan(page, LARGE)
  // 180.000 − 149.666
  await expect(slip(page).getByText('Khách bù')).toBeVisible()
  await expect(slip(page).getByRole('status')).toContainText('30.334')
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await choose(slip(page).getByLabel('Lý do'), 'Không vừa, không hợp')
  await slip(page).getByRole('button', { name: 'Gửi duyệt' }).click()

  await expect(page.getByRole('heading', { name: 'Quầy 2' })).toBeVisible()
  await expect(ticket(page).getByText('Chờ duyệt')).toBeVisible()
  await expect(ticket(page).getByRole('button', { name: /^Duyệt/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Thu / })).toHaveCount(0)

  const boss = await browser.newContext()
  const desk = await boss.newPage()
  await signIn(desk, 'chu.quan', `/shops/${shop.id}/approvals`)
  await expect(desk.getByRole('heading', { name: 'Đổi hàng' })).toBeVisible()
  await expect(desk.getByText('Lấy 1× Áo cỡ L')).toBeVisible()
  await expectAccessible(desk)
  await desk.getByRole('button', { name: /^Duyệt 149\.666/ }).click()
  await expect(desk.getByRole('main').getByRole('heading', { name: 'Đổi hàng' })).toHaveCount(0)
  await boss.close()

  await page.reload()
  await expect(ticket(page).getByText('Đã duyệt')).toBeVisible()
  await page.getByRole('button', { name: /^Thu 30\.334/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Đã nhận 30\.334/ })
    .click()
  // Thu đủ thì ghi giao luôn, kho trừ theo.
  await expect(page.getByRole('button', { name: 'Đổi, trả hàng' })).toBeVisible()
  expect(await shop.left('Áo cỡ L')).toBe(-1)
  expect(await shop.left('Áo cỡ M')).toBe(-2)
  await ticket(page)
    .getByRole('link', { name: /Đơn gốc Quầy 1/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Quầy 1' })).toBeVisible()
})

test('từ chối đổi hàng: đơn mới tự hủy, lập phiếu khác được', async ({ page }) => {
  const shop = await soldShirts('Quán Từ Chối')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${shop.order}?view=return`)
  await expect(page.getByRole('list', { name: 'Hàng trong đơn' })).toBeVisible()
  await scan(page, MEDIUM)
  await page.getByRole('button', { name: /^Khách lấy thay/ }).click()
  await scan(page, LARGE)
  await choose(slip(page).getByLabel('Lý do'), 'Lý do khác')
  await slip(page).getByRole('button', { name: 'Gửi duyệt' }).click()
  await expect(slip(page).getByText('Ghi rõ lý do')).toBeVisible()
  await slip(page).getByLabel('Ghi chú').fill('Khách mua nhầm cho con')
  await slip(page).getByRole('button', { name: 'Gửi duyệt' }).click()
  await ticket(page).getByRole('button', { name: 'Từ chối' }).click()
  await expect(ticket(page).getByText('Không duyệt')).toBeVisible()
  expect(await shop.left('Áo cỡ L')).toBe(0)
  await page.goto(`/shops/${shop.id}/orders/${shop.order}?view=return`)
  await expect(page.getByText(/đã trả/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Thêm Áo cỡ M' })).toBeEnabled()
})

test('đổi áo lấy hàng cân: quét tem cân, khách bù đúng tiền, kho trừ đúng số cân', async ({
  page,
}) => {
  const shop = await soldShirts('Quán Đổi Hàng Cân')
  const { categories } = await shop.api<{ categories: { id: string }[] }>('GET', '/menu')
  await shop.api('PUT', `/menu/items/${randomUUID()}`, {
    categoryId: categories[0]?.id,
    name: 'Thịt ba chỉ',
    price: 200_000,
    measure: 'KILOGRAM',
    position: 2,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'kg', barcodes: ['2000017'] },
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/orders/${shop.order}?view=return`)
  await expect(page.getByRole('list', { name: 'Hàng trong đơn' })).toBeVisible()
  await scan(page, MEDIUM)
  await page.getByRole('button', { name: /^Khách lấy thay/ }).click()
  // Tem 0,8 kg: 160.000 − 149.666
  await scan(page, '2000017008004')
  await expect(slip(page).getByRole('status')).toContainText('10.334')
  await expect(page.getByText(/0,8 kg/).first()).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await choose(slip(page).getByLabel('Lý do'), 'Không vừa, không hợp')
  await slip(page).getByRole('button', { name: 'Gửi duyệt' }).click()
  await ticket(page)
    .getByRole('button', { name: /^Duyệt 149\.666/ })
    .click()
  await page.getByRole('button', { name: /^Thu 10\.334/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Đã nhận 10\.334/ })
    .click()
  await expect(page.getByRole('button', { name: 'Đổi, trả hàng' })).toBeVisible()
  // Hàng cân giữ trong kho bằng gam.
  expect(await shop.left('Thịt ba chỉ')).toBe(-800)
  expect(await shop.left('Áo cỡ M')).toBe(-2)
})
