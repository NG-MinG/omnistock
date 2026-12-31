import { act, expect, hire, signIn, test } from '../e2e/support'
import type { Menu } from '../src/api/generated/api'
import { phonePage, sampleShop, shot } from './shots'

test('bán tại bàn', async ({ page, browser }) => {
  const shop = await sampleShop()
  const { categories } = await shop.api<Menu>('GET', '/menu')
  for (const [i, station] of ['Bếp', 'Bar'].entries()) {
    const category = categories[i]
    if (category) await shop.api('PUT', `/menu/categories/${category.id}`, { ...category, station })
  }
  const asWaiter = await hire(shop, 'WAITER')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/tables?view=arrange`)
  const addTables = page.getByRole('button', { name: 'Thêm bàn' })
  await shot(page, '3-1-sap-xep-ban', [
    addTables,
    page.getByRole('button', { name: 'Sửa Bàn 2' }),
    page.getByRole('button', { name: 'Mã QR' }),
  ])

  const waiter = await phonePage(browser)
  await signIn(waiter, 'thu.ngan', `/shops/${shop.id}/tables`)
  const table = waiter.getByRole('button', { name: /^Bàn 1/ })
  await shot(waiter, '3-2-so-do-ban', [table])
  await table.click()
  await waiter.getByRole('button', { name: /Phở bò/ }).click()
  await waiter
    .getByRole('button', { name: /Phở bò/ })
    .first()
    .click()
  await shot(waiter, '3-3-chon-mon', [
    waiter.getByLabel('Tìm món'),
    waiter.getByRole('button', { name: /Bún chả/ }),
  ])
  await waiter.getByRole('button', { name: /Trà sữa/ }).click()
  await waiter.getByRole('radio', { name: /Lớn/ }).check()
  await waiter.getByLabel('Ghi chú cho bếp').fill('ít đá')
  const addLine = waiter.getByRole('button', { name: /^Thêm .*₫/ })
  await shot(waiter, '3-4-tuy-chon', [
    waiter.getByText('Lớn', { exact: true }),
    waiter.getByLabel('Ghi chú cho bếp'),
    addLine,
  ])
  await addLine.click()
  const send = waiter.getByRole('button', { name: /Gửi bếp 3 món/ })
  await shot(waiter, '3-5-gui-bep', [send])
  await send.click()
  await expect(
    waiter.getByRole('region', { name: 'Đã gửi bếp' }).getByRole('listitem'),
  ).toHaveCount(2)
  const session = waiter.url().split('/').at(-1)?.split('?')[0]
  await waiter.getByRole('button', { name: 'Số khách' }).click()
  const count = waiter.getByRole('dialog', { name: 'Số khách' })
  await shot(waiter, '3-16-so-khach', [
    count.getByRole('button', { name: '2 khách' }),
    count.getByLabel('Số khách khác'),
  ])
  await count.getByRole('button', { name: '2 khách' }).click()
  await expect(count).toHaveCount(0)

  await page.goto(`/shops/${shop.id}/kitchen`)
  await shot(page, '3-6-bep', [
    page.getByRole('button', { name: 'Bắt đầu nấu Phở bò, Bàn 1' }),
    page.getByRole('button', { name: 'Nấu cả phiếu' }),
  ])
  await page.getByRole('button', { name: 'Bắt đầu nấu Phở bò, Bàn 1' }).click()
  const done = page.getByRole('button', { name: 'Nấu xong Phở bò, Bàn 1' })
  await expect(done).toBeVisible()
  await done.click()
  const undo = page.getByRole('button', { name: 'Hoàn tác Phở bò, Bàn 1' })
  await expect(undo).toBeVisible()
  await shot(page, '3-6b-hoan-tac', [undo])

  await page.goto(`/shops/${shop.id}/kitchen`)
  const areas = page.getByRole('group', { name: 'Khu' })
  await shot(page, '3-6c-khu', [areas.getByRole('button', { name: /^Bar/ })])

  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await expect(page.getByText('Chờ mang ra')).toBeVisible()
  const cancel = page.getByRole('button', { name: 'Hủy Phở bò' })
  await shot(page, '3-7-ban-dang-an', [
    page.getByRole('button', { name: 'Đã ra hết món' }),
    cancel,
    page.getByRole('button', { name: 'Việc khác', exact: true }),
    page.getByRole('button', { name: 'In tạm tính' }),
    page.getByRole('button', { name: /^Thu / }),
  ])

  await waiter.getByRole('button', { name: 'Hủy Phở bò' }).click()
  await waiter.getByLabel('Số phần hủy').fill('1')
  await waiter.getByRole('radio', { name: 'Khách đổi ý' }).check()
  const ask = waiter.getByRole('button', { name: 'Xin hủy 1 phần' })
  await shot(waiter, '3-8-xin-huy', [
    waiter.getByLabel('Số phần hủy'),
    waiter.getByRole('group', { name: 'Lý do' }),
    ask,
  ])
  await ask.click()
  await expect(waiter.getByText('Chờ duyệt hủy: Khách đổi ý')).toBeVisible()
  await page.goto(`/shops/${shop.id}/approvals`)
  await expect(page.getByText('thu.ngan', { exact: true })).toBeVisible()
  await shot(page, '3-9-duyet-huy', [
    page.getByRole('button', { name: /Cho hủy 50\.000/ }),
    page
      .getByRole('main')
      .getByRole('button')
      .filter({ hasNotText: /Cho hủy/ })
      .last(),
  ])
  expect(asWaiter).toBeTruthy()

  await page.goto(`/shops/${shop.id}/tables/${session}`)
  await act(page, 'Chuyển bàn')
  await page.getByRole('radio', { name: 'Bàn 3' }).check()
  await shot(page, '3-10-chuyen-ban', [
    page.getByRole('group', { name: 'Tầng trệt' }),
    page.getByRole('button', { name: 'Chuyển sang Bàn 3' }),
  ])
  await page.getByRole('button', { name: 'Chuyển sang Bàn 3' }).click()

  await act(page, 'Gộp bàn')
  await page.getByRole('radio', { name: 'Bàn 2, trống' }).check()
  const join = page.getByRole('button', { name: 'Gộp Bàn 2 vào Bàn 3' })
  await shot(page, '3-11-gop-ban', [page.getByRole('radio', { name: 'Bàn 2, trống' }), join])
  await join.click()
  await expect(page.getByText('Đang gộp Bàn 2')).toBeVisible()

  await act(page, 'Tách bill')
  await page.getByRole('checkbox', { name: /Trà sữa/ }).check()
  const split = page.getByRole('button', { name: 'Chuyển 1 phần sang bill mới' })
  await shot(page, '3-12-tach-bill', [
    page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Trà sữa' }),
    split,
  ])
  await split.click()
  const bills = page.getByRole('group', { name: 'Các bill' })
  await expect(bills).toBeVisible()
  await shot(page, '3-13-nhieu-bill', [
    bills,
    page.getByText('Đang gộp Bàn 2'),
    page.getByRole('button', { name: /^Thu / }),
    page.getByRole('button', { name: 'Việc khác với bill' }),
  ])
  await act(page, 'Tách Bàn 2')
  await shot(page, '3-14-tach-ban', [
    page.getByRole('group', { name: 'Bill mang theo' }),
    page.getByRole('dialog').getByRole('button', { name: 'Tách Bàn 2' }),
  ])
  await page.keyboard.press('Escape')

  await shop.api('PUT', `${shop.at}/shifts/${crypto.randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 0,
  })
  await page.getByRole('button', { name: 'Đã ra món Trà sữa' }).click()
  await page.getByRole('button', { name: /^Thu / }).click()
  await page.getByRole('button', { name: /^Đã nhận/ }).click()
  const closed = page.getByRole('link', { name: 'Bill 2 đã đóng' })
  await expect(closed).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await shot(page, '3-15-dong-bill', [closed])
})
