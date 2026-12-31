import { randomUUID } from 'node:crypto'
import { expect, expectAccessible, openForSale, signIn, test } from './support'

test('hết theo kho: khách không gọi được, nhân viên vẫn bán, nhập hàng thì có lại', async ({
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
  await page.getByRole('switch', { name: 'Hết trong kho thì khách không gọi được' }).click()
  await page.getByRole('button', { name: 'Lưu thiết lập' }).click()
  await expect(page.getByRole('button', { name: 'Lưu thiết lập' })).toHaveCount(0)

  const { code } = await shop.api<{ code: string }>(
    'PUT',
    `${shop.at}/tables/${shop.table}/qr-code`,
    {},
  )
  const guest = await (
    await browser.newContext({ viewport: { width: 360, height: 740 } })
  ).newPage()
  await guest.goto(`http://localhost:5174/#${code}`)
  await expect(guest.getByText('Phở bò').first()).toBeVisible()
  await expect(guest.getByRole('button', { name: 'Thêm Phở bò' })).toHaveCount(0)
  await expectAccessible(guest)

  await page.goto(`/shops/${shop.id}/menu?store=${shop.store}`)
  await expect(page.getByText('Kho báo hết với khách')).toBeVisible()
  await page.goto(`/shops/${shop.id}/tables`)
  await page.getByRole('button', { name: /^Bàn 1/ }).click()
  const pho = page.getByRole('button', { name: /Phở bò/ }).first()
  await expect(pho).toContainText('Kho báo hết')
  await expectAccessible(page)
  await pho.click()
  await page
    .getByRole('button', { name: /Gửi bếp/ })
    .last()
    .click()
  await expect(page.getByRole('heading', { name: 'Đã gửi bếp', exact: true })).toBeVisible()

  await receive(5_000)
  await guest.reload()
  await expect(guest.getByRole('button', { name: /Thêm Phở bò/ })).toBeVisible()
  await guest.context().close()
})
