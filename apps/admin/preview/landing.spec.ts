import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { MyTenantRole, MyTenantTrade } from '../src/api/generated/api'
import * as fixtures from './fixtures'
import { standIn } from './server'

/**
 * Chụp phần mềm thật cho mục "Đã có gì" của trang giới thiệu: `LANDING=1 make preview` với `-g landing`.
 * Dữ liệu mẫu của preview cố ý dài và xấu để thử lỗi; ở đây đổi sang tên thường gặp, số liệu giữ nguyên.
 */
const TO = '../landing/src/scenes/app'
const PLAIN: [RegExp, string][] = [
  [/Lẩu thái hải sản chua cay cỡ đại \(5–6 người\) kèm bún, rau, đậu hũ/g, 'Lẩu hải sản bàn tiệc'],
  [/Áo thun cotton cổ tròn in logo Bún bò Huế Cô Ba phiên bản kỷ niệm/g, 'Áo thun cotton'],
  [/Bún bò Huế Cô Ba Nguyễn Thị Minh Khai/g, 'Quán Cô Ba'],
  [/Chi nhánh Nguyễn Thị Minh Khai/g, 'Chi nhánh 1'],
  [/nguyenthiphuonganh\.quanlychinhanh2/g, 'hoa'],
  [/Nguyễn Thị Phương Anh \(phuonganh@congtytnhhthuongmai\.com\.vn\)/g, 'hoa'],
  [/Chị Nguyễn Thị Ngọc Phương Thảo, công ty bên cạnh(, phòng kế toán)?/g, 'Chị Thảo'],
  [/Nhà xưởng Nguyễn Hoàng Bình Chánh lô B12/g, 'Hội nghị khách hàng'],
  [/Công ty TNHH Xây dựng Thương mại Nguyễn Hoàng Minh/g, 'Anh Minh văn phòng'],
]

function tidy(value: unknown, seen = new Set<unknown>()) {
  if (typeof value !== 'object' || value === null || seen.has(value)) return
  seen.add(value)
  for (const [key, inner] of Object.entries(value)) {
    if (typeof inner === 'string') {
      const plain = PLAIN.reduce((text, [from, to]) => text.replace(from, to), inner)
      if (plain !== inner) (value as Record<string, unknown>)[key] = plain
    } else tidy(inner, seen)
  }
}

const SHOTS: Record<string, [string, MyTenantRole, MyTenantTrade]> = {
  ban: ['tables/p1?view=add-items', 'WAITER', 'FOOD'],
  duyet: ['approvals', 'OWNER', 'FOOD'],
  giao: ['quotes/b1', 'OWNER', 'RETAIL'],
  'dong-ca': ['shifts', 'CASHIER', 'FOOD'],
  'canh-bao': ['alerts', 'OWNER', 'FOOD'],
}

test.skip(!process.env.LANDING, 'chỉ chạy khi cần chụp lại cho trang giới thiệu')

for (const [size, viewport] of Object.entries({
  wide: { width: 1160, height: 760 },
  tall: { width: 390, height: 560 },
})) {
  test.describe(`landing ${size}`, () => {
    test.use({ viewport, deviceScaleFactor: 2 })
    for (const [name, [path, role, trade]] of Object.entries(SHOTS)) {
      test(name, async ({ page }) => {
        for (const part of Object.values(fixtures)) tidy(part)
        await standIn(page, role, false, trade)
        // Gói còn hạn dài thì đầu trang không có dải nhắc gia hạn.
        await page.route(/v1\/plan$/, (route) =>
          route.fulfill({ json: { ...fixtures.plan, state: 'ACTIVE', endsOn: '2027-12-24' } }),
        )
        await page.route(/me\/tenants$/, (route) =>
          route.fulfill({
            json: fixtures.tenant(role).map((t) => ({
              ...t,
              trade,
              dayClosesAt: 4,
              name: trade === 'FOOD' ? 'Quán Cô Ba' : 'Tạp hóa Cô Ba',
            })),
          }),
        )
        await page.goto(`/shops/q1/${path}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        if (name === 'ban') {
          await page.getByRole('button', { name: /^Bún bò Huế 55/ }).click()
          await page.getByRole('button', { name: /^Bún bò Huế 55/ }).click()
          await page.getByRole('button', { name: /^Bún bò đặc biệt/ }).click()
        }
        if (name === 'dong-ca') {
          await page.getByRole('button', { name: 'Đóng ca' }).click()
          await page.getByLabel('Tiền đếm được').fill('4150000')
        }
        await page.evaluate(() => scrollTo(0, 0))
        await page.waitForTimeout(400)
        mkdirSync(TO, { recursive: true })
        await page.screenshot({ animations: 'disabled', path: `${TO}/${name}-${size}.png` })
      })
    }
  })
}
