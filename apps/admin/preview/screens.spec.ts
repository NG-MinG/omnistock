import { expect, type Page, test } from '@playwright/test'
import { shopeeRows, xlsxOf } from '../e2e/market-files'
import {
  act,
  expectAccessible,
  expectNoSidewaysScroll,
  holdPrint,
  printSlip,
  scan,
} from '../e2e/support'
import type {
  ChannelImportPreviewRequest,
  ChannelImportRequest,
  MyTenantRole,
  Preview,
} from '../src/api/generated/api'
import * as fixtures from './fixtures'
import { guestMenu, guestTable } from './fixtures'
import { standIn } from './server'

const SIZES = {
  'may-tinh': [1440, 900],
  'may-tinh-bang': [820, 1100],
  'dien-thoai': [390, 844],
} as const
const SCREENS: Record<string, [string, MyTenantRole?]> = {
  ban: ['tables'],
  'goi-mon': ['tables/p1?view=add-items', 'WAITER'],
  'mot-ban': ['tables/p1', 'CASHIER'],
  'ban-gop': ['tables/pgop', 'CASHIER'],
  'ban-dong-bill': ['tables/pdong', 'CASHIER'],
  'ban-tinh-gio': ['tables/pgio'],
  bep: ['kitchen', 'KITCHEN'],
  'bep-bar': ['kitchen?station=Bar', 'KITCHEN'],
  'trong-ngay': ['today'],
  duyet: ['approvals'],
  ca: ['shifts', 'CASHIER'],
  'thuc-don': ['menu?store=s1'],
  'tuy-chon-cua-hang': ['menu?store=s1&view=options'],
  'nhan-vien': ['staff'],
  'phan-quyen': ['staff?view=rights'],
  'nhat-ky': ['audit'],
  'cua-hang': ['stores'],
  'canh-bao': ['alerts'],
  'thuc-don-chung': ['menu'],
  'sap-xep-ban': ['tables?view=arrange'],
  'ma-qr': ['qr-codes'],
  'bao-tin': ['tips', 'WAITER'],
  'don-cu': ['orders/d1'],
  'don-hang': ['orders'],
  'don-hang-tim': ['orders?q=ao thun', 'CASHIER'],
  'don-hang-tim-dau': ['orders?q=', 'CASHIER'],
  'don-hang-ngay': ['orders?date=2026-12-23'],
  'don-mang-di': ['orders/m44', 'CASHIER'],
  'mang-di': ['takeaway', 'CASHIER'],
  'don-tra': ['orders/q52'],
  'don-nhap-san': ['orders/q62'],
  'don-doi': ['orders/e1', 'CASHIER'],
  'tra-hang': ['orders/q52?view=return', 'CASHIER'],
  quay: ['counter', 'CASHIER'],
  'kenh-ban': ['channels'],
  'dat-ban': ['bookings', 'CASHIER'],
  'lich-hen': ['appointments'],
  coc: ['shifts?view=deposits', 'CASHIER'],
  'don-web': ['web-orders'],
  'don-web-tai-xe': ['web-orders', 'DRIVER'],
  'kenh-doi-soat': ['channels?view=payouts'],
  'kenh-don-vi-giao': ['channels?view=couriers'],
  'kenh-gia': ['channels?view=prices'],
  'kenh-gia-rieng': ['channels?view=prices'],
  'bao-cao': ['reports?from=2026-12-17&to=2026-12-23'],
  'bao-cao-thang': ['reports?from=2026-11-24&to=2026-12-23'],
  'bao-cao-mon': ['reports?view=items'],
  'bao-cao-nguoi': ['reports?view=staff'],
  'bao-cao-ca': ['reports?view=shifts'],
  'bao-cao-lai': ['reports?view=margin'],
  'nhap-hang': ['purchasing'],
  khach: ['customers'],
  'uu-dai': ['offers'],
  'phieu-in': ['prints'],
  'phieu-in-mau': ['prints?view=templates'],
  'hoa-don': ['invoices'],
  'hoa-don-da-ghi': ['invoices?view=recorded'],
  'hoa-don-thieu': ['invoices?view=missing'],
  'thiet-lap-hoa-don': ['settings?part=invoices'],
  'thiet-lap': ['settings'],
  'thiet-lap-qr': ['settings?part=qr'],
  'thiet-lap-tien': ['settings?part=money&store=s1'],
  'thiet-lap-canh-bao': ['settings?part=alerts'],
  'thiet-lap-quyen': ['settings?part=staff'],
  'thiet-lap-ly-do': ['settings?part=reasons'],
  'thiet-lap-lich-su': ['settings?view=history'],
  'thiet-lap-xem': ['settings?part=web', 'MANAGER'],
  'uu-dai-diem': ['offers?view=points'],
  'gia-lich': ['offers?view=prices'],
  'gia-nhom': ['offers?view=groups'],
  'nhap-hang-don': ['purchasing?view=purchase-orders'],
  'nhap-hang-phieu': ['purchasing?view=receipts'],
  kho: ['stock'],
  'kho-thu-kho': ['stock', 'WAREHOUSE'],
  'kho-xuat': ['stock?view=movements'],
  'kho-nguoi': ['stock?view=movements'],
  'kho-phieu': ['stock?view=documents'],
  'doanh-thu-nam': ['reports/year'],
  'kho-chuyen': ['stock?view=transfers'],
  'kho-han': ['stock?view=expiry'],
  'kho-han-thu-kho': ['stock?view=expiry', 'WAREHOUSE'],
  'kho-dinh-luong': ['stock?view=recipes'],
}

for (const [size, [width, height]] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use({ viewport: { width, height } })
    for (const [name, [path, role]] of Object.entries(SCREENS)) {
      test(name, async ({ page }) => {
        await standIn(page, role)
        await page.goto(`/shops/q1/${path}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.getByText('Chưa tải được')).toHaveCount(0)
        // Vai trò không có màn này, hay tên phần viết sai, thì trang tự chuyển đi chỗ khác.
        const { pathname, search } = new URL(page.url())
        const asked = new URL(`/shops/q1/${path}`, page.url())
        expect(pathname).toBe(asked.pathname)
        for (const [key, value] of asked.searchParams) {
          expect(new URLSearchParams(search).get(key), key).toBe(value)
        }
        await page.evaluate(() => document.fonts.ready)
        if (name === 'goi-mon' || name === 'mang-di') {
          await page.getByRole('button', { name: /^Bún bò Huế 55/ }).click()
          await page.getByRole('button', { name: /^Bún bò Huế 55/ }).click()
          await page.getByRole('button', { name: /^Lẩu thái/ }).click()
        }
        if (name === 'kenh-gia-rieng') {
          await page.getByRole('combobox', { name: 'Áp cho' }).click()
          await page.getByRole('option', { name: 'Cửa hàng này' }).click()
          await expect(page.getByText(/^71\.000/).filter({ visible: true })).toBeVisible()
        }
        if (name === 'kho-nguoi') {
          await page.getByRole('button', { name: 'Theo người' }).click()
          await expect(page.getByText('Khai hỏng, mất')).toBeVisible()
        }
        if (name === 'quay') {
          await scan(page, '4006381333931')
          await scan(page, 'NS-THUNG')
          await scan(page, 'NS-THUNG')
          await page.getByRole('button', { name: /^Áo thun/ }).click()
          await page.getByRole('radio', { name: 'Đen' }).check()
          await page.getByRole('radio', { name: 'XL' }).check()
          await page.screenshot({
            animations: 'disabled',
            path: `preview/anh/quay-chon-${size}.png`,
          })
          await page.getByRole('button', { name: /^Thêm 189/ }).click()
          await expect(page.getByRole('dialog')).toHaveCount(0)
          await scan(page, '2000017')
          await page.getByLabel('Số cân').fill('1.25')
          await expectAccessible(page)
          await page.screenshot({
            animations: 'disabled',
            path: `preview/anh/quay-can-${size}.png`,
          })
          await page.getByRole('button', { name: /^Thêm 231\.250/ }).click()
          await expect(page.getByRole('dialog')).toHaveCount(0)
        }
        if (name === 'tra-hang') {
          await page.screenshot({ animations: 'disabled', path: `preview/anh/tra-dau-${size}.png` })
          await page.getByRole('button', { name: /^Thêm Áo thun/ }).click()
          await page.getByRole('button', { name: /^Thêm Lẩu/ }).click()
          await page.getByRole('button', { name: /^Khách lấy thay/ }).click()
          await scan(page, 'NS-THUNG')
          await page.screenshot({ animations: 'disabled', path: `preview/anh/tra-doi-${size}.png` })
          await page.getByRole('button', { name: /^Hàng trả/ }).click()
        }
        await page.screenshot({ animations: 'disabled', path: `preview/anh/${name}-${size}.png` })
        if (name === 'tra-hang' && size === 'dien-thoai') {
          await page.getByRole('button', { name: 'Gửi duyệt' }).scrollIntoViewIfNeeded()
          await page.screenshot({ animations: 'disabled', path: 'preview/anh/tra-tien.png' })
        }
        if (name === 'goi-mon' && size === 'dien-thoai') {
          await page.getByRole('button', { name: /^Món đã chọn/ }).click()
          await page.screenshot({ animations: 'disabled', path: 'preview/anh/goi-mon-gio.png' })
        }
        await expectNoSidewaysScroll(page)
        await expectHints(page)
        await expectAccessible(page)
      })
    }
  })
}

test.describe('hộp hỏi', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  const DIALOGS = {
    'giam-gia': 'Giảm giá',
    'xin-huy': /^Hủy Bún bò Huế/,
    'chuyen-ban': 'Chuyển bàn',
    'thu-tien': /^Thu /,
    'gop-ban': 'Gộp bàn',
    'tach-bill': 'Tách bill',
    'tach-ban': 'Tách Bàn 7',
  }
  for (const [name, button] of Object.entries(DIALOGS)) {
    test(name, async ({ page }) => {
      await standIn(page, 'CASHIER')
      await page.goto(`/shops/q1/tables/${name.startsWith('tach') ? 'pgop' : 'p1'}`)
      if (typeof button === 'string') await act(page, button)
      else await page.getByRole('button', { name: button }).first().click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      if (name === 'gop-ban') await dialog.getByRole('radio', { name: /^Bàn 3, 145/ }).check()
      if (name === 'tach-bill') await dialog.getByText('3× Bún bò Huế').click()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/hop-${name}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
    })
  }
})

const OPENING = [
  'Tên\tĐơn vị\tTồn\tNhắc khi còn dưới\tGiá vốn\tHạn dùng',
  'Bắp bò\tkg\t40\t5\t285.000',
  'Sả cây tươi loại một, bó lớn của vườn Củ Chi giao mỗi sáng\tkg\t12,5\t2\t18.000\t31/12/2030',
  'Nước mắm cốt\tlít\t999999\t',
  'Khăn giấy\tgói\t1.200\t100',
  'Đường phèn\tkg\t1.250\t',
].join('\n')
const IMPORTED = [
  'Món chính\tBún bò Huế\t60000',
  'Món chính\tLẩu thái hải sản chua cay cỡ đại (5–6 người) kèm bún, rau, đậu hũ, thêm mì\t1250000',
  'Đồ uống\tNước suối lạnh\t10000\t\tchai\t8930000000001\t\t24: 8000; 48: 7500; 96: 7000',
  'Đồ uống\tCà phê hạt rang mộc\t320000\t\tkg\t\tcân',
  'Đồ uống\tMáy pha cà phê\t4500000\t\tcái\t\t\t\t12',
  'Đồ uống\tTrà tắc\t15',
  'Bánh\tBánh cuốn chả mực Hạ Long\tnăm mươi nghìn đồng một phần',
].join('\n')

test.describe('phiếu', () => {
  const SHEETS: Record<string, [string, string | RegExp]> = {
    xuat: ['stock', 'Xuất'],
    'kiem-ke': ['stock', 'Kiểm kê'],
    'the-kho': ['stock', /^Bắp bò/],
    'nguyen-lieu': ['stock', 'Thêm nguyên liệu'],
    'chuyen-kho': ['stock', 'Chuyển kho'],
    'nhan-chuyen': ['stock?view=transfers', /^Từ Chi nhánh/],
    'xem-chuyen': ['stock?view=transfers', /^Đến Chi nhánh/],
    'ghi-han': ['stock?view=expiry', 'Ghi hạn dùng'],
    'xuat-het-han': ['stock?view=expiry', /^Bắp bò/],
    'phieu-kho': ['stock?view=documents', /^Xuất kho/],
    'hao-hut': ['stock?view=movements', /^Nguyễn Hoàng/],
    'khach-moi': ['customers', 'Thêm khách'],
    'so-no-khach': ['customers', /^Chú Hùng/],
    'so-diem': ['customers', /^Chú Hùng/],
    'ho-so-khach': ['customers', /^Chú Hùng/],
    'sua-khach': ['customers', /^Chú Hùng/],
    voucher: ['offers', /^TETDOANVIEN/],
    'voucher-moi': ['offers', 'Tạo voucher'],
    'lich-gia': ['offers?view=prices', /^Giờ vàng/],
    'lich-gia-moi': ['offers?view=prices', 'Thêm lịch'],
    'lich-dong-gia': ['offers?view=prices', /^Đồng giá thứ Tư/],
    'gia-nhom-sua': ['offers?view=groups', /^Thợ/],
    'gia-nhom-moi': ['offers?view=groups', 'Thêm nhóm giá'],
    'luat-diem': ['offers?view=points', 'Sửa hạng khách'],
    'diem-theo-mon': ['offers?view=points', 'Sửa mức riêng theo món'],
    'dot-nhan-diem': ['offers?view=points', 'Sửa đợt nhân điểm'],
    'gioi-han-diem': ['offers?view=points', 'Sửa giới hạn'],
    'thu-cong-thuc': ['offers?view=points', 'Thử công thức'],
    'so-no': ['purchasing', /^Công ty TNHH/],
    'ho-so-ncc': ['purchasing', /^Công ty TNHH/],
    'ncc-moi': ['purchasing', 'Thêm nhà cung cấp'],
    'doi-soat': ['channels', 'Shopee'],
    'doi-soat-giao-hang': ['channels', 'Giao Nhanh'],
    'don-vi-giao-moi': ['channels?view=couriers', 'Thêm đơn vị'],
    'don-vi-giao-sua': ['channels?view=couriers', 'Giao Nhanh'],
    'don-web-dang-giao': ['web-orders', /^Cô Bảy/],
    'nhan-coc': ['shifts?view=deposits', 'Nhận cọc'],
    'so-coc': ['shifts?view=deposits', /^Công ty TNHH/],
    'dat-ban-moi': ['bookings', 'Đặt bàn'],
    'lich-hen-moi': ['appointments', 'Ghi lịch'],
    'lich-hen-sua': ['appointments', /^Chị Nguyễn Thị/],
    'lich-hen-nguoi': ['appointments', 'Người làm'],
    'lich-hen-nguoi-rieng': ['appointments', 'Người làm'],
    'chot-hoa-hong': ['reports?view=staff', /^Hoa/],
    'nguoi-lam-dich-vu': ['reports?view=staff', /^Nguyễn Hoàng Minh Tuấn/],
    'dat-ban-sua': ['bookings', /^Chị Nguyễn Thị/],
    'dat-ban-tra-loi': ['bookings', /^Trả lời Chị Trần/],
    'dat-ban-nhan': ['bookings', /^Nhận khách Chị Nguyễn/],
    'don-web': ['web-orders', /^Chị Nguyễn Thị/],
    'don-web-tu-choi': ['web-orders', /^Chị Nguyễn Thị/],
    'don-web-giao': ['web-orders', /^Giao lại/],
    'don-web-nop-tien': ['web-orders', /^Nhận tiền, Chị Trang/],
    'trang-dat-hang': ['web-orders', 'Trang đặt hàng'],
    'ban-giu-cho': ['tables', /^Bàn 5/],
    'huy-doi-soat': ['channels?view=payouts', /^Hủy đối soát Shopee/],
    'gia-kenh': ['channels?view=prices', 'Bún bò Huế'],
    'gia-kenh-loat': ['channels?view=prices', 'Tăng giá cả loạt'],
    'ngung-ban-kenh': ['channels?view=prices', 'Ngừng bán tất cả'],
    'dat-hang': ['purchasing', 'Đặt hàng'],
    'nhan-hang': ['purchasing', 'Nhận hàng'],
    'don-dat': ['purchasing?view=purchase-orders', /^Công ty TNHH/],
    'ghi-gia': ['purchasing?view=receipts', /^Công ty TNHH/],
    'sua-mon': ['menu', /Bún bò đặc biệt/],
    'mon-chon-kenh': ['menu', /Bún bò đặc biệt/],
    'hang-hoa': ['menu', /^Nước suối, thùng/],
    'hang-can': ['menu?q=ba chi', /^Ba chỉ bò/],
    'nhieu-loai': ['menu?q=ao thun', /^Áo thun/],
    'nhieu-loai-moi': ['menu', 'Thêm hàng nhiều cỡ, màu'],
    'nhap-excel': ['menu', 'Nhập từ Excel'],
    'nhap-khach': ['customers', 'Nhập từ Excel'],
    'tra-lo': ['stock?view=expiry', 'Tra số lô'],
    'nhap-ton': ['stock', 'Nhập tồn từ Excel'],
    'nhap-ncc': ['purchasing', 'Nhập từ Excel'],
    'in-tem': ['menu', 'In tem mã vạch'],
    'dinh-luong': ['stock?view=recipes', /Bắp bò/],
    'nhom-mon': ['menu', 'Thêm nhóm món'],
    'nhom-theo-gio': ['menu', 'Sửa nhóm Khai vị'],
    combo: ['menu', /^Combo gia đình/],
    'combo-moi': ['menu', 'Thêm combo'],
    'tuy-chon': ['menu?view=options', 'Thêm nhóm tùy chọn'],
    'tuy-chon-kenh': ['menu?view=options', /^Cỡ ly/],
    'moi-nguoi': ['staff', 'Mời nhân viên'],
    'loi-moi': ['staff', /^Trần Thị Bích Ngọc/],
    'nhat-ky-dong': ['audit', /^Hủy món/],
    'nhat-ky-mau-in': ['audit', /^Sửa mẫu in/],
    'vai-tro': ['staff', 'Vai trò riêng'],
    'vai-tro-viec': ['staff', 'Vai trò riêng'],
    'vai-tro-gap': ['staff', 'Vai trò riêng'],
    'sua-nguoi': ['staff', 'Sửa tên, quyền'],
    'sua-ban': ['tables?view=arrange', 'Sửa Sân thượng 12'],
    'them-ban': ['tables?view=arrange', 'Thêm bàn'],
    'cua-hang': ['stores', 'Sửa thông tin'],
    'lien-he': ['stores', 'Người liên hệ'],
    'phi-dich-vu': ['settings?part=money&store=s1', /^Phí dịch vụ/],
    'lam-tron': ['settings?part=money&store=s1', /^Làm tròn tiền mặt/],
    'ly-do': ['settings?part=reasons', /^Hủy món:/],
  }
  const SIZES = [
    ['', { width: 390, height: 844 }],
    ['-1280', { width: 1280, height: 860 }],
  ] as const
  const CASES = Object.entries(SHEETS).flatMap(([name, [path, button]]) =>
    SIZES.map(([suffix, size]) => ({ name, path, button, suffix, size })),
  )
  for (const { name, path, button, suffix, size } of CASES) {
    test(name + suffix, async ({ page }) => {
      await page.setViewportSize(size)
      await standIn(page)
      await page.goto(`/shops/q1/${path}`)
      if (name === 'cua-hang') {
        await act(page, String(button), 'Việc với Chi nhánh Nguyễn Thị Minh Khai')
      } else if (name === 'sua-nguoi') {
        await act(page, String(button), 'Việc với Lê Quốc Bảo')
      } else if (typeof button === 'string') await act(page, button)
      else {
        if (name === 'hao-hut') {
          await page.getByRole('button', { name: 'Theo người' }).click()
        }
        // Nút lọc cũng mang tên loại phiếu; ở đây cần dòng trong danh sách.
        const row = page.locator('button:not([aria-pressed])').filter({ visible: true })
        await row
          .and(page.getByRole('button', { name: button }))
          .first()
          .click()
      }
      await expect(page.getByRole('dialog')).toBeVisible()
      if (name.startsWith('vai-tro-')) {
        await page.getByRole('button', { name: /^Trưởng ca/ }).click()
        await expect(page.getByLabel('Tên vai trò')).toBeVisible()
      }
      if (name === 'vai-tro-viec') {
        await page.getByRole('button', { name: /^Tiền/ }).click()
        await page.getByRole('switch', { name: /^Thu tiền/ }).click()
        await page.getByRole('switch', { name: /^Duyệt hoàn tiền/ }).click()
        await page.getByText('Chỉ còn chủ quán').scrollIntoViewIfNeeded()
      }
      if (name.startsWith('ho-so')) await page.getByRole('button', { name: 'Hồ sơ' }).click()
      if (name === 'sua-khach') await page.getByRole('button', { name: 'Sửa', exact: true }).click()
      if (name === 'lich-hen-nguoi-rieng') {
        await page.getByRole('button', { name: /mức riêng của Hoa$/ }).click()
        await expect(page.getByRole('dialog').getByText('Dịch vụ đã ngừng bán')).toBeVisible()
      }
      if (name === 'chot-hoa-hong') {
        await page.getByRole('button', { name: 'Chốt hoa hồng' }).click()
        await expect(page.getByRole('button', { name: /^Đã trả 2\.712\.000/ })).toBeVisible()
      }
      if (name === 'mon-chon-kenh') {
        await page.getByRole('button', { name: 'Chọn kênh' }).click()
        await expect(page.getByRole('checkbox', { name: 'GrabFood' })).not.toBeChecked()
      }
      if (name === 'don-web-tu-choi') await page.getByRole('button', { name: 'Từ chối' }).click()
      if (name === 'tra-lo') {
        await page.getByLabel('Số lô in trên vỏ').fill('hn22607')
        await expect(page.getByText('Đã hết hoặc đã bỏ')).toBeVisible()
      }
      if (name === 'nhan-hang') {
        await page.getByLabel('Lấy từ').click()
        await page.getByRole('option').nth(1).click()
        await page.getByLabel(/^Số lượng Bắp bò/).fill('20')
      }
      if (name === 'nhap-excel') {
        await page.getByLabel('Dán bảng').fill(IMPORTED)
        await page.getByRole('button', { name: 'Xem trước' }).click()
        await expect(page.getByText('Dòng lỗi, chưa thêm')).toBeVisible()
      }
      if (name === 'nhap-khach') {
        await page
          .getByLabel('Dán bảng')
          .fill(
            'Chú Hùng sửa xe\t901234567\t350.000\nCông ty TNHH Một thành viên Thương mại Hoàng Gia\t0912000111\nCô Sáu\t123\nAnh Tuấn\t+84901234567',
          )
        await page.getByRole('button', { name: 'Xem trước' }).click()
        await expect(page.getByText('Dòng lỗi, chưa thêm')).toBeVisible()
      }
      if (name === 'nhap-ton') {
        await page.getByLabel('Dán bảng').fill(OPENING)
        await page.getByRole('button', { name: 'Xem trước' }).click()
        await expect(page.getByText('Dòng lỗi, chưa thêm')).toBeVisible()
      }
      if (name === 'nhap-ncc') {
        await page
          .getByLabel('Dán bảng')
          .fill(
            'Lò bò cô Hoa\t903111222\t2.500.000\nHợp tác xã Nông nghiệp Công nghệ cao Tân Phú Trung Củ Chi\t028 3822 1234\t185.450.000\nRau chợ\t\t10k\nLò bò cô Hoa',
          )
        await page.getByRole('button', { name: 'Xem trước' }).click()
        await expect(page.getByText('Dòng lỗi, chưa thêm')).toBeVisible()
      }
      if (name === 'so-diem') {
        await page.getByRole('button', { name: 'Điểm', exact: true }).click()
        await page.getByRole('button', { name: /^Cách tính điểm/ }).click()
      }
      if (name === 'thu-cong-thuc') {
        await page.getByLabel('Khách mua món').click()
        await page.getByRole('option', { name: /^Bia Hà Nội/ }).click()
        await page.getByRole('button', { name: 'Tính thử' }).click()
        await page.getByText('Đã chạm trần mỗi bill').scrollIntoViewIfNeeded()
      }
      if (name === 'voucher-moi') {
        await page.getByLabel('Phần trăm giảm').fill('10')
        await page.getByLabel('Giảm tối đa').fill('50000')
        await page.getByLabel('Mã voucher').fill('tết đoàn viên 2027')
        await page.getByLabel('Tổng số lượt').fill('500')
        await page.getByRole('switch', { name: 'Theo khung giờ' }).click()
        await page.getByRole('switch', { name: /^Chỉ ở một số (cửa hàng|chi nhánh)/ }).click()
        await page.getByRole('checkbox').first().click()
        await page.getByRole('switch', { name: 'Chỉ ở một số kênh' }).click()
        await page.getByRole('checkbox', { name: 'Zalo' }).click()
        await page.getByRole('switch', { name: /^Chỉ giảm một số/ }).click()
        await page.getByLabel(/^Thêm .* được giảm/).click()
        await page
          .getByRole('option', { name: /^Cả nhóm/ })
          .first()
          .click()
      }
      if (name === 'dat-hang') await page.getByLabel(/^Số lượng Bắp bò/).fill('20')
      if (name === 'ghi-gia') await page.getByLabel(/^Thành tiền Bia/).fill('5300000')
      if (name === 'xuat') await page.getByLabel('Số lượng Tôm sú').fill('0,3')
      await page.screenshot({
        animations: 'disabled',
        path: `preview/anh/phieu-${name}${suffix}.png`,
      })
      await expectNoSidewaysScroll(page)
      await expectHints(page)
      await expectAccessible(page)
    })
  }
})

test.describe('nhập đơn sàn', () => {
  const LONG =
    'Áo thun cotton nam nữ form rộng tay lỡ phong cách Hàn Quốc chống nhăn, giặt máy thoải mái'
  const at = (days: number) => `2026-12-${String(23 - days).padStart(2, '0')} 21:05`
  const rows = shopeeRows([
    ...Array.from({ length: 24 }, (_, i) => ({
      code: `261220KTPQ8M${100 + i}`,
      at: at(i % 6),
      sku: 'AO-DEN-L',
      list: 189_000,
      off: i % 5 === 0 ? 89_000 : 0,
    })),
    { code: '261201CUROI1', at: at(20), sku: 'AO-DEN-L', list: 12_890_000 },
    {
      code: '261222CHUAGHEP',
      at: at(1),
      name: LONG,
      variant: 'Xanh rêu phối kem, XXL (75–90 kg)',
      list: 259_000,
    },
    {
      code: '261222CHUAGHEP2',
      at: at(1),
      sku: 'COMBO-3-DOI-TAT-COTON-KHU-MUI-2026',
      name: 'Combo 3 đôi tất',
      list: 99_000,
    },
    { code: '261222HUYROI', at: at(2), sku: 'AO-DEN-L', list: 189_000, status: 'Đã hủy' },
    {
      code: '261222LATRANGTHAI',
      at: at(2),
      sku: 'AO-DEN-L',
      list: 189_000,
      status: 'Đang chờ đơn vị vận chuyển xác minh lại',
    },
    { code: '5,76123E+17', at: at(2), sku: 'AO-DEN-L', list: 189_000 },
    { code: '261222CHO', at: at(0), sku: 'AO-DEN-L', list: 189_000, status: 'Chờ xác nhận' },
  ])
  const preview = ({ orders, listings = [] }: ChannelImportPreviewRequest): Preview => ({
    orders: orders.map(({ code }) => ({
      code,
      old: code.includes('CUROI'),
      ...(code.endsWith('HUYROI') && {
        existing: { orderId: 'q62', label: 'Shopee 47', returned: false },
      }),
    })),
    listings: listings.map((l) => ({
      code: l.sku ? `sku:${l.sku}` : 'name:ao',
      label: [l.name, l.variant].filter(Boolean).join(' – '),
      pieces: 1,
      ...(l.sku === 'AO-DEN-L' && {
        itemId: 'm1',
        itemName: 'Áo thun cổ tròn, Đen, L',
        listPrice: 189_000,
        version: 0,
      }),
    })),
    lowPercent: 30,
  })
  const TALL = { ...SIZES, 'may-tinh-dai': [1280, 3200], 'dien-thoai-dai': [390, 4200] } as const
  for (const [size, [width, height]] of Object.entries(TALL)) {
    test(size, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page, 'OWNER', false, 'RETAIL')
      await page.route('**/channel-imports/preview', (route) =>
        route.fulfill({ json: preview(route.request().postDataJSON()) }),
      )
      await page.route('**/channel-imports/*/orders', (route) => {
        const { orders }: ChannelImportRequest = route.request().postDataJSON()
        return route.fulfill({
          json: orders.map(({ id, code }, i) =>
            i % 9 === 4
              ? {
                  id,
                  code,
                  state: 'REFUSED',
                  message: 'Áo thun cổ tròn, Đen, L vừa đổi giá trên Shopee',
                }
              : { id, code, state: 'RECORDED', orderId: 'q62', label: 'Shopee 62' },
          ),
        })
      })
      const shoot = async (what: string) => {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          animations: 'disabled',
          path: `preview/anh/nhap-don-${what}-${size}.png`,
        })
        await expectNoSidewaysScroll(page)
        await expectHints(page)
        await expectAccessible(page)
      }
      const sheet = page.getByRole('dialog')
      const open = async (table: string[][]) => {
        await page.goto('/shops/q1/channels')
        await page.getByRole('button', { name: 'Nhập đơn từ file' }).click()
        await expect(sheet.getByText('Trừ kho ở')).toBeVisible()
        await shoot('chon')
        await sheet.getByLabel('Chọn tệp').setInputFiles({
          name: 'don.xlsx',
          mimeType: 'application/octet-stream',
          buffer: Buffer.from(await xlsxOf(table)),
        })
      }
      await open(rows)
      await expect(sheet.getByText('Hàng đã ghép')).toBeVisible()
      await shoot('xem')
      await sheet.getByRole('button', { name: /^Ghi \d+ đơn/ }).click()
      await expect(sheet.getByRole('button', { name: 'Xong' })).toBeVisible()
      await shoot('xong')
      page.on('dialog', (d) => void d.accept())
      await open(
        rows.map((r) =>
          r.map((c) => (/^(Trạng Thái Đơn Hàng|Giá gốc)$/.test(c) ? `${c} (mới)` : c)),
        ),
      )
      await expect(sheet.getByLabel('Trạng thái đơn')).toBeVisible()
      await shoot('cot')
    })
  }
})

test.describe('thành phần', () => {
  const OPEN: Record<string, (page: Page) => Promise<unknown>> = {
    'tim-nhanh': (page) => page.keyboard.press('ControlOrMeta+k'),
    'chang-don': (page) => page.getByRole('button', { name: 'Theo chặng' }).click(),
    'loai-don': (page) => page.getByRole('combobox', { name: 'Loại đơn' }).click(),
    lich: async (page) => {
      await page.getByRole('button', { name: 'Theo ngày' }).click()
      await page.getByRole('button', { name: /^Chọn ngày/ }).click()
      await expect(page.getByRole('grid')).toBeVisible()
    },
    'chon-cot': async (page) => {
      await page.getByRole('button', { name: 'Theo ngày' }).click()
      await page.getByRole('button', { name: 'Chọn cột' }).click()
    },
  }
  for (const [name, open] of Object.entries(OPEN)) {
    test(name, async ({ page }) => {
      await standIn(page)
      await page.goto('/shops/q1/orders')
      await expect(page.getByRole('table')).toBeVisible()
      await open(page)
      await expect(page.locator('[data-starting-style]')).toHaveCount(0)
      await page.screenshot({ animations: 'disabled', path: `preview/anh/tp-${name}.png` })
      await expectAccessible(page, [], true)
    })
  }
})

test('chọn kênh bán', async ({ page }) => {
  await standIn(page, 'CASHIER')
  await page.goto('/shops/q1/counter')
  await page.getByRole('combobox', { name: 'Bán qua' }).click()
  await expect(page.getByRole('option', { name: 'Shopee', exact: true })).toBeVisible()
  await expect(page.locator('[data-starting-style]')).toHaveCount(0)
  // Dòng đang trỏ tới không được làm biểu tượng chìm vào màu của kênh.
  const strokes = await page
    .locator('[role=option] svg.lucide:not([class*=check]) > *')
    .evaluateAll((all) => [...new Set(all.map((el) => getComputedStyle(el).stroke))])
  expect(strokes).toEqual(['rgb(255, 255, 255)'])
  // Kênh của hãng khác phải hiện đúng logo của hãng, và ảnh phải tải được.
  for (const name of [
    'Zalo',
    'Facebook',
    'Shopee',
    'TikTok Shop',
    'Lazada',
    'GrabFood',
    'ShopeeFood',
  ]) {
    const logo = page.getByRole('option', { name, exact: true }).locator('img')
    await expect
      .poll(() => logo.evaluate((el) => (el as HTMLImageElement).naturalWidth), name)
      .toBe(144)
  }
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/tp-chon-kenh.png' })
  await expectAccessible(page, [], true)
})

test('menu của chủ quán: chọn khu ở thanh bên, chọn trang ở đầu tấm', async ({ page }) => {
  await standIn(page)
  await page.goto('/shops/q1/today')
  const nav = page.getByRole('navigation', { name: 'Chính' })
  const area = (name: string) => nav.getByRole('link', { name })
  const tab = (name: string) =>
    page.getByRole('navigation', { name: /^Khu / }).getByRole('link', { name })
  await expect(area('Hôm nay')).toHaveAttribute('aria-current')
  await expect(tab('Cần duyệt')).toBeVisible()
  await expect(tab('Đơn hàng')).toHaveCount(0)
  await area('Bán hàng').click()
  await tab('Đơn hàng').click()
  await expect(page).toHaveURL(/\/orders/)
  await expect(tab('Đơn hàng')).toHaveAttribute('aria-current')
  await expect(area('Bán hàng')).toHaveAttribute('aria-current')
  await expect(area('Hôm nay')).not.toHaveAttribute('aria-current')
  // Bán đa kênh là một khu riêng, không nằm trong Tiền.
  await area('Đa kênh').click()
  await expect(tab('Kênh bán')).toBeVisible()
  await expect(tab('Đơn web')).toBeVisible()
  await expectAccessible(page, [], true)
  // Màn thấp: khu đang mở nằm cuối thanh bên vẫn phải trong tầm mắt.
  await page.setViewportSize({ width: 1280, height: 420 })
  await page.goto('/shops/q1/settings')
  await expect(area('Quản lý')).toBeInViewport({ ratio: 1 })
})

for (const [size, width] of [
  ['may-tinh', 1440],
  ['dien-thoai', 390],
] as const) {
  test(`bán lẻ đa kênh, hôm nay: tiền sàn giữ, hàng sắp hết, đơn web, ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await standIn(page, 'OWNER', false, 'RETAIL')
    // Các việc này chỉ có ở ngày đang bán, nên trả đúng ngày được hỏi.
    await page.route(/\/days\/[\d-]+$/, (route) =>
      route.fulfill({
        json: { ...fixtures.day, date: new URL(route.request().url()).pathname.slice(-10) },
      }),
    )
    await page.goto('/shops/q1/today')
    const tasks = page.getByRole('region', { name: 'Cần xem' })
    await expect(tasks.getByRole('link', { name: /đơn web mới/ })).toBeVisible()
    await expect(tasks.getByRole('link', { name: /sắp hết/ })).toBeVisible()
    await expect(tasks.getByRole('link', { name: /trả chậm/ })).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Theo kênh bán' }).getByRole('link', { name: /Đang giữ/ }),
    ).toHaveAttribute('href', /channels/)
    await expectNoSidewaysScroll(page)
    await expectAccessible(page, [], true)
    await page.screenshot({ animations: 'disabled', path: `preview/anh/le-hom-nay-${size}.png` })
  })
}

test('bán lẻ đa kênh: đơn lọc theo kênh, chặng thu thành ô chọn', async ({ page }) => {
  await standIn(page, 'OWNER', false, 'RETAIL')
  await page.goto('/shops/q1/orders')
  const chips = page.getByRole('group', { name: 'Lọc' })
  await chips.getByRole('button', { name: /^Shopee/ }).click()
  const rows = page.getByRole('table').getByRole('link', { name: /./ })
  await expect(rows.filter({ hasText: 'Shopee' })).not.toHaveCount(0)
  await expect(rows.filter({ hasText: 'Mang đi' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Chặng' }).click()
  await expect(page.getByRole('option', { name: /^Mọi chặng/ })).toBeVisible()
})

/** Lúc chờ: khung đúng hình màn sắp hiện, không phải lúc nào cũng là danh sách. */
for (const width of [390, 1280]) {
  test(`đang tải một đơn ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await standIn(page)
    await page.route('**/api/v1/orders/**', () => {})
    await page.route('**/api/v1/stores/*/orders/*', () => {})
    await page.goto('/shops/q1/orders/d1')
    await expect(page.locator('[aria-busy=true] .split')).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/dang-tai-don-${width}.png` })
    await expectNoSidewaysScroll(page)
  })
}

test('khách tìm món trên điện thoại', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await standIn(page)
  await page.goto(`http://localhost:5184/#${'A'.repeat(43)}`)
  const find = page.getByLabel('Tìm món')
  const groups = page.getByRole('group', { name: 'Nhóm món' })
  await expect(groups).toBeVisible()
  expect((await find.boundingBox())?.width).toBeLessThanOrEqual(46)
  await find.focus()
  await expect(groups).toBeHidden()
  await expect.poll(async () => (await find.boundingBox())?.width).toBeGreaterThan(300)
  await find.fill('bun bo')
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/khach-tim-dien-thoai.png' })
  await expectNoSidewaysScroll(page)
  await expectAccessible(page)
  await find.fill('')
  await find.blur()
  await expect(groups).toBeVisible()
})

for (const width of [390, 1280]) {
  test(`ghi nợ và thu nợ ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await standIn(page, 'CASHIER')
    await page.goto('/shops/q1/tables/p1')
    await page.getByRole('button', { name: /^Thu / }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('radio', { name: 'Ghi nợ' }).check()
    await dialog.getByLabel('Khách').fill('hung')
    await expect(dialog.getByRole('button', { name: /^Chú Hùng/ })).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/ghi-no-tim-${width}.png` })
    await expectNoSidewaysScroll(page)
    await expectAccessible(page)
    await dialog.getByRole('button', { name: /^Chị Nguyễn/ }).click()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/ghi-no-${width}.png` })
    await expectAccessible(page)

    await page.goto('/shops/q1/shifts')
    await page.getByRole('button', { name: 'Thu nợ', exact: true }).click()
    await dialog.getByLabel('Khách').fill('hung')
    await dialog.getByRole('button', { name: /^Chú Hùng/ }).click()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/thu-no-${width}.png` })
    await expectNoSidewaysScroll(page)
    await expectAccessible(page)
  })
}

for (const width of [390, 1280]) {
  test(`khách, điểm, voucher trên bill ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 })
    await standIn(page, 'CASHIER')
    const dialog = page.getByRole('dialog')
    const shoot = async (name: string) => {
      await page.screenshot({ animations: 'disabled', path: `preview/anh/${name}-${width}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
    }
    await page.goto('/shops/q1/tables/p1')
    await page.getByRole('button', { name: 'Dùng điểm' }).click()
    await expect(dialog).toBeVisible()
    await shoot('dung-diem')
    await page.goto('/shops/q1/tables/pgop')
    await act(page, 'Nhập voucher')
    await dialog.getByLabel('Mã voucher').fill('tet10')
    await shoot('nhap-voucher')
    await dialog.getByRole('button', { name: 'Bỏ qua' }).click()
    await page.getByRole('button', { name: 'Khách tích điểm' }).click()
    await dialog.getByLabel('Khách').fill('hung')
    await expect(dialog.getByRole('button', { name: /^Chú Hùng/ })).toBeVisible()
    await shoot('gan-khach')
  })
}

test('mức cần nhắc cả năm', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await standIn(page)
  await page.goto('/shops/q1/today')
  await expect(page.getByRole('link', { name: 'Xem cả năm' })).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/nhac-ca-nam.png' })
  await expectAccessible(page)
  await page.goto('/shops/q1/reports/year')
  await page.getByRole('button', { name: 'Sửa mức' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/hop-muc-ca-nam.png' })
  await expectAccessible(page)
})

test('chọn khoảng ngày báo cáo', async ({ page }) => {
  await standIn(page)
  await page.goto('/shops/q1/reports')
  await page.getByRole('button', { name: /^Chọn khoảng ngày/ }).click()
  await expect(page.getByRole('grid')).toBeVisible()
  await expect(page.locator('[data-starting-style]')).toHaveCount(0)
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/tp-khoang-ngay.png' })
  await expectAccessible(page, [], true)
})

test.describe('trống', () => {
  for (const name of [
    'tables',
    'orders',
    'kitchen',
    'today',
    'approvals',
    'alerts',
    'audit',
    'stock',
    'reports',
    'prints',
    'invoices',
    'counter',
    'bookings',
    'appointments',
    'shifts?view=deposits',
    'web-orders',
    'channels',
    'channels?view=payouts',
    'channels?view=couriers',
    'channels?view=prices',
    'reports?view=margin',
    'reports/year',
    'orders?q=ao thun',
    'purchasing',
    'purchasing?view=purchase-orders',
    'purchasing?view=receipts',
    'customers',
    'offers',
    'offers?view=points',
    'offers?view=prices',
    'settings?view=history',
  ]) {
    test(name, async ({ page }) => {
      await standIn(page, 'OWNER', true)
      await page.goto(`/shops/q1/${name}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText('Chưa tải được')).toHaveCount(0)
      await page.screenshot({
        animations: 'disabled',
        path: `preview/anh/trong-${name.replace(/\?(view|q)=|\//, '-').replace(' ', '-')}.png`,
      })
      await expectAccessible(page)
    })
  }
})

test.describe('dai-ly', () => {
  for (const [size, width] of [
    ['dien-thoai', 390],
    ['may-tinh-bang', 820],
    ['may-tinh', 1440],
  ] as const) {
    test(`quán của đại lý, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await standIn(page)
      const shoot = async (name: string) => {
        await page.screenshot({ animations: 'disabled', path: `preview/anh/${name}-${size}.png` })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.goto('/shops/dl1')
      await expect(page.getByText('Chưa mở ca').last()).toBeVisible()
      await shoot('dai-ly')
      await page.getByRole('button', { name: 'Mở cửa hàng' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await shoot('dai-ly-mo-quan')
      await page.goto('/shops/dl1/managed-shops')
      await page.getByRole('button', { name: 'Phở Thìn Bờ Hồ' }).click()
      await expect(page.getByText('Đã gọi, chủ quán bận')).toBeVisible()
      await shoot('dai-ly-chi-tiet')
      await page.goto('/shops/dl1/shop-templates')
      await expect(page.getByText('Quán nhậu').first()).toBeVisible()
      await shoot('mau-quan')
      await page.getByRole('button', { name: 'Cà phê vỉa hè' }).click()
      await expect(page.getByLabel('Tên mẫu')).toBeVisible()
      await shoot('mau-quan-soan')
      await page.getByRole('button', { name: 'Dán bảng' }).click()
      await page
        .getByRole('textbox', { name: 'Dán bảng' })
        .fill('Trà\tTrà đào\t30k\nTrà\tTrà vải\tba chục')
      await page.getByRole('button', { name: 'Xem trước' }).click()
      await expect(page.getByText('Dòng lỗi, chưa thêm')).toBeVisible()
      await shoot('mau-quan-dan')
      await page.goto('/shops/dl1/managed-shops')
      await act(page, 'Tạo lại lời mời', 'Việc với Cơm tấm Sườn Que')
      await expect(page.getByRole('dialog')).toBeVisible()
      await shoot('dai-ly-moi-lai')
      // Chủ cửa hàng cho vào xem: chỉ hai mục, không nút sửa (PAR-2).
      await page.goto('/shops/ht1/stores')
      await expect(page.getByText('Đang vào xem để hỗ trợ')).toBeVisible()
      await expect(page.getByText('5% / 20%').first()).toBeVisible()
      await shoot('ho-tro-cua-hang')
      await page.goto('/shops/ht1/menu')
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
      await shoot('ho-tro-thuc-don')
      await page.goto('/shops/dl1/staff')
      await page.getByRole('button', { name: 'Mời nhân viên' }).click()
      await expect(page.getByLabel('Email')).toBeVisible()
      await expect(page.getByText('Vai trò')).toHaveCount(0)
      await shoot('dai-ly-nhan-vien')
    })
  }
  test('đại lý chưa có quán', async ({ page }) => {
    await standIn(page, 'OWNER', true)
    await page.goto('/shops/dl1/managed-shops')
    await expect(page.getByText('Chưa có cửa hàng nào.')).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/trong-dai-ly.png' })
    await page.goto('/shops/dl1/shop-templates')
    await expect(page.getByText('Chưa có mẫu quán nào.')).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/trong-mau-quan.png' })
    await expectAccessible(page)
  })
  test('vận hành mở đại lý', async ({ page }) => {
    await standIn(page)
    await page.goto('/platform/new-partner')
    await expect(page.getByLabel('Tên đại lý')).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/van-hanh-mo-dai-ly.png' })
    await expectAccessible(page)
  })
})

test.describe('goi-va-ho-tro', () => {
  for (const [name, width] of [
    ['dien-thoai', 390],
    ['may-tinh', 1440],
  ] as const) {
    test(`gói cước và đại lý xem, ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await standIn(page)
      const shoot = async (what: string) => {
        await page.screenshot({ animations: 'disabled', path: `preview/anh/${what}-${name}.png` })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.goto('/shops/q1/stores')
      await expect(page.getByText(/Đang xem được tới/)).toBeVisible()
      await page.getByText('Gói và hỗ trợ').scrollIntoViewIfNeeded()
      await shoot('goi-ho-tro')
      await page.getByRole('button', { name: 'Đã đóng' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await shoot('goi-da-dong')
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Các lần đại lý vào xem' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await shoot('ho-tro-lich-su')
    })
  }
})

test.describe('hoa-hong', () => {
  for (const [name, [width, height]] of Object.entries(SIZES)) {
    test(`đại lý xem hoa hồng, ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      const shoot = async (what: string) => {
        await page.screenshot({
          animations: 'disabled',
          fullPage: true,
          path: `preview/anh/${what}-${name}.png`,
        })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.goto('/shops/dl1/commissions')
      await expect(page.getByText('FT26330887125')).toBeVisible()
      await shoot('hoa-hong')
      await page.goto('/platform')
      await act(page, 'Trả hoa hồng', /^Việc với Công ty TNHH Giải pháp/)
      await expect(page.getByLabel('Mã giao dịch')).toBeVisible()
      await shoot('hoa-hong-tra')
      await page.goto('/platform')
      await act(page, 'Mức hoa hồng', /^Việc với Công ty TNHH Giải pháp/)
      await expect(page.getByRole('dialog')).toBeVisible()
      await shoot('hoa-hong-muc')
    })
  }

  test('chưa có hoa hồng', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await standIn(page, 'OWNER', true)
    await page.goto('/shops/dl1/commissions')
    await expect(page.getByText('Chưa có khoản nào')).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/hoa-hong-trong.png' })
    await expectAccessible(page)
  })
})

test.describe('van-hanh', () => {
  for (const [name, width] of [
    ['dien-thoai', 390],
    ['may-tinh', 1440],
  ] as const) {
    test(`danh sách quán, ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await standIn(page)
      await page.goto('/platform')
      await expect(page.getByText('Đang khóa')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/van-hanh-${name}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
      await act(page, 'Gói cước', /^Việc với Bún bò/)
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/goi-cuoc-${name}.png` })
      await expectAccessible(page)
      await page.getByRole('button', { name: /^Hủy lần đóng/ }).click()
      await expect(page.getByLabel('Lý do')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/huy-goi-${name}.png` })
      await expectAccessible(page)
      await page.goto('/platform')
      await act(page, 'Tạm khóa', /^Việc với Bún bò/)
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/hop-khoa-${name}.png` })
      await expectAccessible(page)
    })
    test(`đăng ký thí điểm, ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await standIn(page)
      await page.goto('/platform/pilot-requests')
      await expect(page.getByText('Muốn chạy thử')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/dang-ky-${name}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
      await act(page, 'Ghi kết quả', 'Việc với Nguyễn Thị Lan')
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/dang-ky-ghi-${name}.png` })
      await expectAccessible(page)
    })
  }
})

test('chưa có đăng ký thí điểm', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await standIn(page, 'OWNER', true)
  await page.goto('/platform/pilot-requests')
  await expect(page.getByText('Chưa có ai đăng ký')).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/dang-ky-trong.png' })
  await expectAccessible(page)
})

for (const [size, [width, height]] of Object.entries(SIZES)) {
  test(`hóa đơn: xem, ghi số, đính chính, sửa, ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await standIn(page)
    const shot = async (name: string) => {
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await inside()).toBeLessThanOrEqual(0)
      await page.screenshot({
        animations: 'disabled',
        path: `preview/anh/hoa-don-${name}-${size}.png`,
      })
      await expectNoSidewaysScroll(page)
      await expectHints(page)
      await expectAccessible(page)
    }
    // Hộp thoại tự cuộn ngang được nên trang không kéo mà nút vẫn khuất.
    const inside = () =>
      page.getByRole('dialog').evaluate((box) => box.scrollWidth - box.clientWidth)
    const buyer = page.getByRole('button', { name: /^Công ty TNHH Một thành viên/ }).first()
    await page.goto('/shops/q1/invoices')
    await buyer.click()
    await shot('mot')
    await page.getByRole('button', { name: 'Ghi số hóa đơn' }).click()
    await shot('ghi-so')
    await page.keyboard.press('Escape')
    await buyer.click()
    await page.getByRole('dialog').getByRole('button', { name: 'Việc khác' }).click()
    await page.getByRole('menuitem', { name: 'Sửa thông tin' }).click()
    await shot('sua')
    await page.goto('/shops/q1/invoices?view=recorded')
    await buyer.click()
    await expect(page.getByText('Các lần ghi số')).toBeVisible()
    await shot('lich-su')
    await page.getByRole('dialog').getByRole('button', { name: 'Việc khác' }).click()
    await page.getByRole('menuitem', { name: 'Đính chính số hóa đơn' }).click()
    await shot('dinh-chinh')
  })
}

for (const paper of ['MM58', 'MM80'] as const) {
  test(`phiếu có mã lấy hóa đơn, ${paper}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await standIn(page)
    await page.route('**/print-templates', (route) =>
      route.fulfill({ json: fixtures.printTemplates.map((t) => ({ ...t, paper })) }),
    )
    await page.goto('/shops/q1/orders/q52')
    await expect(page.getByRole('button', { name: 'In phiếu thanh toán' })).toBeVisible()
    await holdPrint(page)
    await page.getByRole('button', { name: 'In phiếu thanh toán' }).click()
    await expect(page.locator('body[data-printed]')).toHaveCount(1)
    await page.setViewportSize({ width: paper === 'MM58' ? 220 : 303, height: 400 })
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.slip-room .slip-qr svg')).toBeVisible()
    await expectOnPaper(page)
    await page.screenshot({
      animations: 'disabled',
      fullPage: true,
      path: `preview/anh/giay-ma-hoa-don-${paper}.png`,
    })
  })
}

test.describe('khach', () => {
  test.use({ baseURL: 'http://localhost:5184' })

  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(`tự điền hóa đơn, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      const shot = async (name: string) => {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          animations: 'disabled',
          path: `preview/anh/khach-hoa-don-${name}-${size}.png`,
        })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.goto(`/#bill=${'B'.repeat(43)}`)
      const send = page.getByRole('button', { name: 'Gửi cho cửa hàng' })
      await expect(send).toBeVisible()
      await shot('dien')
      await send.click()
      await expect(page.getByText('Nhập tên đơn vị')).toBeVisible()
      await shot('thieu')
      for (const [state, title] of [
        ['SENT', 'Đã gửi cho cửa hàng'],
        ['EXPIRED', 'Đã hết hạn tự điền'],
      ] as const) {
        await page.route('**/public/invoice', (route) =>
          route.fulfill({ json: { ...fixtures.guestInvoice, state } }),
        )
        await page.reload()
        await expect(page.getByText(title)).toBeVisible()
        await shot(state.toLowerCase())
      }
    })
  }

  const GUEST = `/#${'A'.repeat(43)}`

  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(`gọi món, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      await page.goto(GUEST)
      const shot = async (name: string) => {
        await page.screenshot({
          animations: 'disabled',
          path: `preview/anh/khach-${name}-${size}.png`,
        })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.getByRole('button', { name: /^Thêm Bún bò Huế/ }).click()
      await shot('thuc-don')
      if (width < 1024) {
        await page.getByRole('button', { name: /Xem 1 món/ }).click()
        await shot('gio')
        await page.getByRole('button', { name: 'Đóng' }).click()
      }
      await page.getByRole('button', { name: /^Bún bò Huế/ }).click()
      await shot('mot-mon')
      await page.getByRole('button', { name: 'Đóng' }).click()
      await page.getByRole('button', { name: /^Trà sữa/ }).click()
      await shot('tuy-chon')
      await page.getByRole('button', { name: 'Đóng' }).click()
      await page.getByRole('button', { name: /^Đã gọi \(/ }).click()
      await shot('da-goi')
      await page.getByRole('link', { name: /^Gọi/ }).scrollIntoViewIfNeeded()
      await shot('cuoi-trang')
      await page.getByRole('button', { name: 'Bill này sai?' }).click()
      await page.getByText('Bị đòi khác số ở đây').click()
      await page.getByLabel('Bạn bị đòi bao nhiêu').fill('1180000')
      await shot('bao-bill')
      await page.getByText('Chuyện khác').click()
      await page.getByRole('button', { name: 'Báo chủ quán' }).click()
      await expect(page.getByText('Ghi giúp quán chuyện gì sai')).toBeVisible()
      await shot('bao-bill-thieu')
    })
  }

  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(`đặt hàng, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      await page.goto(`/#shop=${'S'.repeat(43)}`)
      const shot = async (name: string) => {
        await page.screenshot({
          animations: 'disabled',
          path: `preview/anh/web-${name}-${size}.png`,
        })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.getByRole('button', { name: /^Thêm Bún bò Huế/ }).click()
      await shot('hang')
      if (width < 1024) {
        await page.getByRole('button', { name: /Xem 1 món/ }).click()
        await shot('gio')
      }
      await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
      await shot('dat')
      await page.getByText('Hẹn giờ').click()
      await page.getByRole('button', { name: /^Gửi đơn/ }).click()
      await expect(page.getByText('Chọn khu vực giao')).toBeVisible()
      await page.getByText('Hẹn giờ').scrollIntoViewIfNeeded()
      await shot('dat-thieu')
      await page.getByRole('button', { name: 'Đóng' }).click()
      await page.getByRole('button', { name: /^Đơn của tôi/ }).click()
      await shot('don')
      await page.getByRole('button', { name: 'Đặt bàn', exact: true }).click()
      await shot('ban')
      await page.getByRole('button', { name: 'Gửi yêu cầu' }).click()
      await expect(page.getByText('Chọn giờ tới')).toBeVisible()
      await shot('ban-thieu')
    })
  }

  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(`phí theo km, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      await page.route('**/web-shop', (route) => route.fulfill({ json: fixtures.webShopByKm }))
      const shot = async (name: string) => {
        await page.screenshot({
          animations: 'disabled',
          path: `preview/anh/km-${name}-${size}.png`,
        })
        await expectNoSidewaysScroll(page)
        await expectAccessible(page)
      }
      await page.goto('http://localhost:5183/shops/q1/web-orders')
      await act(page, 'Trang đặt hàng')
      const setup = page.getByRole('dialog', { name: 'Trang đặt hàng' })
      await setup.getByLabel('Thử một địa chỉ').fill('hau giang')
      const found = page.getByRole('option', { name: /^Chung cư/ })
      await expect(found).toBeVisible()
      await page.screenshot({ path: `preview/anh/km-goi-y-${size}.png` })
      await found.click()
      await expect(setup.getByText(/^4,3 km, phí/)).toBeVisible()
      await setup.getByRole('heading', { name: 'Phí giao' }).scrollIntoViewIfNeeded()
      await shot('cai-dat')
      await setup.getByRole('heading', { name: 'Khu vực dự phòng' }).scrollIntoViewIfNeeded()
      await shot('du-phong')

      await page.route('**/public/shop', (route) =>
        route.fulfill({ json: fixtures.shopFrontByKm() }),
      )
      await page.goto(`/#shop=${'S'.repeat(43)}`)
      await page.getByRole('button', { name: /^Thêm Bún bò Huế/ }).click()
      if (width < 1024) await page.getByRole('button', { name: /Xem 1 món/ }).click()
      await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
      await shot('trong')
      await page.getByLabel('Địa chỉ giao').fill('hau giang')
      await page.getByRole('button', { name: /^Chung cư/ }).waitFor()
      await shot('khach-tim')
      await page.getByRole('button', { name: /^Chung cư/ }).click()
      await expect(page.getByText(/^4,3 km/)).toBeVisible()
      await shot('khach-thay-phi')
      await page.getByRole('button', { name: 'Đổi', exact: true }).click()
      await page.route('**/shop/places', (route) =>
        route.fulfill({
          json: {
            places: [],
            unmeasured: { quote: 'x', expiresAt: fixtures.deliveryQuote.expiresAt },
          },
        }),
      )
      await page.getByLabel('Địa chỉ giao').fill('12 ngo 5')
      await expect(page.getByText(/^Chưa đo được quãng đường/)).toBeVisible()
      await shot('khach-khu-vuc')
    })
  }

  test('bàn mới, quán chưa có ảnh', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await standIn(page)
    await page.route('**/public/menu', (route) =>
      route.fulfill({
        json: {
          ...guestMenu,
          categories: guestMenu.categories.map((c) => ({
            ...c,
            items: c.items.map((i) => ({ ...i, photoId: null })),
          })),
        },
      }),
    )
    let latestRound: unknown = null
    await page.route('**/public/table', (route) =>
      route.fulfill({
        json: { ...guestTable, confirmed: false, calls: [], order: null, latestRound },
      }),
    )
    await page.goto(GUEST)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/khach-khong-anh.png' })
    await page.getByRole('button', { name: 'Đã gọi', exact: true }).click()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/khach-chua-goi.png' })
    await expectAccessible(page)
    latestRound = {
      state: 'WAITING',
      lines: [
        {
          name: 'Bún bò Huế',
          options: ['Tô lớn'],
          note: 'Không hành',
          quantity: 2,
          amount: 130_000,
        },
      ],
    }
    await page.reload()
    await page.getByRole('button', { name: 'Đã gọi', exact: true }).click()
    await expect(page.getByText(/^Đã gửi, chờ/)).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/khach-cho-xac-nhan.png' })
    await expectAccessible(page)
  })

  test('bàn vừa đóng', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await standIn(page)
    let reported = false
    await page.route('**/public/table', (route) =>
      route.fulfill({
        json: {
          ...guestTable,
          open: false,
          confirmed: false,
          calls: [],
          order: null,
          bill: { total: 480_000, closedAt: '2026-12-24T12:05:00Z', reported },
        },
      }),
    )
    for (const name of ['khach-bill-dong', 'khach-da-bao']) {
      await page.goto(GUEST)
      await page.getByRole('button', { name: 'Đã gọi', exact: true }).click()
      await expect(page.getByText('Quán ghi bill của bạn là')).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/${name}.png` })
      await expectAccessible(page)
      reported = true
      await page.reload()
    }
  })

  test('quán tắt gọi món bằng điện thoại', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await standIn(page)
    await page.route('**/public/table', (route) =>
      route.fulfill({ json: { ...guestTable, ordering: false, direct: false } }),
    )
    await page.goto(GUEST)
    await expect(page.getByText(/^Trang này để xem món/)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Thêm / })).toHaveCount(0)
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/khach-chi-xem.png' })
    await expectAccessible(page)
  })

  test('chưa quét mã', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/khach-chua-quet.png' })
    await expectAccessible(page)
  })
})

for (const [name, width] of [
  ['dien-thoai', 390],
  ['may-tinh', 1440],
] as const) {
  test(`tập huấn, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await standIn(page)
    const shoot = async (what: string) => {
      await page.screenshot({ animations: 'disabled', path: `preview/anh/${what}-${name}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
    }
    await page.goto('/shops/q1/stores')
    await page.getByText(/^Đang mở tới/).scrollIntoViewIfNeeded()
    await shoot('tap-huan-thiet-lap')
    await act(page, 'Làm mới', 'Việc với chỗ tập huấn')
    await expect(page.getByRole('dialog')).toBeVisible()
    await shoot('tap-huan-lam-moi')
    await page.goto('/shops/th1/tables')
    await expect(page.getByText(/^Đang tập huấn tới/)).toBeVisible()
    await shoot('tap-huan-ban')
    await page.goto('/shops/th1/tables/p1')
    await printSlip(page, 'In lại lần 2')
    await page.setViewportSize({ width: 302, height: 700 })
    await expect(page.getByText('TẬP HUẤN, KHÔNG PHẢI HÓA ĐƠN')).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: 'preview/anh/phieu-tap-huan.png' })
    await page.emulateMedia({ media: 'screen' })
    await page.setViewportSize({ width, height: 844 })
    await page.route('**/public/table', (route) =>
      route.fulfill({ json: { ...guestTable, training: true } }),
    )
    await page.goto(`http://localhost:5184/#${'A'.repeat(43)}`)
    await expect(page.getByText(/^Đang tập huấn, đơn/)).toBeVisible()
    await shoot('khach-tap-huan')
  })
}

for (const [name, width] of [
  ['may-tinh', 1440],
  ['dien-thoai', 390],
] as const) {
  test(`xem dòng cũ hơn, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await standIn(page)
    const [sample] = fixtures.stockDocuments
    await page.route('**/stock-documents?*', (route) => {
      const before = new URL(route.request().url()).searchParams.get('before')
      const from = before ? Number(before.slice(1)) + 1 : 0
      const rows = Array.from({ length: before ? 7 : 101 }, (_, i) => ({
        ...sample,
        id: `c${from + i}`,
      }))
      return route.fulfill({ json: rows })
    })
    await page.goto('/shops/q1/stock?view=documents')
    const older = page.getByRole('button', { name: 'Tải dòng cũ hơn' })
    await older.scrollIntoViewIfNeeded()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/dong-cu-${name}.png` })
    await expectNoSidewaysScroll(page)
    await expectAccessible(page)
    await older.click()
    await expect(page.getByText('1–20 trong 107')).toBeVisible()
    await expect(older).toHaveCount(0)
  })
}

test('logo và phiếu tạm tính', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await standIn(page)
  await page.goto('/shops/q1/stores')
  await act(page, 'Đổi logo')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/hop-logo.png' })
  await expectAccessible(page)
  await page.goto('/shops/q1/tables/p1')
  await expect(page.getByRole('button', { name: 'In lại lần 2' })).toBeVisible()
  await holdPrint(page)
  await page.getByRole('button', { name: 'In lại lần 2' }).click()
  await expect(page.locator('body[data-printed]')).toHaveCount(1)
  await page.setViewportSize({ width: 302, height: 700 }) // giấy cuộn 80 mm
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('ĐT: (028) 3822 1234')).toBeVisible()
  await expect(page.getByText('BẢN IN LẠI, LẦN 2')).toBeVisible()
  await page.screenshot({
    animations: 'disabled',
    fullPage: true,
    path: 'preview/anh/phieu-tam-tinh.png',
  })
  await expectOnPaper(page)
})

for (const [size, width, height] of [
  ['may-tinh', 1440, 900],
  ['dien-thoai', 390, 844],
] as const) {
  test(`quầy giá theo nhóm ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await standIn(page, 'CASHIER')
    await page.goto('/shops/q1/counter')
    await expect(page.getByText('Quét mã vạch, hoặc bấm hàng.')).toBeVisible()
    await scan(page, 'NS-THUNG')
    if (width < 1024) await page.getByRole('button', { name: 'Tính tiền' }).click()
    await page.getByRole('button', { name: 'Chọn khách' }).click()
    await page.getByLabel('Khách', { exact: true }).fill('chị nguyễn')
    await page.getByRole('button', { name: /^Chị Nguyễn/ }).click()
    await page.getByRole('button', { name: 'Chọn khách này' }).click()
    await expect(page.getByText(/^Giá Đại lý cấp một/)).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/quay-nhom-${size}.png` })
    await expectAccessible(page)
    await expectNoSidewaysScroll(page)
  })

  test(`quầy đã thu ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await standIn(page, 'CASHIER')
    await page.goto('/shops/q1/counter')
    await expect(page.getByText('Quét mã vạch, hoặc bấm hàng.')).toBeVisible()
    await scan(page, 'NS-THUNG')
    if (width < 1024) {
      await page.getByRole('button', { name: 'Tính tiền' }).click()
      await page.screenshot({ animations: 'disabled', path: 'preview/anh/quay-tinh-tien.png' })
    }
    await page.getByLabel('Khách đưa').fill('500000')
    await page.getByRole('button', { name: /^Thu / }).click()
    await expect(page.getByRole('button', { name: 'Khách tiếp theo' })).toBeVisible()
    await page.screenshot({ animations: 'disabled', path: `preview/anh/quay-xong-${size}.png` })
    await expectAccessible(page)
  })
}

for (const [name, width, height] of [
  ['may-tinh', 1440, 900],
  ['dien-thoai', 390, 844],
] as const) {
  test(`nhiều quán, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await standIn(page)
    await page.route(/\/me\/tenants$/, (route) =>
      route.fulfill({
        json: Array.from({ length: 900 }, (_, i) => ({
          id: `${(i * 7919).toString(16).padStart(8, '0')}`,
          kind: 'SHOP',
          name: i % 3 ? 'Bún bò Huế Cô Ba Nguyễn Thị Minh Khai' : `Cà phê Sân Ga ${i}`,
          role: 'MANAGER',
          roles: ['MANAGER'],
          denied: [],
          trade: 'FOOD',
          dayClosesAt: 4,
          suspended: i === 1,
        })),
      }),
    )
    const done = async (shot: string, floating = false) => {
      await expectAccessible(page, [], floating)
      await expectNoSidewaysScroll(page)
      await page.screenshot({ path: `preview/anh/${shot}-${name}.png` })
    }
    await page.goto('/')
    await expect(page.getByText('1–20 trong 900')).toBeVisible()
    await page.getByRole('button', { name: 'Trang sau' }).click()
    await expect(page.getByText('21–40 trong 900')).toBeVisible()
    await done('chon-quan')
    await page.getByLabel('Tìm cửa hàng').fill('ca phe san ga 9')
    await done('chon-quan-tim')
    await page.getByLabel('Tìm cửa hàng').press('Enter')
    // Trang chọn quán cũng có nút Tài khoản: đợi vào hẳn quán, nếu không sẽ bấm trúng nút sắp mất.
    await expect(page).toHaveURL(/\/shops\//)
    await expect(page.getByRole('heading', { level: 1, name: 'Chọn cửa hàng' })).toHaveCount(0)
    await page.getByRole('button', { name: /^Tài khoản/ }).click()
    // Có mấy nghìn quán thì đường ra vẫn phải nằm trong tầm nhìn.
    await expect(page.getByRole('menuitem', { name: 'Đăng xuất' })).toBeInViewport()
    await done('tai-khoan', true)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /^Cà phê Sân Ga/ }).click()
    await expect(page.getByRole('heading', { name: 'Mở gần đây' })).toBeVisible()
    await done('doi-quan', true)
  })
}

for (const [name, width, height] of [
  ['may-tinh', 1440, 900],
  ['may-tinh-bang', 820, 1180],
  ['dien-thoai', 390, 844],
] as const) {
  test(`chọn quán theo lĩnh vực, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await standIn(page)
    const shops = [
      ['Phở Bò Hai Lúa', 'FOOD', 'EATERY'],
      ['Bún bò Huế Cô Ba Nguyễn Thị Minh Khai, chi nhánh sân bay Tân Sơn Nhất', 'FOOD', 'EATERY'],
      ['Cà Phê Góc Phố', 'FOOD', 'CAFE'],
      ['Tạp Hóa Cô Sáu', 'RETAIL', 'GROCERY'],
      ['Điện Máy Minh Phát', 'RETAIL', 'ELECTRONICS'],
      ['Salon Tóc Mây', 'RETAIL', 'SERVICES'],
      ['Quán mở từ trước', 'FOOD', null],
    ].map(([shop, trade, line], i) => ({
      ...{ id: `q${i}`, kind: 'SHOP', name: shop, trade, line, role: 'OWNER', roles: ['OWNER'] },
      ...{ denied: [], dayClosesAt: 4, suspended: i === 3, planState: 'NONE' },
    }))
    const agency = { ...shops[0], id: 'dl', kind: 'PARTNER', name: 'Đại lý An Phát', line: null }
    await page.route(/\/me\/tenants$/, (route) => route.fulfill({ json: [...shops, agency] }))
    await page.addInitScript(() => localStorage.setItem('xem.quan-gan-day', 'q5,q1,q2,q0'))
    const done = async (shot: string, floating = false) => {
      await expectAccessible(page, [], floating)
      await expectNoSidewaysScroll(page)
      await page.screenshot({ animations: 'disabled', path: `preview/anh/${shot}-${name}.png` })
    }
    await page.goto('/')
    const recent = page.getByRole('region', { name: 'Mở gần đây' })
    await expect(recent.getByRole('link')).toHaveCount(3)
    await expect(recent.getByRole('link').first()).toContainText('Salon Tóc Mây')
    await done('chon-quan-linh-vuc')
    if (width < 1024) {
      await page.getByRole('combobox', { name: 'Lĩnh vực' }).click()
      await done('chon-quan-mo-loc', true)
      await page.getByRole('option', { name: /^Quán ăn, nhà hàng/ }).click()
    } else {
      await page.getByRole('button', { name: /^Quán ăn, nhà hàng/ }).click()
    }
    await expect(recent).toHaveCount(0)
    const results = page.getByRole('region', { name: /^Quán ăn, nhà hàng/ })
    await expect(results.getByRole('link')).toHaveCount(2)
    await done('chon-quan-da-loc')
  })
}

/** Ô chữ, ô số nào cũng gợi ý phải nhập gì. */
async function expectHints(page: Page) {
  const bare = await page
    .locator('input:visible, textarea:visible')
    .evaluateAll((fields) =>
      fields
        .filter(
          (f) =>
            !f.matches(
              '[placeholder]:not([placeholder=""]), [readonly], [type=checkbox], [type=radio], [type=file], [type=date], [type=time], [aria-hidden=true]',
            ),
        )
        .map((f) => f.getAttribute('aria-label') ?? f.id ?? f.outerHTML.slice(0, 120)),
    )
  expect(bare, 'ô nhập chưa có gợi ý').toEqual([])
  await expectRoomForNumbers(page)
  await expectTypeable(page)
}

/** Có nút bớt, thêm thì số ở giữa phải gõ được: không ai muốn bấm 30 lần. */
async function expectTypeable(page: Page) {
  const stuck = await page
    .locator('button[aria-label^="Bớt "]:visible')
    .evaluateAll((buttons) =>
      buttons
        .filter((b) => !b.parentElement?.querySelector('input:not([readonly])'))
        .map((b) => b.getAttribute('aria-label')),
    )
  expect(stuck, 'số lượng chỉ bấm được, không gõ được').toEqual([])
}

/** Ô số phải đủ chỗ cho cả số lẫn gợi ý: nút, đơn vị nằm chung ô từng chiếm hết chỗ gõ. */
async function expectRoomForNumbers(page: Page) {
  const cramped = await page.locator('input[inputmode]:visible').evaluateAll((fields) => {
    const pen = document.createElement('canvas').getContext('2d')
    return (fields as HTMLInputElement[]).flatMap((f) => {
      const css = getComputedStyle(f)
      const room =
        f.clientWidth - Number.parseFloat(css.paddingLeft) - Number.parseFloat(css.paddingRight)
      if (!pen) return ['không đo được chữ']
      pen.font = css.font
      const need = Math.max(
        24,
        pen.measureText(f.value).width,
        pen.measureText(f.placeholder).width,
      )
      const name = f.labels?.[0]?.textContent ?? f.getAttribute('aria-label') ?? f.id
      return room + 1 < need
        ? [`${name}: còn ${Math.round(room)}px, cần ${Math.round(need)}px`]
        : []
    })
  })
  expect(cramped, 'ô số không đủ chỗ').toEqual([])
}

test.describe('thực đơn dạng lưới ảnh', () => {
  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(size, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      await page.goto('/shops/q1/menu')
      await page.getByRole('button', { name: 'Lưới ảnh' }).click()
      await page.screenshot({
        animations: 'disabled',
        path: `preview/anh/thuc-don-anh-${size}.png`,
      })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
    })
  }
})

test.describe('mất kết nối', () => {
  for (const [size, [width, height]] of Object.entries(SIZES)) {
    test(size, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await standIn(page)
      await page.goto('/shops/q1/menu')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.route('**/api/**', (route) => route.abort())
      await page.evaluate(() => dispatchEvent(new Event('offline')))
      await expect(page.getByText('Mất kết nối từ')).toBeVisible()
      // Số liệu đã tải vẫn ở lại.
      await expect(page.getByText('Bún bò Huế').first()).toBeVisible()
      await page.screenshot({ animations: 'disabled', path: `preview/anh/mat-mang-${size}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)

      // Sang màn chưa tải bao giờ: nói rõ rồi tự mở khi có mạng.
      await page.evaluate(() => {
        history.pushState(null, '', '/shops/q1/staff')
        dispatchEvent(new PopStateEvent('popstate'))
      })
      await expect(page.getByText('Chưa kết nối được máy chủ')).toBeVisible({ timeout: 20_000 })
      await page.screenshot({
        animations: 'disabled',
        path: `preview/anh/mat-mang-trong-${size}.png`,
      })
      await expectAccessible(page)
      await page.unrouteAll()
      await standIn(page)
      await expect(page.getByText('Đã kết nối lại')).toBeVisible({ timeout: 15_000 })
      await expect(page.getByRole('heading', { name: 'Nhân viên' })).toBeVisible()
    })
  }
})

/** Tiệm bán lẻ không được thấy lời của quán ăn (docs/specs/TEN-8, AC4). */
test.describe('bán lẻ', () => {
  const RETAIL: Record<string, [string, MyTenantRole?, string?]> = {
    'trong-ngay': ['today'],
    quay: ['counter', 'CASHIER'],
    'hang-hoa': ['menu'],
    'hang-hoa-chi-nhanh': ['menu?store=s1'],
    'them-hang': ['menu', 'OWNER', 'Thêm hàng'],
    'them-dich-vu': ['menu', 'OWNER', 'Thêm dịch vụ'],
    'gia-si': ['menu', 'OWNER', 'Nước suối 500 ml'],
    'gia-si-nhieu-loai': ['menu?q=ao thun', 'OWNER', fixtures.sharedMenu.products[0]?.name ?? ''],
    'them-nhom': ['menu', 'OWNER', 'Thêm nhóm hàng'],
    'nhap-excel': ['menu', 'OWNER', 'Nhập từ Excel'],
    'don-hang': ['orders'],
    'don-hang-tim': ['orders?q=ao thun', 'CASHIER'],
    'mot-don': ['orders/q52'],
    'don-serial': ['orders/q60', 'CASHIER'],
    'don-dich-vu': ['orders/q61'],
    'don-nguoi-lam': ['orders/q61', 'OWNER', 'Đổi người: Gói quà, thắt nơ theo yêu cầu'],
    'bao-gia': ['quotes', 'CASHIER'],
    'bao-gia-mot': ['quotes/b1'],
    'bao-gia-qua-han': ['quotes/b3'],
    'bao-gia-gia-han': ['quotes/b3', 'OWNER', 'Gia hạn'],
    'bao-gia-ket-thuc': ['quotes/b1', 'OWNER', 'Kết thúc báo giá'],
    'quay-bao-gia': ['counter?quote=b1', 'CASHIER'],
    'quay-nguoi-lam': ['counter?add=m31&worker=w2', 'CASHIER'],
    'tra-hang': ['orders/q52?view=return', 'CASHIER'],
    'hoa-don': ['invoices'],
    'hoa-don-lay': ['orders/q52', 'CASHIER', 'Lấy hóa đơn'],
    duyet: ['approvals'],
    'canh-bao': ['alerts'],
    ca: ['shifts', 'CASHIER'],
    'bao-cao': ['reports?from=2026-12-17&to=2026-12-23'],
    'bao-cao-hang': ['reports?view=items'],
    'bao-cao-lai': ['reports?view=margin'],
    'bao-cao-nguoi': ['reports?view=staff'],
    kho: ['stock'],
    'kho-xuat': ['stock?view=movements'],
    'kho-phieu': ['stock?view=documents'],
    'nhap-hang': ['purchasing'],
    'kenh-ban': ['channels'],
    'kenh-gia': ['channels?view=prices'],
    'doi-soat': ['channels', 'OWNER', 'Shopee'],
    khach: ['customers'],
    'uu-dai': ['offers'],
    'uu-dai-diem': ['offers?view=points'],
    'gia-lich': ['offers?view=prices'],
    'gia-nhom': ['offers?view=groups'],
    'phieu-in': ['prints'],
    'phieu-in-mau': ['prints?view=templates'],
    'lich-hen': ['appointments', 'CASHIER'],
    'ghi-lich': ['appointments', 'CASHIER', 'Ghi lịch'],
    'nhan-vien': ['staff'],
    'nhat-ky': ['audit'],
    'phan-quyen': ['staff?view=rights'],
    'moi-nguoi': ['staff', 'OWNER', 'Mời nhân viên'],
    'don-web': ['web-orders'],
    'don-web-tai-xe': ['web-orders', 'DRIVER'],
    'trang-dat-hang': ['web-orders', 'OWNER', 'Trang đặt hàng'],
    'chi-nhanh': ['stores'],
    'doi-nganh': ['stores', 'OWNER', 'Đổi ngành hàng'],
    'bao-tin': ['tips', 'CASHIER'],
  }
  // Tên món, nguyên liệu mẫu là dữ liệu của quán ăn: gỡ khỏi câu trước khi soát.
  const names = JSON.stringify(Object.values(fixtures).filter((v) => typeof v !== 'function'))
  const ours = [...names.matchAll(/"((?:[^"\\]|\\.){4,})"/g)]
    .map(([, text = '']) => (JSON.parse(`"${text}"`) as string).trim())
    .sort((a, b) => b.length - a.length)
  // Tên một ngành khác trong danh sách để chọn, không phải lời nói với tiệm này.
  ours.push('Quán ăn, nhà hàng')
  for (const size of ['may-tinh', 'dien-thoai'] as const) {
    for (const [name, [path, role, button]] of Object.entries(RETAIL)) {
      test(`${name}, ${size}`, async ({ page }) => {
        const [width, height] = SIZES[size]
        await page.setViewportSize({ width, height })
        await standIn(page, role, false, 'RETAIL')
        await page.goto(`/shops/q1/${path}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        if (button) await act(page, button)
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({
          animations: 'disabled',
          path: `preview/anh/le-${name}-${size}.png`,
        })
        const said = await page.evaluate(() => {
          const texts: string[] = []
          const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
          while (walk.nextNode()) texts.push(walk.currentNode.textContent ?? '')
          for (const el of document.querySelectorAll('[aria-label], [placeholder], [title]')) {
            for (const a of ['aria-label', 'placeholder', 'title'])
              texts.push(el.getAttribute(a) ?? '')
          }
          return texts.map((t) => t.trim())
        })
        const FOOD = /(?<!\p{L})(món|quán|thực đơn|bếp|nấu|phục vụ|tại bàn|sơ đồ bàn)(?!\p{L})/iu
        const strange = said.filter(
          (t) =>
            FOOD.test(t) && FOOD.test(ours.reduce((left, name) => left.replaceAll(name, ''), t)),
        )
        expect([...new Set(strange)], 'lời của quán ăn ở tiệm bán lẻ').toEqual([])
        await expectNoSidewaysScroll(page)
        await expectHints(page)
        await expectAccessible(page)
      })
    }
  }
})

for (const [size, [width, height]] of Object.entries(SIZES)) {
  test.describe(`cấu hình quán, ${size}`, () => {
    test.use({ viewport: { width, height } })
    const shot = async (page: Page, name: string) => {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ animations: 'disabled', path: `preview/anh/${name}-${size}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
    }
    const dialog = (page: Page) => page.getByRole('dialog')

    test('tìm, đã chỉnh', async ({ page }) => {
      await standIn(page)
      await page.goto('/shops/q1/settings')
      await page.getByRole('button', { name: /^Đã chỉnh/ }).click()
      await expect(page.getByLabel('Đơn chờ nhận hết hạn sau')).toBeVisible()
      await shot(page, 'thiet-lap-da-chinh')
      await page.getByLabel('Tìm thiết lập').fill('giao')
      await expect(page.getByRole('region', { name: 'Ở màn khác' })).toBeVisible()
      await shot(page, 'thiet-lap-tim')
      await page.getByLabel('Tìm thiết lập').fill('')
      await page.keyboard.press('ControlOrMeta+k')
      await page.getByLabel('Tìm mục, đơn, bàn, thiết lập').fill('in')
      await expect(page.getByText('Thiết lập', { exact: true }).last()).toBeVisible()
      await shot(page, 'tim-nhanh-thiet-lap')
    })

    test('trợ lý', async ({ page }) => {
      await standIn(page)
      await page.goto('/shops/q1/settings')
      await page.getByRole('button', { name: 'Trợ lý' }).click()
      await page.getByRole('radio', { name: 'Có quản lý trực' }).check()
      await page.getByRole('radio', { name: 'Mang đi' }).check()
      await page.getByRole('radio', { name: 'Trang web riêng' }).check()
      await page.getByRole('radio', { name: '02:00' }).check()
      await shot(page, 'tro-ly-hoi')
      await page.getByRole('button', { name: 'Xem thay đổi' }).click()
      await expect(dialog(page).getByRole('list', { name: 'Sẽ đổi' })).toBeVisible()
      await dialog(page).getByRole('checkbox').first().click()
      await shot(page, 'tro-ly-xem')
    })

    test('lịch sử, trả về', async ({ page }) => {
      await standIn(page)
      await page.goto('/shops/q1/settings?view=history')
      const open = (name: string) =>
        page.getByRole('button', { name, exact: true }).filter({ visible: true }).click()
      await open('Mẫu in Tạm tính')
      await shot(page, 'lich-su-mau-in')
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
      await open('Mức nghiệp vụ')
      await page.getByRole('button', { name: 'Trả về bản trước' }).click()
      await dialog(page).getByRole('checkbox').first().click()
      await expect(page.getByRole('button', { name: 'Trả về 2 mức' })).toBeVisible()
      await shot(page, 'lich-su-tra-ve')
    })

    test('chép cấu hình', async ({ page }) => {
      await standIn(page)
      await page.goto('/shops/q1/settings')
      await act(page, 'Chép sang cửa hàng khác')
      await shot(page, 'chep-chon')
      await page.getByRole('button', { name: 'Xem trước' }).click()
      await expect(dialog(page).getByText(/^Đã giống/)).toBeVisible()
      await shot(page, 'chep-xem')
    })
  })
}

test('đổi thiết lập: thanh lưu, mức sai', async ({ page }) => {
  for (const [name, width] of [
    ['', 1440],
    ['-dien-thoai', 390],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    await standIn(page)
    await page.goto('/shops/q1/settings?part=web&store=s1')
    await page.getByLabel('Đơn chờ nhận hết hạn sau').fill('300')
    await page.getByLabel('Khách hẹn trước tối đa').fill('14')
    await page.getByRole('button', { name: 'Xem mức sai' }).focus()
    await page.screenshot({
      animations: 'disabled',
      path: `preview/anh/thiet-lap-dang-sua${name}.png`,
    })
    await expectAccessible(page)
    await expectNoSidewaysScroll(page)
  }
})

for (const [size, [width, height]] of Object.entries(SIZES)) {
  test(`còn món chưa gửi mà rời màn thì hỏi bằng hộp của Omnistock ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    // Hộp của trình duyệt mà hiện ra là hỏng.
    page.on('dialog', (d) => {
      throw new Error(`Hộp của trình duyệt: ${d.message()}`)
    })
    await standIn(page, SCREENS['goi-mon']?.[1])
    await page.goto(`/shops/q1/${SCREENS['goi-mon']?.[0]}`)
    const picked = page.getByRole('button', { name: /^Bún bò Huế 55/ })
    await picked.click()
    const url = page.url()
    const away = page.getByRole('navigation', { name: 'Chính' }).getByRole('link', {
      name: 'Đơn hàng',
    })
    const ask = page.getByRole('alertdialog', { name: 'Bỏ các món này?' })
    await away.click()
    await expect(ask).toContainText('Món đã chọn chưa gửi bếp.')
    await expectAccessible(page)
    await page.screenshot({
      animations: 'disabled',
      path: `preview/anh/hoi-truoc-khi-roi-${size}.png`,
    })
    await ask.getByRole('button', { name: 'Ở lại' }).click()
    await expect(ask).toHaveCount(0)
    expect(page.url()).toBe(url)
    await away.click()
    await ask.getByRole('button', { name: 'Bỏ món' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Đơn hàng' })).toBeVisible()
  })
}

/** Không chữ nào ra ngoài vùng in được: mất một con số là phiếu sai. */
async function expectOnPaper(page: Page) {
  const lost = await page.locator('.slip-room .slip').evaluate((slip) => {
    const { paddingLeft, paddingRight } = getComputedStyle(slip)
    const box = slip.getBoundingClientRect()
    const left = box.left + Number.parseFloat(paddingLeft) - 1
    const right = box.right - Number.parseFloat(paddingRight) + 1
    return [...slip.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && (r.left < left || r.right > right)
      })
      .map((el) => el.textContent)
  })
  expect(lost).toEqual([])
}

const SLIPS = {
  'Tạm tính': 'tam-tinh',
  'Thanh toán': 'thanh-toan',
  'Phiếu bếp': 'bep',
  'Giao hàng': 'giao-hang',
  'Trả hàng': 'tra-hang',
  'Thu, chi': 'thu-chi',
  'Đóng ca': 'dong-ca',
  'Phiếu kho': 'kho',
  'Báo giá': 'bao-gia',
}
const PAPERS = {
  '58 mm': ['58', 58],
  '80 mm': ['80', 80],
  A5: ['a5', 128],
  A4: ['a4', 182],
} as const

for (const [name, file] of Object.entries(SLIPS)) {
  test(`phiếu in ${file}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await standIn(page)
    await page.goto('/shops/q1/prints?view=templates')
    if (name !== 'Tạm tính') {
      await page.getByRole('combobox', { name: 'Loại phiếu' }).click()
      await page.getByRole('option', { name }).click()
    }
    for (const [paper, [suffix, mm]] of Object.entries(PAPERS)) {
      await page.getByRole('radio', { name: paper }).check()
      await holdPrint(page)
      await page.getByRole('button', { name: 'In thử' }).click()
      await expect(page.locator('body[data-printed]')).toHaveCount(1)
      await page.setViewportSize({ width: Math.ceil((mm * 96) / 25.4), height: 400 })
      await page.emulateMedia({ media: 'print' })
      await expect(page.locator('.slip-room').getByText('IN THỬ')).toBeVisible()
      await expectOnPaper(page)
      await page.screenshot({
        animations: 'disabled',
        fullPage: true,
        path: `preview/anh/giay-${file}-${suffix}.png`,
      })
      await page.emulateMedia({ media: 'screen' })
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.evaluate(() => dispatchEvent(new Event('afterprint')))
      await expect(page.locator('.slip-room')).toHaveCount(0)
    }
  })
}

for (const [size, [width, height]] of Object.entries(SIZES)) {
  test(`sửa bố cục phiếu, ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await standIn(page)
    await page.goto('/shops/q1/prints?view=templates')
    const shot = async (name: string) => {
      await page.screenshot({
        animations: 'disabled',
        path: `preview/anh/bo-cuc-${name}-${size}.png`,
      })
      // Danh sách thả xuống nằm ngoài các vùng của trang theo thiết kế của Base UI.
      if ((await page.getByRole('menu').count()) === 0) await expectAccessible(page)
      await expectNoSidewaysScroll(page)
    }
    await page.getByRole('button', { name: 'Thêm khối' }).click()
    await shot('them')
    await page.getByRole('menuitem', { name: 'Dòng chữ' }).click()
    await page.keyboard.type('Cảm ơn ')
    await page.getByRole('button', { name: 'Chèn biến' }).click()
    await shot('bien')
    await page.getByRole('menuitem', { name: 'Tên khách' }).click()
    await expect(page.getByRole('textbox', { name: 'Nội dung dòng chữ' })).toContainText(
      'Tên khách',
    )
    await page.keyboard.type(', hẹn gặp lại')
    await shot('soan')
    if (width < 1024) {
      await page.getByRole('button', { name: 'Xem trước' }).click()
      await shot('xem')
    }
  })
}

for (const [name, file] of [
  ['Tạm tính', 'tam-tinh'],
  ['Báo giá', 'bao-gia'],
] as const) {
  test(`phiếu có bố cục riêng, chữ dài, ${file}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await standIn(page)
    await page.route('**/print-templates', (route) =>
      route.fulfill({
        json: fixtures.printTemplates.map((t) => ({
          ...t,
          layout: t.layout.length ? [...t.layout, ...fixtures.ownBlocks] : [],
        })),
      }),
    )
    await page.goto('/shops/q1/prints?view=templates')
    if (name !== 'Tạm tính') {
      await page.getByRole('combobox', { name: 'Loại phiếu' }).click()
      await page.getByRole('option', { name }).click()
    }
    await page.getByRole('combobox', { name: 'Dữ liệu mẫu' }).click()
    await page.getByRole('option', { name: 'Tên món dài' }).click()
    for (const [paper, [suffix, mm]] of Object.entries(PAPERS)) {
      await page.getByRole('radio', { name: paper }).check()
      await holdPrint(page)
      await page.getByRole('button', { name: 'In thử' }).click()
      await expect(page.locator('body[data-printed]')).toHaveCount(1)
      await page.setViewportSize({ width: Math.ceil((mm * 96) / 25.4), height: 400 })
      await page.emulateMedia({ media: 'print' })
      await expect(page.locator('.slip-room').getByText('Khongdaucach')).toBeVisible()
      await expectOnPaper(page)
      await page.screenshot({
        animations: 'disabled',
        fullPage: true,
        path: `preview/anh/giay-rieng-${file}-${suffix}.png`,
      })
      await page.emulateMedia({ media: 'screen' })
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.evaluate(() => dispatchEvent(new Event('afterprint')))
      await expect(page.locator('.slip-room')).toHaveCount(0)
    }
  })
}

for (const [size, [width, height]] of Object.entries(SIZES)) {
  test.describe(`vé buffet, ${size}`, () => {
    test.use({ viewport: { width, height } })
    test.beforeEach(async ({ page }) => {
      await standIn(page)
      await page.route('**/stores/*/rules', (route) =>
        route.fulfill({ json: { ...fixtures.storeRules, hidden: [] } }),
      )
      await page.route('**/stores/*/menu', (route) => route.fulfill({ json: fixtures.buffetMenu }))
      await page.route('**/floor', (route) => route.fulfill({ json: fixtures.buffetFloor }))
    })
    const shot = async (page: Page, name: string) => {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ animations: 'disabled', path: `preview/anh/ve-${name}-${size}.png` })
      await expectNoSidewaysScroll(page)
      await expectAccessible(page)
    }

    test('khai loại vé', async ({ page }) => {
      await page.goto('/shops/q1/menu?view=buffets')
      await expect(page.getByRole('button', { name: 'Buffet lẩu nướng 299' })).toBeVisible()
      await shot(page, 'loai')
      await page.getByRole('button', { name: 'Buffet lẩu nướng 299' }).click()
      await expect(page.getByLabel('Tên loại vé')).toHaveValue('Buffet lẩu nướng 299')
      await shot(page, 'sua')
    })

    test('sơ đồ bàn', async ({ page }) => {
      await page.goto('/shops/q1/tables')
      await expect(page.getByText('Hết giờ', { exact: true }).first()).toBeVisible()
      await shot(page, 'so-do')
    })

    test('bàn thiếu vé: bán thêm, đổi vé, thêm giờ, đóng', async ({ page }) => {
      await page.goto('/shops/q1/tables/pvet')
      const strip = page.getByRole('region', { name: 'Vé buffet' })
      await expect(strip).toContainText('6 khách, 4 vé')
      await expect(strip).toContainText('Thiếu 2 vé')
      await shot(page, 'ban')
      await strip.getByRole('button', { name: 'Bán thêm vé' }).click()
      await page.getByRole('button', { name: /^Thêm Người lớn/ }).click()
      await page.getByRole('button', { name: /^Thêm Người lớn/ }).click()
      await shot(page, 'ban-them')
      await page.keyboard.press('Escape')
      await act(page, 'Đổi loại vé', 'Việc khác với vé')
      await expect(page.getByRole('dialog')).toContainText('Mỗi khách')
      await shot(page, 'doi')
      await page.keyboard.press('Escape')
      await act(page, 'Thêm giờ', 'Việc khác với vé')
      await page.getByRole('radio', { name: 'Lý do khác' }).check()
      await shot(page, 'them-gio')
    })

    test('gọi món theo vé', async ({ page }) => {
      await page.goto('/shops/q1/tables/pvet?view=add-items')
      const dish = page.getByRole('button', { name: /^Bún bò Huế Trong vé/ })
      await dish.click()
      await expect(page.getByRole('button', { name: /^Người lớn/ })).toHaveCount(0)
      await shot(page, 'goi-mon')
    })

    test('bàn chưa có vé, hết giờ', async ({ page }) => {
      const { session } = fixtures
      let buffet: unknown = null
      await page.route('**/sessions/p1', (route) => route.fulfill({ json: { ...session, buffet } }))
      await page.goto('/shops/q1/tables/p1')
      await page.getByRole('button', { name: 'Bán vé', exact: true }).click()
      await page.getByRole('radio', { name: 'Buffet lẩu nướng 299' }).check()
      await page.getByRole('button', { name: /^Thêm Người lớn/ }).click()
      await expect(page.getByText(/^Món gọi trước khi mua vé vẫn tính tiền/)).toBeVisible()
      await shot(page, 'ban-moi')
      buffet = fixtures.buffetAt(0)
      await page.reload()
      await expect(page.getByRole('region', { name: 'Vé buffet' })).toContainText('Hết giờ')
      await shot(page, 'het-gio')
    })

    test('khách quét QR', async ({ page }) => {
      let table: object = { ...guestTable, order: null, bill: null, calls: [] }
      await page.route('**/public/menu', (route) =>
        route.fulfill({ json: fixtures.buffetGuestMenu }),
      )
      await page.route('**/public/table', (route) => route.fulfill({ json: table }))
      await page.goto(`http://localhost:5184/#${'A'.repeat(43)}`)
      await expect(page.getByText('Gọi nhân viên để mua vé.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Thêm Bún bò Huế' })).toHaveCount(0)
      await shot(page, 'khach-chua-mua')
      table = { ...table, buffet: fixtures.buffetAt(75) }
      await page.reload()
      await expect(page.getByText(/còn 75 phút/)).toBeVisible()
      await page.getByRole('button', { name: 'Thêm Bún bò Huế' }).click()
      await shot(page, 'khach')
      table = { ...table, buffet: fixtures.buffetAt(10) }
      await page.reload()
      await expect(page.getByText(/^Hết giờ gọi món theo vé/)).toBeVisible()
      await shot(page, 'khach-het-gio')
    })

    test('báo cáo có vé', async ({ page }) => {
      await page.route('**/sales-report?*', (route) => {
        const at = new URL(route.request().url()).searchParams
        const report = fixtures.salesReport(at.get('from') ?? '', at.get('to') ?? '')
        return route.fulfill({
          json: {
            ...report,
            buffets: [
              {
                planId: 'v1',
                name: 'Buffet lẩu nướng 299',
                tickets: 214,
                amount: 58_420_000,
                dishes: 1_930,
              },
              {
                planId: 'v2',
                name: 'Buffet hải sản cao cấp cuối tuần, gồm tôm hùm và hàu sữa',
                tickets: 36,
                amount: 21_564_000,
                dishes: 402,
              },
            ],
          },
        })
      })
      await page.goto('/shops/q1/reports?from=2026-12-17&to=2026-12-23')
      await page.getByRole('region', { name: 'Vé buffet' }).scrollIntoViewIfNeeded()
      await shot(page, 'bao-cao')
    })
  })
}

test('phiếu in của bàn buffet', async ({ page }) => {
  await standIn(page)
  await page.goto('/shops/q1/tables/pvet')
  await printSlip(page, 'In tạm tính')
  await page.setViewportSize({ width: 302, height: 700 })
  await expect(page.getByText('Món theo vé: 5 phần')).toBeVisible()
  await expect(page.getByText(/^1× Gỏi cuốn tôm thịt/).filter({ visible: true })).toHaveCount(1)
  await page.screenshot({ animations: 'disabled', path: 'preview/anh/ve-phieu.png' })
})
