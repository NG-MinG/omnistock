import {
  act,
  call,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  newTaxCode,
  signIn,
  test,
} from './support'

const PERSON = 'chu.quan@omnistock.localhost'
type Code = { code: string }

test('gói cước: vận hành ghi, quá hạn thì chỉ xem, đóng tiền thì làm tiếp', async ({
  page,
  browser,
}) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const shop = crypto.randomUUID()
  const { code } = await call<Code>('van.hanh', 'PUT', `/platform/tenants/${shop}`, undefined, {
    name: `Tiệm Gói ${tag}`,
    taxCode: newTaxCode(),
    ownerEmail: PERSON,
    storeName: 'CN1',
  })
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code })
  await call(
    'van.hanh',
    'PUT',
    `/platform/tenants/${shop}/plan-terms/${crypto.randomUUID()}`,
    undefined,
    {
      planName: 'Dùng thử',
      endsOn: '2026-01-31',
      maxStores: 1,
      paidAmount: 0,
    },
  )

  const owner = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(owner, 'chu.quan', `/shops/${shop}/stores`)
  await expect(owner.getByText(/chưa mở việc mới được/)).toBeVisible()
  await owner.getByRole('button', { name: 'Thêm chi nhánh' }).click()
  await owner.getByLabel('Tên chi nhánh').fill('CN2')
  await owner.getByRole('button', { name: 'Lưu chi nhánh' }).click()
  await expect(owner.getByText(/Gói Omnistock đã hết hạn\. Vẫn xem/)).toBeVisible()
  await expectAccessible(owner)

  await signIn(page, 'van.hanh', '/platform')
  await page.getByLabel('Tên, mã số thuế').fill(tag)
  await act(page, 'Gói cước', `Việc với Tiệm Gói ${tag}`)
  await page.getByLabel('Tên gói').fill('Gói năm')
  await page.getByRole('button', { name: 'Ghi lần đóng tiền' }).click()
  await expect(page.getByText('Nhập số tiền, 0 nếu dùng thử')).toBeVisible()
  await page.getByLabel('Số tiền đã thu').fill('2400000')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Ghi lần đóng tiền' }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expectNoSidewaysScroll(page)

  // Bấm lưu lại: gói đã thông, chỉ còn vướng hạn mức một cửa hàng.
  await owner.getByRole('button', { name: 'Lưu chi nhánh' }).click()
  await expect(owner.getByText(/tối đa 1 chi nhánh/)).toBeVisible()
  await owner.goto(`/shops/${shop}/stores`)
  await expect(owner.getByText('1/1 chi nhánh')).toBeVisible()
  await owner.getByRole('button', { name: 'Đã đóng' }).click()
  await expect(owner.getByRole('dialog')).toContainText('2.400.000')
  await expectAccessible(owner)
  await expectNoSidewaysScroll(owner)

  await act(page, 'Gói cước', `Việc với Tiệm Gói ${tag}`)
  await page.getByRole('button', { name: /^Hủy lần đóng 2\.400\.000/ }).click()
  await page.getByLabel('Lý do').fill('Ghi nhầm')
  await page.getByRole('button', { name: /^Hủy 2\.400\.000/ }).click()
  await expect(page.getByText('Đã hủy: Ghi nhầm')).toBeVisible()
  await owner.reload()
  await expect(owner.getByText(/chưa mở việc mới được/)).toBeVisible()
  await owner.context().close()
})

test('đại lý vào xem: chủ quán cho phép, chỉ xem, tắt là hết', async ({ page }) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const [agency, shop] = [crypto.randomUUID(), crypto.randomUUID()]
  // Đại lý là một người, chủ quán là người khác.
  const agent = await call<Code>('van.hanh', 'PUT', `/platform/partners/${agency}`, undefined, {
    name: `Đại Lý ${tag}`,
    taxCode: newTaxCode(),
    ownerEmail: 'van.hanh@omnistock.localhost',
  })
  await call('van.hanh', 'POST', '/invitations/accept', undefined, { code: agent.code })
  const owner = await call<Code>('van.hanh', 'PUT', `/partner/shops/${shop}`, agency, {
    name: `Tiệm Nhờ ${tag}`,
    taxCode: newTaxCode(),
    ownerEmail: PERSON,
    storeName: 'CN1',
  })
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code: owner.code })

  await signIn(page, 'chu.quan', `/shops/${shop}/stores`)
  await page.getByRole('button', { name: 'Cho xem' }).click()
  await page.getByRole('radio', { name: '4 giờ', exact: true }).check()
  await expectAccessible(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Cho xem' }).dblclick()
  await expect(page.getByText(/Đang xem được tới/)).toBeVisible()
  await expectNoSidewaysScroll(page)

  const helper = await (await page.context().browser()?.newContext({ locale: 'vi-VN' }))?.newPage()
  if (!helper) throw new Error('Không mở được trình duyệt thứ hai')
  await signIn(helper, 'van.hanh', `/shops/${agency}/managed-shops`)
  await helper.getByRole('button', { name: `Vào xem Tiệm Nhờ ${tag}` }).click()
  await expect(helper.getByText(/Đang vào xem để hỗ trợ/)).toBeVisible()
  await helper.goto(`/shops/${shop}/stores`)
  await expect(helper.getByText('CN1')).toBeVisible()
  await expect(helper.getByRole('button', { name: 'Thêm chi nhánh' })).toHaveCount(0)
  await expect(helper.getByRole('link', { name: 'Đơn hàng' })).toHaveCount(0)
  await expectAccessible(helper)
  await expectNoSidewaysScroll(helper)

  await page.reload()
  await page.getByRole('button', { name: 'Các lần đại lý vào xem' }).click()
  await expect(page.getByRole('dialog')).toContainText('van.hanh@omnistock.localhost')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Tắt ngay' }).click()
  await expect(page.getByText('Đại lý chưa vào xem', { exact: false })).toBeVisible()
  await helper.reload()
  await expect(helper.getByText(/Bạn không làm ở/)).toBeVisible()
  await helper.context().close()
})
