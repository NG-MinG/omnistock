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

type Code = { code: string }

test('hoa hồng: đặt mức, cửa hàng đóng tiền, đại lý thấy khoản đang giữ', async ({
  page,
  browser,
}) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const [agency, shop] = [crypto.randomUUID(), crypto.randomUUID()]
  const agent = await call<Code>('van.hanh', 'PUT', `/platform/partners/${agency}`, undefined, {
    name: `Đại Lý ${tag}`,
    taxCode: newTaxCode(),
    ownerEmail: 'chu.quan@omnistock.localhost',
  })
  await call('chu.quan', 'POST', '/invitations/accept', undefined, { code: agent.code })
  await call('chu.quan', 'PUT', `/partner/shops/${shop}`, agency, {
    name: `Tiệm Góp ${tag}`,
    taxCode: newTaxCode(),
    ownerEmail: 'chu.quan@omnistock.localhost',
    storeName: 'CN1',
  })

  await signIn(page, 'van.hanh', '/platform')
  await page.getByLabel('Tên, mã số thuế').fill(`Đại Lý ${tag}`)
  await act(page, 'Mức hoa hồng', `Việc với Đại Lý ${tag}`)
  const percent = page.getByLabel('Phần trăm tiền cửa hàng đóng')
  await percent.fill('60')
  await page.getByRole('button', { name: 'Lưu mức' }).click()
  await expect(page.getByText('Nhập số từ 0 tới 50')).toBeVisible()
  await percent.fill('20')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Lưu mức' }).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await call(
    'van.hanh',
    'PUT',
    `/platform/tenants/${shop}/plan-terms/${crypto.randomUUID()}`,
    undefined,
    { planName: 'Gói năm', endsOn: '2027-12-31', paidAmount: 4_800_000 },
  )

  const seller = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(seller, 'chu.quan', `/shops/${agency}/commissions`)
  await expect(seller.getByText(`Tiệm Góp ${tag}`)).toBeVisible()
  await expect(seller.getByText(/^960\.000/).first()).toBeVisible()
  await expect(seller.getByText('Đang giữ', { exact: true }).first()).toBeVisible()
  await expectAccessible(seller)
  await expectNoSidewaysScroll(seller)
  await seller.context().close()

  await act(page, 'Trả hoa hồng', `Việc với Đại Lý ${tag}`)
  await expect(page.getByText('Chưa có khoản nào tới hạn trả.')).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')

  // Màn hình giữ số cũ, máy chủ tính ra số khác: không ghi, báo rõ.
  await page.route('**/partners/*/commissions', async (route) => {
    const real = await route.fetch()
    await route.fulfill({ response: real, json: { ...(await real.json()), payable: 960_000 } })
  })
  await act(page, 'Trả hoa hồng', `Việc với Đại Lý ${tag}`)
  await page.getByRole('button', { name: /^Ghi đã trả 960\.000/ }).click()
  await expect(page.getByText('Nhập mã giao dịch')).toBeVisible()
  await page.getByLabel('Mã giao dịch').fill('FT0001')
  await page.getByRole('button', { name: /^Ghi đã trả 960\.000/ }).click()
  await expect(page.getByText(/Số phải trả vừa thay đổi/)).toBeVisible()
  // Bị từ chối thì trang tải lại số; chờ xong rồi mới đóng.
  await page.unrouteAll({ behavior: 'wait' })
})
