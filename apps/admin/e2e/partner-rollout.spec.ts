import type { Page } from '@playwright/test'
import {
  call,
  choose,
  expect,
  expectAccessible,
  expectFilter,
  expectNoSidewaysScroll,
  newTaxCode,
  signIn,
  test,
} from './support'

const OWNER = 'chu.quan@omnistock.localhost'
type Code = { code: string }

/** Đại lý mới của `van.hanh`. */
async function newAgency(tag: string) {
  const agency = crypto.randomUUID()
  const { code } = await call<Code>('van.hanh', 'PUT', `/platform/partners/${agency}`, undefined, {
    name: `Đại Lý ${tag}`,
    taxCode: newTaxCode(),
    ownerEmail: 'van.hanh@omnistock.localhost',
  })
  await call('van.hanh', 'POST', '/invitations/accept', undefined, { code })
  return agency
}
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name })

test('đại lý soạn mẫu, mở quán bằng mẫu, chủ quán nhận quán có sẵn món và bàn', async ({
  page,
  browser,
}) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const agency = await newAgency(tag)
  await signIn(page, 'van.hanh', `/shops/${agency}/shop-templates`)
  await page.getByRole('button', { name: 'Thêm mẫu' }).click()
  await page.getByRole('button', { name: 'Lưu mẫu' }).click()
  await expect(page.getByText('Nhập tên mẫu')).toBeVisible()
  await page.getByRole('textbox', { name: 'Tên mẫu' }).fill('Cà phê vỉa hè')
  await choose(page.getByRole('combobox', { name: 'Ngành hàng' }), 'Cà phê, trà sữa')
  await page.getByRole('button', { name: 'Dán bảng' }).click()
  await page
    .getByRole('textbox', { name: 'Dán bảng' })
    .fill(
      'Nhóm\tTên\tGiá\tĐơn vị\nCà phê\tĐen đá\t20k\nCà phê\tSữa đá\t25.000\nChai\tNước suối\t10000\tchai',
    )
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await page.getByRole('button', { name: 'Đưa 3 dòng vào mẫu' }).click()
  await expect(page.getByRole('heading', { name: '3 món' })).toBeVisible()

  await page.getByRole('button', { name: 'Thêm món' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thêm món' })
  await dialog.getByRole('combobox', { name: 'Nhóm' }).fill('Cà phê')
  await page.keyboard.press('Tab')
  await dialog.getByRole('textbox', { name: 'Tên món' }).fill('đen ĐÁ')
  await dialog.getByLabel('Giá gợi ý').fill('30000')
  await dialog.getByRole('button', { name: 'Thêm món', exact: true }).click()
  await expect(dialog.getByText('Mẫu đã có đen ĐÁ')).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Tên món' }).fill('Bạc xỉu')
  await dialog.getByRole('button', { name: 'Thêm món', exact: true }).click()
  await page.getByLabel('Giá của Đen đá').fill('18000')

  await page.getByRole('button', { name: 'Thêm khu' }).click()
  await page.getByRole('textbox', { name: 'Khu', exact: true }).fill('Trệt')
  await page.getByRole('textbox', { name: 'Số bàn khu Trệt' }).fill('4')
  await expect(page.getByText('Bàn 1–4')).toBeVisible()
  await page.getByRole('radio', { name: 'Gọn, 1–3 người' }).check()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu mẫu' }).click()
  await expect(page.getByRole('button', { name: 'Cà phê vỉa hè' }).first()).toBeVisible()

  await page.goto(`/shops/${agency}/managed-shops`)
  await page.getByRole('button', { name: 'Mở cửa hàng' }).click()
  await page.getByRole('combobox', { name: 'Mẫu quán' }).click()
  await page.getByRole('option', { name: /Cà phê vỉa hè/ }).click()
  const shop = `Quán ${tag}`
  await page.getByLabel('Tên cửa hàng').fill(shop)
  await page.getByLabel('Mã số thuế').fill(newTaxCode())
  await page.getByLabel('Email chủ cửa hàng').fill(OWNER)
  await page.getByLabel('Tên chi nhánh đầu tiên').fill('Chi nhánh 1')
  await page.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' }).click()
  const link = await page.getByLabel('Liên kết mời').inputValue()
  await page.getByRole('button', { name: 'Xong' }).click()

  const owner = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(owner, 'chu.quan', link)
  await owner.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(owner).toHaveURL(/today/)
  const shopId = owner.url().split('/shops/')[1]?.split('/')[0]
  await owner.goto(`/shops/${shopId}/menu`)
  for (const name of ['Đen đá', 'Sữa đá', 'Bạc xỉu', 'Nước suối']) {
    await expect(owner.getByText(name).first()).toBeVisible()
  }
  await expect(owner.getByText('18.000').first()).toBeVisible()
  const kitchen = owner.getByRole('link', { name: 'Bếp', exact: true })
  await expect(kitchen).toHaveCount(0)
  await owner.goto(`/shops/${shopId}/tables`)
  await expect(owner.getByText('Bàn 4').first()).toBeVisible()
  await owner.context().close()
})

test('đại lý ghi chú và hẹn lại, tới hẹn thì có trong lọc', async ({ page }) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const agency = await newAgency(tag)
  for (const name of [`Quán A ${tag}`, `Quán B ${tag}`]) {
    await call('van.hanh', 'PUT', `/partner/shops/${crypto.randomUUID()}`, agency, {
      name,
      taxCode: newTaxCode(),
      ownerEmail: OWNER,
      storeName: 'Chi nhánh 1',
      contact: { person: 'Bà Lan', phone: '0905555666' },
    })
  }
  await signIn(page, 'van.hanh', `/shops/${agency}/managed-shops`)
  await expect(page.getByRole('button', { name: /^Tới hẹn/ })).toHaveCount(0)
  await page.getByRole('button', { name: `Quán A ${tag}`, exact: true }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('link', { name: '0905555666' })).toHaveAttribute(
    'href',
    'tel:0905555666',
  )
  await expect(sheet.getByText('Có bàn')).toBeVisible()
  await sheet.getByRole('button', { name: 'Lưu ghi chú' }).click()
  await expect(sheet.getByText('Nhập ghi chú')).toBeVisible()
  await sheet.getByLabel('Ghi chú mới').fill('Chị Lan nhờ chỉ lại cách đóng ca')
  await sheet.getByRole('switch', { name: 'Hẹn gọi lại' }).click()
  await expect(sheet.getByRole('button', { name: /^Ngày hẹn/ })).toBeVisible()
  await sheet.getByRole('button', { name: 'Lưu ghi chú' }).dblclick()
  await expect(
    sheet.getByRole('listitem').filter({ hasText: 'Chị Lan nhờ chỉ lại cách đóng ca' }),
  ).toHaveCount(1)
  await expect(sheet.getByLabel('Ghi chú mới')).toHaveValue('')
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(row(page, `Quán A ${tag}`)).toContainText('Hẹn')

  // Hẹn đúng hôm nay thì vào lọc.
  await page.getByRole('button', { name: `Quán B ${tag}`, exact: true }).click()
  await sheet.getByLabel('Ghi chú mới').fill('Gọi lại chiều nay')
  await sheet.getByRole('switch', { name: 'Hẹn gọi lại' }).click()
  await sheet.getByRole('button', { name: /^Ngày hẹn/ }).click()
  await page.locator('[data-today] button, button[data-today]').first().click()
  await sheet.getByRole('button', { name: 'Lưu ghi chú' }).click()
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Gọi lại chiều nay' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expectFilter(page, 'Tới hẹn', 1)
  const box = page.getByRole('combobox', { name: 'Lọc' })
  if (await box.isVisible()) await choose(box, /^Tới hẹn/)
  else await page.getByRole('button', { name: /^Tới hẹn/ }).click()
  await expect(row(page, `Quán B ${tag}`)).toHaveCount(1)
  await expect(row(page, `Quán A ${tag}`)).toHaveCount(0)
  await expectNoSidewaysScroll(page)
})
