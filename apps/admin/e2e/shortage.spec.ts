import { randomUUID } from 'node:crypto'
import {
  expect,
  expectAccessible,
  openForSale,
  openWebShop,
  signIn,
  skipPaying,
  test,
} from './support'

test('hết theo kho: khách không đặt được, nhân viên vẫn bán, nhập hàng thì có lại', async ({
  page,
  browser,
}) => {
  const shop = await openForSale('Quán Hết Bò')
  const beef = randomUUID()
  await shop.api('PUT', `/stock-items/${beef}`, {
    name: 'Thịt bò',
    unit: 'g',
    lowAt: 0,
    active: true,
  })
  const { items } = await shop.api<{ items: { id: string }[] }>('GET', '/menu')
  await shop.api('PUT', `/recipes/${items[0]?.id}`, {
    target: 'ITEM',
    version: 0,
    otherCost: 0,
    lines: [{ stockItemId: beef, quantity: 100 }],
  })
  const receive = (quantity: number) =>
    shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
      kind: 'RECEIPT',
      lines: [{ stockItemId: beef, quantity }],
    })
  await receive(50)

  await signIn(page, 'chu.quan', `/shops/${shop.id}/settings?part=stock`)
  await page.getByRole('switch', { name: 'Hết trong kho thì khách không đặt được' }).click()
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByRole('button', { name: 'Lưu thiết lập' })).toHaveCount(0)

  const { code } = await openWebShop(shop)
  const guest = await (
    await browser.newContext({ viewport: { width: 360, height: 740 } })
  ).newPage()
  await guest.goto(`http://localhost:5174/#shop=${code}`)
  await expect(guest.getByText('Nước rửa chén').first()).toBeVisible()
  await expect(guest.getByRole('button', { name: 'Thêm Nước rửa chén' })).toHaveCount(0)
  await expectAccessible(guest)

  await page.goto(`/shops/${shop.id}/menu?store=${shop.store}`)
  await expect(page.getByText('Kho báo hết với khách')).toBeVisible()
  await page.goto(`/shops/${shop.id}/takeaway?store=${shop.store}`)
  const soap = page.getByRole('button', { name: /Nước rửa chén/ }).first()
  await expect(soap).toContainText('Kho báo hết')
  await expectAccessible(page)
  await soap.click()
  await page
    .getByRole('button', { name: /^(Thêm|Lưu đơn) \d+ hàng/ })
    .last()
    .click()
  await skipPaying(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mang đi 1')

  await receive(5_000)
  await guest.reload()
  await expect(guest.getByRole('button', { name: /Thêm Nước rửa chén/ })).toBeVisible()
  await guest.context().close()
})
