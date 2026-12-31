import type { ReactNode } from 'react'
import type { OrderLineView, OrderView, ShiftView } from '@/api/generated/api'
import { say, sayFor } from '@/lib/wording'
import type { PrintKind } from './labels'
import type { Printed } from './slip'
import {
  BillSlip,
  CashSlip,
  DeliverySlip,
  KitchenSlip,
  QuoteSlip,
  ReceiptSlip,
  ReturnSlip,
  ShiftSlip,
  type SlipMember,
  StockSlip,
} from './slips'

/** Dữ liệu mẫu để xem trước và in thử. */
export type Sample = 'REGULAR' | 'WALK_IN' | 'LONG'
export const SAMPLE_NAMES: Record<Sample, string> = {
  REGULAR: 'Khách quen',
  WALK_IN: 'Khách lẻ',
  get LONG() {
    return say('Tên món dài')
  },
}

const AT = '2026-01-05T05:30:00Z'

function line(id: string, name: string, quantity: number, unitPrice: number): OrderLineView {
  return {
    id,
    roundId: 'mau',
    name,
    options: [],
    unitPrice,
    quantity,
    amount: quantity * unitPrice,
    status: 'SERVED',
    goods: false,
    wasted: false,
    sentAt: AT,
    service: false,
    ticket: false,
    replaced: false,
  }
}

export const SAMPLE_PRINT: Printed = {
  number: 1,
  printedBy: 'Nguyễn Thị Lan',
  printedAt: AT,
}

const LONG = () =>
  sayFor(
    'Lẩu thái hải sản tôm mực cá viên thêm mì và rau',
    'Nước giặt túi hương hoa cho máy cửa trước 3,6 kg',
  )

/** Một món tên thật dài và chữ không có dấu cách: hai thứ hay làm vỡ phiếu. */
const longest = () => [
  line('3', `${LONG()}, ${LONG().toLocaleLowerCase('vi')}`, 12, 1_285_000),
  line('4', 'SUPERCALIFRAGILISTICEXPIALIDOCIOUS-KHONG-DAU-CACH-2026', 1, 45_000),
]

function order(sample: Sample = 'REGULAR'): OrderView {
  const first = line('1', LONG(), 1, 285_000)
  const more = sample === 'LONG' ? longest() : []
  return {
    id: 'mau',
    number: 128,
    kind: sayFor('DINE_IN', 'COUNTER') as OrderView['kind'],
    channel: 'DIRECT',
    label: sayFor('Bàn 5', 'Đơn 128'),
    status: 'OPEN',
    businessDate: '2026-01-05',
    openedAt: AT,
    subtotal: 345_000,
    servicePercent: 0,
    serviceFee: 0,
    surcharge: 0,
    timeCharge: 0,
    total: 310_500,
    paid: 0,
    refunded: 0,
    due: 310_500,
    billPrints: 1,
    awaitingReturn: false,
    bills: [],
    discounts: [
      {
        id: 'mau',
        kind: 'MANUAL',
        percent: 10,
        value: 34_500,
        reason: 'REGULAR_CUSTOMER',
        pending: false,
      },
    ],
    lines: [
      { ...first, options: sayFor('Ít cay', '') ? [sayFor('Ít cay', '')] : [] },
      line('2', sayFor('Trà đá', 'Khăn giấy'), 4, 15_000),
      ...more,
    ],
  }
}

const MEMBERS: Record<Sample, SlipMember | undefined> = {
  REGULAR: {
    name: 'Chị Hạnh',
    line: 'Khách Chị Hạnh: có 120 điểm, bill này tích 31',
    points: 120,
    earned: 31,
  },
  WALK_IN: undefined,
  LONG: {
    name: 'Công Tằng Tôn Nữ Nguyễn Thị Phương Thảo Hạnh Nguyên',
    line: 'Khách Công Tằng Tôn Nữ Nguyễn Thị Phương Thảo Hạnh Nguyên: có 1.250.000 điểm, bill này tích 1.550',
    points: 1_250_000,
    earned: 1_550,
  },
}

const shift = (): ShiftView => ({
  id: 'mau',
  drawerName: 'Quầy',
  cashier: 'Nguyễn Thị Lan',
  businessDate: '2026-01-05',
  openingCash: 1_000_000,
  openedAt: '2026-01-05T00:00:00Z',
  closedAt: '2026-01-05T08:00:00Z',
  result: {
    sales: 4_250_000,
    payIns: 0,
    payOuts: 120_000,
    refunds: 0,
    safeDrops: 3_000_000,
    expected: 2_130_000,
    counted: 2_120_000,
    difference: -10_000,
    roundedOff: 0,
    onCredit: 0,
    byChannel: 0,
    debtPaid: 0,
    depositsIn: 0,
    depositsOut: 0,
    byDeposit: 0,
  },
  movements: [],
})

export function sampleOf(kind: PrintKind, sample: Sample = 'REGULAR'): ReactNode {
  const sold = order(sample)
  const member = MEMBERS[sample]
  switch (kind) {
    case 'BILL':
      return <BillSlip order={sold} member={member} />
    case 'RECEIPT':
      return (
        <ReceiptSlip
          order={{ ...sold, status: 'COMPLETED', paid: sold.total, due: 0 }}
          member={member}
          payments={[
            {
              id: 'mau',
              method: 'CASH',
              amount: sold.total,
              roundedOff: 0,
              tendered: 500_000,
              change: 189_500,
              fromReturn: false,
              createdAt: AT,
              refunds: [],
            },
          ]}
        />
      )
    case 'KITCHEN':
      return (
        <KitchenSlip
          label={sold.label}
          sentAt={AT}
          lines={sold.lines.map((l, i) =>
            i === 0 ? { ...l, note: 'Dị ứng đậu phộng, đừng rắc lạc' } : l,
          )}
        />
      )
    case 'DELIVERY':
      return (
        <DeliverySlip
          order={{
            ...sold,
            kind: 'DELIVERY',
            label: 'Đơn giao 128',
            surcharge: 20_000,
            total: 330_500,
            due: 330_500,
          }}
          web={{
            id: 'mau',
            state: 'PREPARING',
            delivery: true,
            guestName: member?.name ?? null,
            phone: '0900 000 000',
            address: '25 Nguyễn Trãi, Thanh Xuân, Hà Nội',
            addressDetail: 'Tầng 3, gọi trước khi lên',
            lines: [],
            deliveryFee: 20_000,
            dueAt: AT,
            driverName: 'Trần Văn Tài',
            total: 330_500,
            placedAt: AT,
            expiresAt: AT,
          }}
        />
      )
    case 'RETURN':
      return (
        <ReturnSlip
          held={false}
          returned={{
            id: 'mau',
            orderId: 'mau',
            orderLabel: sold.label,
            status: 'APPROVED',
            amount: 13_500,
            toCustomer: 13_500,
            toDebt: 0,
            reason: 'CHANGED_MIND',
            requestedBy: 'Nguyễn Thị Lan',
            requestedAt: AT,
            lines: [
              {
                name: sold.lines[1]?.name ?? '',
                options: [],
                quantity: 1,
                amount: 13_500,
                condition: 'RESELLABLE',
              },
            ],
            canDecide: false,
          }}
        />
      )
    case 'CASH_MOVE':
      return (
        <CashSlip
          shift={shift()}
          movement={{
            id: 'mau',
            kind: 'PAY_OUT',
            amount: 120_000,
            reason: 'Mua đá viên và nước rửa chén',
            status: 'APPROVED',
            allowed: false,
            createdAt: AT,
          }}
        />
      )
    case 'SHIFT':
      return <ShiftSlip shift={shift()} />
    case 'STOCK':
      return (
        <StockSlip
          document={{
            id: 'mau',
            kind: 'RECEIPT',
            supplier: 'Công ty Thực phẩm Hà An',
            needsBill: false,
            status: 'APPROVED',
            createdBy: 'Trần Văn Bình',
            createdAt: AT,
            canDecide: false,
            total: 2_430_000,
            lines: [
              { stockItemId: '1', name: LONG(), unit: 'cái', quantity: 12, amount: 1_980_000 },
              {
                stockItemId: '2',
                name: sayFor('Thịt bò', 'Khăn giấy'),
                unit: 'cái',
                quantity: 30,
                amount: 450_000,
              },
            ],
          }}
        />
      )
    case 'QUOTE':
      return (
        <QuoteSlip
          quote={{
            id: 'mau',
            number: 17,
            title: 'Nhà anh Tư',
            customerName: sample === 'REGULAR' ? 'Anh Tư' : (member?.name ?? null),
            validUntil: '2026-01-12',
            state: 'WAITING',
            createdBy: 'Nguyễn Thị Lan',
            createdAt: AT,
            total: 3_450_000,
            delivered: 0,
            orders: [],
            lines: [
              {
                itemId: '1',
                name: LONG(),
                quantity: 10,
                delivered: 0,
                listPrice: 285_000,
                price: 285_000,
              },
              {
                itemId: '2',
                name: sayFor('Trà đá', 'Khăn giấy'),
                quantity: 40,
                delivered: 0,
                listPrice: 15_000,
                price: 15_000,
              },
            ],
          }}
        />
      )
  }
}
