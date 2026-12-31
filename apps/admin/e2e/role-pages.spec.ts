import { randomUUID } from 'node:crypto'
import { HOLDERS, type Right } from '../src/session/rights'
import { expect, hire, menuPaths, openForSale, type Shop, signIn, test } from './support'

const JOBS = ['MANAGER', 'CASHIER', 'WAITER', 'KITCHEN', 'WAREHOUSE'] as const
type Job = (typeof JOBS)[number]
const ALL = Object.keys(HOLDERS) as Right[]
/** Việc cần có ca: tắt thu tiền thì máy chủ tắt theo, nên giữ một mình thì không được. */
const NEEDS_SHIFT: Right[] = [
  'COUNTER',
  'RETURN',
  'CASH_MOVE',
  'CREDIT',
  'DEBT',
  'DEPOSIT',
  'CHANNEL_IMPORT',
]
const keeps = (right: Right): Right[] => [
  right,
  ...(NEEDS_SHIFT.includes(right) ? (['SHIFT'] as const) : []),
  ...(right === 'COUNTER' ? (['ORDER'] as const) : []),
]

async function roleOf(shop: Shop) {
  const members = await shop.api<{ userId: string; email: string }[]>('GET', '/members')
  const person = members.find((m) => m.email.startsWith('thu.ngan'))?.userId
  // Một quán có tối đa 20 vai trò riêng, nên sửa lại một vai trò thay vì tạo thêm.
  const id = randomUUID()
  let version: number | null = null
  return async (job: Job, denied: Right[]) => {
    await shop.api('PUT', `/shop-roles/${id}`, {
      name: `${job} ${id.slice(0, 8)}`,
      roles: [job],
      denied,
      active: true,
      version,
    })
    await shop.api('PUT', `/members/${person}/access`, {
      role: 'WAITER',
      shopRoleId: id,
      storeIds: [shop.store],
    })
    const roles = await shop.api<{ id: string; version: number }[]>('GET', '/shop-roles')
    version = roles.find((r) => r.id === id)?.version ?? null
  }
}

/**
 * Tiêu chí 21 của docs/specs/TEN-11: mục nào hiện trên menu thì vào được, dù chỉ còn đúng một việc.
 * Nghe cả lời gọi ngầm: màn hình hỏi thứ mình không có quyền thì cũng là lỗi.
 */
const SIZE = 9
const PARTS = JOBS.flatMap((job) => {
  const mine = ALL.filter((r) => HOLDERS[r].includes(job))
  return Array.from({ length: Math.ceil(mine.length / SIZE) }, (_, i) => ({
    job,
    mine,
    part: mine.slice(i * SIZE, (i + 1) * SIZE),
  }))
})
for (const { job, mine, part } of PARTS) {
  test(`${job} chỉ còn một việc, từ ${part[0]}: mục nào trên menu cũng mở được`, async ({ page }, {
    project,
  }) => {
    test.skip(project.name === 'dien-thoai', 'cùng dữ liệu, cùng đường dẫn')
    test.setTimeout(240_000)
    const shop = await openForSale('Quán Một Việc')
    await hire(shop, 'WAITER')
    await shop.seat(1)
    await shop.api('PUT', '/settings', {
      storeId: shop.store,
      changes: ['SHOW_APPOINTMENTS', 'SHOW_QUOTES'].map((name) => ({ name, value: 1 })),
    })
    const give = await roleOf(shop)
    const refused: string[] = []
    let now = ''
    page.on('response', (r) => {
      if (r.status() === 403 && r.url().includes('/api/')) {
        refused.push(`${now}: ${r.request().method()} ${new URL(r.url()).pathname}`)
      }
    })
    let first = true
    for (const right of part) {
      await give(
        job,
        mine.filter((r) => !keeps(right).includes(r)),
      )
      now = right
      const home = `/shops/${shop.id}`
      if (first) await signIn(page, 'thu.ngan', home)
      else await page.goto(home)
      first = false
      const menu = page.getByRole('navigation', { name: 'Chính' })
      await expect(menu.getByRole('link').first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      const links = await menuPaths(page)
      for (const path of links) {
        now = `${right} ở ${path.split('/').at(-1)}`
        // Tải lại hẳn: chuyển trong trang thì màn cũ còn nán lại, dễ xem nhầm.
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await page.waitForLoadState('networkidle')
        const tabs = page.locator('main nav button[aria-pressed]:visible')
        for (let i = 0; i < Math.max(1, await tabs.count()); i++) {
          if (i > 0) {
            await tabs.nth(i).click()
            await page.waitForLoadState('networkidle')
          }
          const lost = await page.getByText('Bạn không có quyền').count()
          if (lost) refused.push(`${now}, phần ${i + 1}: cả trang`)
        }
      }
    }
    expect([...new Set(refused)]).toEqual([])
  })
}

/** Tiêu chí 20: không để lại ca bỏ lửng. */
test('đang giữ ca mà bị tắt thu tiền: vẫn đóng được ca, không mở ca mới', async ({ page }) => {
  const shop = await openForSale('Quán Đang Giữ Ca')
  const cashier = await hire(shop, 'CASHIER')
  await cashier('PUT', `/stores/${shop.store}/shifts/${randomUUID()}`, {
    drawerId: shop.drawer,
    openingCash: 500_000,
  })
  const give = await roleOf(shop)
  await give('CASHIER', ['SHIFT'])
  await signIn(page, 'thu.ngan', `/shops/${shop.id}/shifts?store=${shop.store}`)
  await page.getByRole('button', { name: 'Đóng ca' }).click()
  await page.getByLabel('Tiền đếm được').fill('500000')
  await page.getByRole('button', { name: /Đã đếm 500\.000/ }).click()
  await expect(page.getByText('Ca vừa đóng')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mở ca' })).toHaveCount(0)
})
