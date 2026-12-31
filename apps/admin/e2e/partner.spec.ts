import {
  act,
  call,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  listRow,
  newTaxCode,
  signIn,
  test,
} from './support'

const PERSON = 'chu.quan@omnistock.localhost'

test('đại lý: vận hành mở, đại lý mở quán và mời lại, theo dõi tiến độ, chủ quán biết đại lý là ai', async ({
  page,
  browser,
}) => {
  const tag = crypto.randomUUID().slice(0, 8)
  const [agency, shopName] = [`Đại Lý ${tag}`, `Quán Mới ${tag}`]
  await signIn(page, 'van.hanh', '/platform')
  await page.getByRole('link', { name: 'Mở đại lý' }).click()
  await page.getByRole('button', { name: 'Mở đại lý và tạo lời mời' }).click()
  await expect(page.getByText('Nhập tên đại lý')).toBeVisible()
  await page.getByLabel('Tên đại lý').fill(agency)
  await page.getByLabel('Mã số thuế').fill(newTaxCode())
  await page.getByLabel('Email người phụ trách').fill(PERSON)
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Mở đại lý và tạo lời mời' }).click()
  const link = await page.getByLabel('Liên kết mời').inputValue()

  // Một người vừa là người của đại lý vừa là chủ quán, để thử đổi qua lại không lẫn.
  const person = await (await browser.newContext({ locale: 'vi-VN' })).newPage()
  await signIn(person, 'chu.quan', link)
  await person.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(person.getByText('Chưa có cửa hàng nào.')).toBeVisible()
  await expect(person.getByRole('link', { name: 'Trong ngày' })).toHaveCount(0)
  await expectAccessible(person)

  await person.getByRole('button', { name: 'Mở cửa hàng' }).click()
  await person.getByLabel('Tên cửa hàng').fill(shopName)
  const tax = newTaxCode()
  await person.getByLabel('Mã số thuế').fill(tax)
  await person.getByLabel('Email chủ cửa hàng').fill('go.nham@omnistock.localhost')
  await person.getByLabel('Tên chi nhánh đầu tiên').fill('Chi nhánh 1')
  await person.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' }).dblclick()
  await expect(person.getByLabel('Liên kết mời')).toBeVisible()
  await person.getByRole('button', { name: 'Xong' }).click()
  await expect(person.getByRole('listitem').filter({ hasText: shopName })).toHaveCount(1)
  await expect(person.getByText('Chờ chủ cửa hàng nhận').last()).toBeVisible()
  await expectNoSidewaysScroll(person)

  // Mở trùng mã số thuế: báo đúng ô, chữ đã gõ còn nguyên.
  await person.getByRole('button', { name: 'Mở cửa hàng' }).click()
  await person.getByLabel('Tên cửa hàng').fill('Trùng')
  await person.getByLabel('Mã số thuế').fill(tax)
  await person.getByLabel('Email chủ cửa hàng').fill(PERSON)
  await person.getByLabel('Tên chi nhánh đầu tiên').fill('CN')
  await person.getByRole('button', { name: 'Mở cửa hàng và tạo lời mời' }).click()
  await expect(person.getByText('Mã số thuế này đã có trên Omnistock')).toBeVisible()
  await expect(person.getByLabel('Mã số thuế')).toBeFocused()

  await person.goto(new URL(person.url()).pathname)
  await act(person, 'Tạo lại lời mời', `Việc với ${shopName}`)
  await person.getByRole('button', { name: 'Tạo lời mời' }).click()
  await expect(person.getByText('Email chưa đúng')).toBeVisible()
  await person.getByLabel('Email chủ cửa hàng').fill(PERSON)
  await person.getByRole('button', { name: 'Tạo lời mời' }).click()
  const agencyPage = person.url()
  const join = await person.getByLabel('Liên kết mời').inputValue()
  await expectAccessible(person)
  await person.goto(join)
  await person.getByRole('button', { name: 'Nhận lời mời' }).click()
  await expect(person.getByRole('button', { name: new RegExp(shopName) })).toBeVisible()
  await expect(person).toHaveURL(/today/)
  const shopId = person.url().split('/shops/')[1]?.split('/')[0]

  await person.goto(`/shops/${shopId}/stores`)
  await expect(person.getByText(`Đại lý: ${agency}`)).toBeVisible()
  await person.getByRole('button', { name: 'Đại lý thấy gì' }).click()
  await expect(person.getByText(/ngày bán gần nhất/)).toBeVisible()
  await expectAccessible(person)

  const category = crypto.randomUUID()
  await call('chu.quan', 'PUT', `/menu/categories/${category}`, shopId, {
    name: 'Gia dụng',
    position: 0,
    active: true,
  })
  await call('chu.quan', 'PUT', `/menu/items/${crypto.randomUUID()}`, shopId, {
    categoryId: category,
    name: 'Nước rửa chén',
    price: 50_000,
    position: 0,
    active: true,
    optionGroupIds: [],
    goods: { unit: 'chai', barcodes: [] },
  })
  await person.goto(agencyPage)
  await expect(person.getByRole('listitem').filter({ hasText: shopName })).toContainText(
    'Chưa mở ca',
  )
  await expect(person.getByRole('button', { name: `Việc với ${shopName}` })).toHaveCount(0)
  await person.goto(agencyPage.replace('/managed-shops', '/stock'))
  await expect(person.getByText('Bạn không có quyền xem phần này')).toBeVisible()
  await person.context().close()

  await page.goto('/platform')
  await page.getByLabel('Tên, mã số thuế').fill(tag)
  await expect(page.getByRole('button', { name: /^Việc với/ })).toHaveCount(2)
  await expect(listRow(page, shopName)).toContainText(agency)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
})
