import type { MyTenantRole, MyTenantTrade } from '@/api/generated/api'
import { say, sayFor, servesFood } from '@/lib/wording'
import type { Right } from '@/session/rights'

/** `limited`: làm được nhưng có giới hạn ghi ở dòng phụ. `own`: chỉ với việc giao cho chính mình. */
export type Level = 'yes' | 'limited' | 'own' | 'no'

export type Duty = {
  id: string
  label: string
  /** Giới hạn hoặc điều cần biết, một dòng. */
  note?: string
  levels: Record<MyTenantRole, Level>
  /** Tắt được ở vai trò riêng (docs/specs/TEN-11). Không có thì chỉ chủ quán làm. */
  right?: Right
  /** Chỉ nơi có bàn, có bếp. */
  food?: true
}

export const AREAS = ['sell', 'money', 'goods', 'guests', 'manage'] as const
export type Area = (typeof AREAS)[number]
export const AREA_NAMES: Record<Area, string> = {
  sell: 'Bán hàng',
  money: 'Tiền',
  goods: 'Hàng và kho',
  guests: 'Khách hàng',
  manage: 'Quản lý',
}

const ORDER: MyTenantRole[] = [
  'OWNER',
  'MANAGER',
  'CASHIER',
  'WAITER',
  'KITCHEN',
  'WAREHOUSE',
  'DRIVER',
]
const MARKS: Record<string, Level> = { '+': 'yes', '~': 'limited', o: 'own', '.': 'no' }

type More = { note?: string; food?: true }

/** `marks`: mỗi vai trò một dấu, theo thứ tự của `ORDER`. */
const duty = (
  name: string | [id: string, right: Right],
  marks: string,
  label: string,
  more: More = {},
): Duty => ({
  ...(typeof name === 'string' ? { id: name } : { id: name[0], right: name[1] }),
  label,
  levels: Object.fromEntries(
    ORDER.map((r, i) => [r, MARKS[marks[i] ?? '.'] ?? 'no']),
  ) as Duty['levels'],
  ...more,
})

/**
 * Ma trận phân quyền, cùng nội dung với docs/08-nghiep-vu-chuan.md mục 9. Chỉ để đọc: API tự kiểm
 * quyền. `e2e/rights.spec.ts` gọi API bằng từng vai trò để chắc bảng này nói đúng.
 */
export function duties(trade: MyTenantTrade): Record<Area, Duty[]> {
  const all: Record<Area, Duty[]> = {
    sell: [
      duty(['table', 'TABLE'], '++++...', 'Mở, chuyển, gộp bàn', { food: true }),
      duty(['order', 'ORDER'], '++++...', sayFor('Gọi món, tạo đơn', 'Tạo đơn mang đi, đơn giao')),
      duty(['counter', 'COUNTER'], '+++....', 'Bán tại quầy'),
      duty(['bill', 'BILL'], '++++...', 'In tạm tính, tách và chuyển bill'),
      duty(['served', 'SERVED'], '++++...', 'Báo đã mang món ra', { food: true }),
      duty(['cook', 'COOK'], '++..+..', 'Nhận nấu, báo món xong', { food: true }),
      duty(['guest-round', 'GUEST_ROUND'], '++++...', 'Nhận lượt khách gọi qua mã QR', {
        food: true,
      }),
      duty(['web-order', 'WEB_ORDER'], '++++...', 'Nhận, từ chối đơn web, giao tài xế'),
      duty(['delivered', 'DELIVERED'], '+++o..o', 'Báo đơn đã giao, không giao được', {
        note: sayFor('Phục vụ, tài xế: chỉ đơn mình đi giao', 'Tài xế: chỉ đơn mình đi giao'),
      }),
      duty(['seat', 'SEAT'], '++++...', 'Xem đặt bàn, nhận khách', {
        note: 'Phục vụ không thấy số điện thoại',
        food: true,
      }),
      duty(['booking', 'BOOKING'], '+++....', 'Ghi, hủy đặt bàn', { food: true }),
      duty(['appointment', 'APPOINTMENT'], '+++....', 'Ghi, hủy lịch hẹn'),
      duty(['quote', 'QUOTE'], '+++....', 'Lập báo giá'),
      duty(['cancel-ask', 'CANCEL_ASK'], '++++...', say('Xin hủy món đã gửi'), {
        note: 'Người khác duyệt mới hủy',
      }),
      duty(['cancel-decide', 'CANCEL_DECIDE'], '++..~..', say('Duyệt hủy món'), {
        note: sayFor('Bếp: chỉ món chưa nấu, bill chưa in', 'Không tự duyệt việc mình xin'),
      }),
      duty(['clock', 'CLOCK'], '++.....', 'Sửa giờ chơi đã ghi', { food: true }),
      duty(['buffet-extend', 'BUFFET_EXTEND'], '++.....', 'Thêm giờ ăn buffet', { food: true }),
    ],
    money: [
      duty(['shift', 'SHIFT'], '+++....', 'Thu tiền, mở và đóng ca của mình'),
      duty(['day', 'DAY'], '++.....', 'Xem sổ ngày, đóng ca của người khác'),
      duty(['discount', 'DISCOUNT'], '+~~....', say('Giảm giá, tặng món'), {
        note: 'Trong mức chủ quán đặt',
      }),
      duty(['discount-decide', 'DISCOUNT_DECIDE'], '+~.....', 'Duyệt giảm giá vượt mức', {
        note: 'Vượt cả mức của quản lý thì chủ quán duyệt',
      }),
      duty(['surcharge', 'SURCHARGE'], '++.....', 'Bỏ phụ thu cho một đơn'),
      duty(['refund', 'RETURN'], '+++....', 'Xin hoàn tiền, đổi trả', {
        note: 'Người khác duyệt mới trả tiền',
      }),
      duty(['cash-move', 'CASH_MOVE'], '+++....', 'Ghi thu chi ngoài bán hàng', {
        note: 'Chờ duyệt, trừ khoản chi nhỏ trong mức',
      }),
      duty(['money-decide', 'MONEY_DECIDE'], '++.....', 'Duyệt hoàn tiền, đổi trả, thu chi', {
        note: 'Không tự duyệt việc mình xin',
      }),
      duty(['credit', 'CREDIT'], '++~....', 'Ghi nợ cho khách', {
        note: 'Thu ngân: chỉ khi khách không có nợ quá hạn',
      }),
      duty(['debt', 'DEBT'], '+++....', 'Thu nợ của khách'),
      duty(['deposit', 'DEPOSIT'], '+++....', 'Nhận cọc, trừ cọc, xin trả cọc'),
      duty(['deposit-keep', 'DEPOSIT_KEEP'], '++.....', 'Giữ cọc của khách bỏ hẹn'),
      duty(['drawer', 'DRAWER'], '++.....', 'Thêm, sửa ngăn tiền'),
      duty(['payout', 'PAYOUT'], '++.....', 'Đối soát tiền với sàn'),
      duty(['channel-import', 'CHANNEL_IMPORT'], '++.....', 'Nhập đơn từ file sàn'),
      duty(['invoice-ask', 'INVOICE_ASK'], '+++....', 'Ghi yêu cầu xuất hóa đơn'),
      duty(['invoice', 'INVOICE'], '++.....', 'Xem danh sách, ghi số hóa đơn'),
      duty('discount-policy', '+......', 'Đặt mức giảm giá, làm tròn, phí phục vụ'),
    ],
    goods: [
      duty(['sold-out', 'SOLD_OUT'], '+++.+..', say('Báo hết món')),
      duty(['shared-menu', 'MENU'], '+~.....', say('Sửa thực đơn, giá chung'), {
        note: say('Quản lý: phải phụ trách mọi cửa hàng'),
      }),
      duty(['store-price', 'STORE_PRICE'], '++.....', say('Đặt giá riêng của cửa hàng'), {
        note: 'Chủ quán tắt được ở Thiết lập',
      }),
      duty(['receipt', 'STOCK_IN'], '++...+.', 'Nhập hàng, kiểm kê, chuyển kho', {
        note: 'Kho không thấy số tồn',
      }),
      duty(['issue', 'STOCK_OUT'], '++..++.', 'Lập phiếu xuất hỏng, mất, dùng nội bộ', {
        note: 'Chờ duyệt, trừ khi chủ quán lập',
      }),
      duty(['stock-card', 'STOCK_VIEW'], '++.....', 'Xem số tồn, thẻ kho'),
      duty(['stock-decide', 'STOCK_DECIDE'], '++.....', 'Duyệt phiếu xuất, kiểm kê', {
        note: 'Không tự duyệt phiếu mình lập',
      }),
      duty(['purchase', 'PURCHASE'], '++.....', 'Đặt hàng, ghi giá nhập, trả nhà cung cấp'),
      duty(['recipe', 'RECIPE'], '+~.....', 'Sửa công thức, giá vốn', {
        note: say('Quản lý: phải phụ trách mọi cửa hàng'),
      }),
      duty('supplier-debt', '+......', 'Điều chỉnh nợ nhà cung cấp'),
    ],
    guests: [
      duty(['lookup', 'LOOKUP'], '+++....', 'Tra khách theo số điện thoại'),
      duty(['customers', 'CUSTOMERS'], '++.....', 'Xem danh sách khách, đặt mức được nợ'),
      duty('customer-debt', '+......', 'Điều chỉnh nợ, xóa thông tin khách'),
      duty('voucher', '+......', 'Tạo voucher, đặt chương trình điểm'),
    ],
    manage: [
      duty(['reports', 'REPORTS'], '++.....', 'Xem báo cáo doanh thu, lãi'),
      duty(['alerts', 'ALERTS'], '++.....', 'Xem, kết luận cảnh báo', {
        note: 'Quản lý không thấy cảnh báo về mình, tin nhân viên báo',
      }),
      duty(['staff', 'STAFF'], '+~.....', 'Mời, sửa, ngừng nhân viên', {
        note: 'Quản lý: chỉ vai trò dưới mình',
      }),
      duty(['worker-pay', 'WORKER_PAY'], '++.....', 'Chốt hoa hồng người làm'),
      duty(['table-setup', 'TABLE_SETUP'], '++.....', 'Sắp bàn, đổi mã QR', { food: true }),
      duty(['web-shop', 'WEB_SHOP'], '++.....', 'Mở trang đặt hàng, đặt phí giao'),
      duty(['print-setup', 'PRINT_SETUP'], '++.....', 'Sửa mẫu in'),
      duty('audit', '+......', 'Xem nhật ký'),
      duty('settings', '+......', say('Đổi thiết lập, thêm cửa hàng, logo')),
      duty('shop-role', '+......', 'Đặt vai trò riêng'),
    ],
  }
  if (servesFood(trade)) return all
  return Object.fromEntries(AREAS.map((a) => [a, all[a].filter((d) => !d.food)])) as typeof all
}

const RANK: Level[] = ['no', 'own', 'limited', 'yes']

/** Gộp nhiều việc thì lấy mức cao nhất; quyền chủ quán đã bớt thì không còn. */
export const levelOf = (
  d: Duty,
  who: { roles: readonly MyTenantRole[]; denied: readonly Right[] },
): Level =>
  d.right && who.denied.includes(d.right)
    ? 'no'
    : who.roles.reduce<Level>(
        (best, r) => (RANK.indexOf(d.levels[r]) > RANK.indexOf(best) ? d.levels[r] : best),
        'no',
      )
