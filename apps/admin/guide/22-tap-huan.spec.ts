import { expect, signIn, test } from '../e2e/support'
import { sampleShop, shot } from './shots'

test('tập huấn', async ({ page }) => {
  const shop = await sampleShop()
  await signIn(page, 'chu.quan', `/shops/${shop.id}/stores`)
  const create = page.getByRole('button', { name: 'Tạo chỗ tập' })
  await create.scrollIntoViewIfNeeded()
  await shot(page, '22-1-tao-cho-tap', [create])
  await create.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo chỗ tập' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const enter = page.getByRole('link', { name: 'Vào tập' })
  await enter.scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Việc với chỗ tập huấn' }).click()
  await shot(page, '22-2-lam-moi-dung', [
    enter,
    page.getByRole('menuitem', { name: 'Làm mới' }),
    page.getByRole('menuitem', { name: 'Dừng tập huấn' }),
  ])
  await page.keyboard.press('Escape')
  await enter.click()
  const bar = page.getByText(/^Đang tập huấn tới/)
  await expect(bar).toBeVisible()
  await page.goto(`${page.url().replace(/\/shops\/([^/]+).*/, '/shops/$1/counter')}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Quầy' })).toBeVisible()
  await shot(page, '22-3-dang-tap', [bar])
})
