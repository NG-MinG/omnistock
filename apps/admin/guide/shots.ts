import { randomUUID } from 'node:crypto'
import type { Browser, Locator, Page } from '@playwright/test'
import { openForSale } from '../e2e/support'

const FOLDER = '../../docs/huong-dan/anh'

/** Chụp màn hình, khoanh và đánh số các chỗ cần chú ý theo thứ tự truyền vào. */
export async function shot(page: Page, name: string, marks: Locator[] = []) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) => a.effect?.getComputedTiming().iterations === Infinity || a.playState !== 'running',
      ),
  )
  await marks[0]?.scrollIntoViewIfNeeded()
  // Nội dung vừa tải về có thể làm hộp thoại đổi cao: đo tới khi hai lần liền giống nhau.
  let boxes = await measure(name, marks)
  for (let before = ''; before !== JSON.stringify(boxes); boxes = await measure(name, marks)) {
    before = JSON.stringify(boxes)
    await page.waitForTimeout(100)
  }
  // Đặt kiểu qua CSSOM vì CSP cấm thuộc tính style trong HTML.
  await page.evaluate((all) => {
    const layer = document.createElement('div')
    layer.id = 'chi-dan'
    for (const [i, b] of all.entries()) {
      const frame = document.createElement('div')
      Object.assign(frame.style, {
        position: 'fixed',
        zIndex: '2147483646',
        pointerEvents: 'none',
        left: `${b.x - 4}px`,
        top: `${b.y - 4}px`,
        width: `${b.width + 8}px`,
        height: `${b.height + 8}px`,
        border: '3px solid #d4213d',
        borderRadius: '8px',
        boxSizing: 'border-box',
      })
      const badge = document.createElement('div')
      badge.textContent = String(i + 1)
      Object.assign(badge.style, {
        position: 'fixed',
        zIndex: '2147483647',
        pointerEvents: 'none',
        left: `${Math.min(innerWidth - 28, b.x + b.width - 10)}px`,
        top: `${Math.max(2, b.y - 16)}px`,
        width: '26px',
        height: '26px',
        borderRadius: '13px',
        background: '#d4213d',
        color: '#fff',
        font: 'bold 15px/26px sans-serif',
        textAlign: 'center',
      })
      layer.append(frame, badge)
    }
    // Hộp thoại nằm ở lớp trên cùng của trình duyệt nên khung phải nằm trong nó.
    const host = document.querySelector('dialog[open]') ?? document.body
    host.append(layer)
  }, boxes)
  await page.screenshot({ animations: 'disabled', path: `${FOLDER}/${name}.png` })
  await page.evaluate(() => document.getElementById('chi-dan')?.remove())
}

/** Chỉ tờ phiếu, có lề như giấy thật. Phiếu phải đang nằm trong hộp in. */
export async function slipShot(page: Page, name: string) {
  const slip = page.locator('.slip-room .slip')
  await slip.evaluate((el) => {
    if (el.matches('.slip-A4, .slip-A5')) (el as HTMLElement).style.padding = '10mm'
  })
  await slip.screenshot({ animations: 'disabled', path: `${FOLDER}/${name}.png` })
}

/** Quán mẫu có thực đơn giống thật để ảnh dễ hiểu. */
export async function sampleShop() {
  const shop = await openForSale('Quán Bà Lan')
  const { categories } = await shop.api<{ categories: { id: string; version: number }[] }>(
    'GET',
    '/menu',
  )
  const main = categories[0]
  await shop.api('PUT', `/menu/categories/${main?.id}`, {
    name: 'Món chính',
    position: 1,
    active: true,
    version: main?.version,
  })
  const [drinks, size] = [randomUUID(), randomUUID()]
  await shop.api('PUT', `/menu/categories/${drinks}`, {
    name: 'Đồ uống',
    position: 2,
    active: true,
  })
  await shop.api('PUT', `/menu/option-groups/${size}`, {
    name: 'Cỡ ly',
    minSelect: 1,
    maxSelect: 1,
    options: [
      { id: randomUUID(), name: 'Vừa', price: 0 },
      { id: randomUUID(), name: 'Lớn', price: 10_000 },
    ],
  })
  const add = (name: string, price: number, categoryId: string, optionGroupIds: string[] = []) => {
    const id = randomUUID()
    const body = { categoryId, name, price, position: 1, active: true, optionGroupIds }
    return shop.api('PUT', `/menu/items/${id}`, body)
  }
  await add('Bún chả', 45_000, main?.id ?? '')
  await add('Trà sữa', 35_000, drinks, [size])
  await add('Bia Hà Nội', 20_000, drinks)
  for (const [i, name] of ['Bàn 2', 'Bàn 3', 'Bàn 4'].entries()) {
    await shop.api('PUT', `${shop.at}/tables/${randomUUID()}`, {
      area: 'Tầng trệt',
      name,
      position: i + 2,
      active: true,
    })
  }
  return shop
}

export const phonePage = async (browser: Browser, baseURL = 'http://localhost:5173') =>
  (
    await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 780 },
      deviceScaleFactor: 1.5,
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    })
  ).newPage()

async function measure(name: string, marks: Locator[]) {
  const boxes = []
  for (const mark of marks) {
    const box = await mark.boundingBox()
    if (!box) throw new Error(`${name}: không thấy ${mark}`)
    boxes.push(box)
  }
  return boxes
}
