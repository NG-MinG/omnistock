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

/** Cửa hàng mẫu có danh sách hàng giống thật để ảnh dễ hiểu. */
export async function sampleShop() {
  const shop = await openForSale('Tạp hóa Bà Lan')
  const { categories } = await shop.api<{ categories: { id: string; version: number }[] }>(
    'GET',
    '/menu',
  )
  const main = categories[0]
  await shop.api('PUT', `/menu/categories/${main?.id}`, {
    name: 'Gia dụng',
    position: 1,
    active: true,
    version: main?.version,
  })
  const drinks = randomUUID()
  await shop.api('PUT', `/menu/categories/${drinks}`, {
    name: 'Đồ uống',
    position: 2,
    active: true,
  })
  const add = async (name: string, price: number, categoryId: string, unit: string) => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/items/${id}`, {
      categoryId,
      name,
      price,
      position: 1,
      active: true,
      optionGroupIds: [],
      goods: { unit, barcodes: [] },
    })
    return id
  }
  const tissue = await add('Khăn giấy hộp', 45_000, main?.id ?? '', 'hộp')
  const cups = await add('Bộ ly thủy tinh', 35_000, main?.id ?? '', 'bộ')
  const beer = await add('Bia Hà Nội', 20_000, drinks, 'lon')
  /** Trang web chặn đặt quá tồn nên phải có hàng trong kho trước. */
  const receive = (...lines: [string, number][]) =>
    shop.api('PUT', `${shop.at}/stock-documents/${randomUUID()}`, {
      kind: 'RECEIPT',
      lines: lines.map(([stockItemId, quantity]) => ({ stockItemId, quantity })),
    })
  /** Giỏ quà bán theo combo, để chỉ chỗ khai thêm túi, giấy gói. */
  const addGift = async () => {
    const id = randomUUID()
    await shop.api('PUT', `/menu/items/${id}`, {
      categoryId: main?.id,
      name: 'Giỏ quà gia đình',
      price: 130_000,
      position: 9,
      active: true,
      optionGroupIds: [],
      parts: [
        { itemId: shop.soap, quantity: 1 },
        { itemId: tissue, quantity: 1 },
      ],
    })
    return id
  }
  /** Hàng hóa tự có vật tư cùng mã trong kho; ở đây chỉ đặt mức nhắc và hạn dùng. */
  const setStock = async (id: string, more: { lowAt?: number; tracksExpiry?: boolean }) => {
    const all = await shop.api<{ id: string; name: string; unit: string; version: number }[]>(
      'GET',
      `${shop.at}/stock`,
    )
    const now = all.find((i) => i.id === id)
    await shop.api('PUT', `/stock-items/${id}`, {
      name: now?.name,
      unit: now?.unit,
      version: now?.version,
      lowAt: 0,
      active: true,
      ...more,
    })
  }
  return { ...shop, tissue, cups, beer, addGift, setStock, receive }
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
