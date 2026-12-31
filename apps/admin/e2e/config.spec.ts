import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { PLACES } from '../src/session/places'
import {
  act,
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  hire,
  openForSale,
  openShop,
  signIn,
  test,
} from './support'

type Level = { name: string; shop: number | null; stores: { storeId: string; value: number }[] }
type Entry = { action: string }

/** Tab phải đang mở, theo `view`. Sắp xếp bàn là một chế độ, không có tab. */
const TABS: Record<string, string> = {
  prices: 'Giá theo lịch',
  groups: 'Giá theo nhóm',
  templates: 'Mẫu in',
  rights: 'Phân quyền',
  options: 'Tùy chọn',
}
const dialog = (page: Page, name?: string | RegExp) =>
  page.getByRole('dialog', name ? { name } : {})
const levels = async (shop: Awaited<ReturnType<typeof openShop>>, storeId: string | null) => {
  const all = await shop.api<Level[]>('GET', '/settings')
  return (name: string) => {
    const level = all.find((l) => l.name === name)
    return storeId === null
      ? level?.shop
      : (level?.stores.find((s) => s.storeId === storeId)?.value ?? null)
  }
}
const setLevel = (
  shop: Awaited<ReturnType<typeof openShop>>,
  storeId: string | null,
  name: string,
  value: number | null,
) => shop.api('PUT', '/settings', { storeId, changes: [{ name, value }] })

test('đi hết danh mục: dòng nào cũng mở đúng màn, đúng phần', async ({ page }) => {
  test.slow()
  const shop = await openForSale('Quán Danh Mục')
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  const find = page.getByLabel('Tìm thiết lập')
  for (const { key, label, to, search } of PLACES) {
    await find.fill(label)
    await page
      .getByRole('region', { name: 'Ở màn khác' })
      .getByRole('button', { name: new RegExp(`^${label}(?! .*${label})`) })
      .first()
      .click()
    await expect(page, key).toHaveURL((url) => url.pathname === to.replace('$tenantId', shop.id), {
      timeout: 10_000,
    })
    for (const [name, value] of Object.entries(search)) {
      expect(new URL(page.url()).searchParams.get(name), key).toBe(String(value))
    }
    // Phần công thức và phiếu cài trang đặt hàng phải mở sẵn; hộp che phần còn lại.
    if (search.part || search.setup) await expect(dialog(page), key).toBeVisible()
    else {
      await expect(page.getByRole('heading', { level: 1 }), key).toBeVisible()
      const tab = TABS[search.view ?? '']
      if (tab) await expect(page.getByRole('button', { name: tab, pressed: true })).toBeVisible()
    }
    await expect(page.getByText(/Chưa tải được|Không tìm thấy trang/), key).toHaveCount(0)
    await page.goBack()
    await expect(find).toBeVisible()
  }
})

test('tìm nhanh, đã chỉnh, rời màn khi còn dở', async ({ page }) => {
  const shop = await openForSale('Quán Tìm Mức')
  await setLevel(shop, null, 'WEB_ORDER_WAITS', 20)
  // Đặt riêng nhưng đúng mặc định: không tính là đã chỉnh.
  await setLevel(shop, null, 'QR_ROUNDS', 5)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/today`)
  await page.getByRole('button', { name: /^Tìm/ }).first().click()
  const quick = page.getByLabel('Tìm mục, đơn, bàn, thiết lập')
  await expect(page.getByText('Đi tới', { exact: true })).toBeVisible()
  await expect(dialog(page).getByText('Thiết lập', { exact: true })).toHaveCount(1)
  await quick.fill('don cho nhan')
  await page.getByRole('option', { name: /^Đơn chờ nhận hết hạn sau/ }).click()
  await expect(page).toHaveURL(/settings\?part=web/)
  await expect(page.getByLabel('Đơn chờ nhận hết hạn sau')).toHaveValue('20')

  const chip = page.getByRole('button', { name: /^Đã chỉnh/ })
  await expect(chip).toHaveText(/1$/)
  await chip.click()
  await expect(page.getByLabel('Đơn chờ nhận hết hạn sau')).toBeVisible()
  await expect(page.getByLabel('Khách hẹn trước tối đa')).toHaveCount(0)
  await expectAccessible(page)

  await page.getByLabel('Đơn chờ nhận hết hạn sau').fill('25')
  await page.getByLabel('Tìm thiết lập').fill('mau in')
  await page.getByRole('button', { name: /^Mẫu in/ }).click()
  await page
    .getByRole('alertdialog', { name: 'Bỏ 1 thay đổi chưa lưu?' })
    .getByRole('button', { name: 'Ở lại' })
    .click()
  await expect(page).toHaveURL(/settings/)
})

test('quản lý bị bớt việc thì không thấy dòng, không có trợ lý và lịch sử', async ({ page }) => {
  const shop = await openForSale('Quán Bớt Việc')
  await hire(shop, 'MANAGER')
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/settings?view=history`)
  await expect(page.getByRole('heading', { level: 1, name: 'Thiết lập' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Trợ lý' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Việc khác' })).toHaveCount(0)
  await page.getByLabel('Tìm thiết lập').fill('mẫu in')
  await expect(page.getByRole('button', { name: /^Mẫu in/ })).toBeVisible()
  await page.getByLabel('Tìm thiết lập').fill('logo')
  await expect(page.getByText('Không có thiết lập nào khớp.')).toBeVisible()
})

test('trợ lý: xem trước, bỏ chọn, áp dụng, chạy lại không đổi gì', async ({ page }) => {
  const shop = await openForSale('Quán Hỏi Đáp')
  const second = randomUUID()
  await shop.api('PUT', `/stores/${second}`, { name: 'Chi nhánh 2' })
  await setLevel(shop, second, 'SHOW_CHANNELS', 1)
  const writes: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/v1/') && r.method() !== 'GET') writes.push(r.url())
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  const answer = async () => {
    await page.getByRole('button', { name: 'Trợ lý' }).click()
    await page.getByRole('radio', { name: '1–3 người' }).check()
    await page.getByRole('radio', { name: 'Trang web riêng' }).check()
    await page.getByRole('radio', { name: '02:00' }).check()
    await page.getByRole('button', { name: 'Xem thay đổi' }).click()
  }
  await answer()
  await expect(dialog(page).getByText('Giữ mức riêng: Chi nhánh 2')).toBeVisible()
  await dialog(page)
    .getByRole('checkbox', { name: /^Khoản chi khỏi chờ duyệt/ })
    .click()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  expect(writes).toEqual([])

  // Mạng đứt ở lệnh thứ hai: nói rõ phần nào xong, bấm lại chỉ gửi phần còn thiếu.
  await page.route('**/api/v1/settings', (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.fallback(),
  )
  await page.getByRole('button', { name: /^Áp dụng \d+ mức/ }).click()
  await expect(dialog(page).getByText(/Đã áp: giờ chốt ngày\. Chưa áp: \d+ mức/)).toBeVisible()
  await page.unroute('**/api/v1/settings')
  const before = writes.filter((u) => u.includes('day-close')).length
  await page.getByRole('button', { name: /^Áp dụng \d+ mức/ }).click()
  await expect(page.getByText(/^Đã áp dụng \d+ mức$/)).toBeVisible()
  expect(writes.filter((u) => u.includes('day-close'))).toHaveLength(before)

  const shared = await levels(shop, null)
  expect([shared('SHOW_KITCHEN'), shared('SHOW_CHANNELS'), shared('PETTY_CASH')]).toEqual([
    0,
    0,
    null,
  ])
  expect((await levels(shop, second))('SHOW_CHANNELS')).toBe(1)

  const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
  const audit = () => shop.api<{ entries: Entry[] }>('GET', `/audit-entries?from=${day}&to=${day}`)
  const lines = (await audit()).entries.length
  await answer()
  // Chi vặt lần trước bỏ chọn nên vẫn còn; bỏ tiếp thì không còn gì để áp.
  await expect(dialog(page).getByRole('checkbox')).toHaveCount(1)
  await dialog(page).getByRole('checkbox').click()
  await dialog(page).getByRole('button', { name: 'Đóng', exact: true }).last().click()
  await expect(dialog(page)).toHaveCount(0)
  expect((await audit()).entries).toHaveLength(lines)
})

test('bán lẻ: trợ lý không hỏi bàn, bếp', async ({ page }) => {
  const shop = await openShop('Tiệm Hỏi Đáp')
  await shop.api('PUT', '/trade', { trade: 'RETAIL', line: 'FASHION' })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  await page.getByRole('button', { name: 'Trợ lý' }).click()
  await expect(dialog(page).getByRole('group')).toHaveCount(2)
  await expect(dialog(page)).not.toContainText(/(?<!\p{L})(bàn|món|quán|bếp)(?!\p{L})/iu)
})

test('việc cần làm: tự đánh dấu, ẩn được, bán xong thì hết', async ({ page }) => {
  const shop = await openShop('Quán Vừa Mở', true)
  await signIn(page, 'chu.quan', `/shops/${shop.id}/today`)
  const list = page.getByRole('region', { name: 'Việc cần làm' })
  await expect(list.getByRole('link')).toHaveCount(5)
  await expect(list.getByRole('link', { name: /đã xong/ })).toHaveCount(0)
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await list.getByRole('link', { name: /^Thêm bàn/ }).click()
  await expect(page).toHaveURL(/tables\?.*view=arrange/)

  await shop.api('PUT', `/stores/${shop.store}/tables/${randomUUID()}`, {
    area: 'Tầng trệt',
    name: 'Bàn 1',
    position: 1,
    active: true,
  })
  await page.goto(`/shops/${shop.id}/today`)
  await expect(list.getByRole('link', { name: /^Thêm bàn.*đã xong/ })).toBeVisible()
  await list.getByRole('button', { name: 'Việc khác với danh sách này' }).click()
  await page.getByRole('menuitem', { name: 'Ẩn trên máy này' }).click()
  await expect(list).toHaveCount(0)
})

test('lịch sử: xem, trả về, có người vừa đổi thì phải xem lại', async ({ page }) => {
  const shop = await openForSale('Quán Đổi Ý')
  await shop.api('PUT', '/settings', {
    storeId: null,
    changes: [
      { name: 'WEB_ORDER_WAITS', value: 20 },
      { name: 'QR_ROUNDS', value: 9 },
    ],
  })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings`)
  await act(page, 'Lịch sử')
  const open = () =>
    page
      .getByRole('button', { name: 'Mức nghiệp vụ', exact: true })
      .filter({ visible: true })
      .first()
      .click()
  await open()
  await expect(dialog(page).getByRole('listitem')).toHaveCount(2)
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Trả về bản trước' }).click()
  await dialog(page)
    .getByRole('checkbox', { name: /Mỗi bàn|lượt/i })
    .first()
    .click()

  // Trong lúc đó có người lưu tiếp: không trả về theo số đã cũ.
  await setLevel(shop, null, 'WEB_ORDER_WAITS', 40)
  await dialog(page).getByRole('button', { name: 'Trả về 1 mức' }).click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  expect((await levels(shop, null))('WEB_ORDER_WAITS')).toBe(40)
  await expect(dialog(page).getByText('40 phút')).toBeVisible()
  await expectNoSidewaysScroll(page)
  await dialog(page).getByRole('button', { name: 'Trả về 1 mức' }).click()
  await expect(page.getByText('Đã trả về: Mức nghiệp vụ')).toBeVisible()
  const now = await levels(shop, null)
  expect([now('WEB_ORDER_WAITS'), now('QR_ROUNDS')]).toEqual([null, 9])
  await expect(page.getByText('Trả về', { exact: true }).filter({ visible: true })).toHaveCount(1)
  await page.goto(`/shops/${shop.id}/audit`)
  await expect(
    page.getByRole('button', { name: /^Trả thiết lập về bản trước/ }).filter({ visible: true }),
  ).toBeVisible()
})

test('cửa hàng mới: chép thiết lập, rồi trả về một phần', async ({ page }) => {
  const shop = await openForSale('Quán Mở Thêm')
  await setLevel(shop, shop.store, 'WEB_ORDER_WAITS', 45)
  await shop.api('PUT', `${shop.at}/service-charge`, { percent: 5 })
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  await act(page, 'Thêm cửa hàng')
  await dialog(page).getByLabel('Tên cửa hàng').fill('Chi nhánh Thủ Đức')
  await dialog(page)
    .getByRole('button', { name: /^(Lưu|Thêm)/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Chép thiết lập' }).click()
  const sheet = dialog(page, 'Chép sang cửa hàng khác')
  await expect(sheet.getByRole('checkbox', { name: 'Chi nhánh Thủ Đức' })).toBeChecked()
  await sheet.getByRole('button', { name: 'Xem trước' }).click()
  await expect(sheet.getByText('45 phút')).toBeVisible()
  await expect(sheet.getByText('1 bàn')).toBeVisible()
  await expectAccessible(page)
  await expectNoSidewaysScroll(page)
  await sheet.getByRole('button', { name: 'Chép sang 1 cửa hàng' }).click()
  await expect(page.getByText('Đã chép sang 1 cửa hàng')).toBeVisible()

  const stores = await shop.api<{ id: string; name: string }[]>('GET', '/stores')
  const added = stores.find((s) => s.name === 'Chi nhánh Thủ Đức')?.id ?? ''
  const charge = () => shop.api<{ percent: number }>('GET', `/stores/${added}/service-charge`)
  expect((await levels(shop, added))('WEB_ORDER_WAITS')).toBe(45)
  expect((await charge()).percent).toBe(5)

  await page.goto(`/shops/${shop.id}/settings?view=history&store=${added}`)
  await page
    .getByRole('button', { name: 'Phí dịch vụ', exact: true })
    .filter({ visible: true })
    .click()
  await page.getByRole('button', { name: 'Trả về bản trước' }).click()
  await dialog(page).getByRole('button', { name: 'Trả về', exact: true }).click()
  await expect(page.getByText('Đã trả về: Phí dịch vụ')).toBeVisible()
  expect((await charge()).percent).toBe(0)
  expect((await levels(shop, added))('WEB_ORDER_WAITS')).toBe(45)

  // Bàn hai nơi đã khác nhau thì khóa phần đó, bỏ ra thì phần còn lại vẫn chép được.
  await shop.api('PUT', `/stores/${added}/tables/${randomUUID()}`, {
    area: 'Sân',
    name: 'Bàn 9',
    position: 9,
    active: true,
  })
  await page.goto(`/shops/${shop.id}/settings?store=${shop.store}`)
  await act(page, 'Chép sang cửa hàng khác')
  await sheet.getByRole('button', { name: 'Xem trước' }).click()
  await expect(sheet.getByText('Nơi nhận đã có bàn, nên không chép bàn được.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Chép sang 1 cửa hàng' }).click()
  await expect(sheet.getByText('Bỏ phần chưa chép được rồi bấm lại')).toBeVisible()
  await sheet.getByRole('button', { name: 'Bỏ phần này' }).click()
  await expect(sheet.getByText('Nơi nhận đã có bàn, nên không chép bàn được.')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Chép sang 1 cửa hàng' }).click()
  await expect(page.getByText('Đã chép sang 1 cửa hàng')).toBeVisible()
  expect((await charge()).percent).toBe(5)
})
