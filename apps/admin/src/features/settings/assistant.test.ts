import { expect, it } from 'vitest'
import type { SettingView, SettingViewName, StoreView } from '@/api/generated/api'
import { type Answers, changesFor, levelsFor, questionsFor, stepsFor } from './assistant'

const setting = (name: SettingViewName, standard: number, shop: number | null = null) =>
  ({ name, standard, shop, stores: [], min: 0, max: 2_000_000 }) as unknown as SettingView
const all = [
  setting('SHOW_TABLES', 1),
  setting('SHOW_KITCHEN', 1),
  setting('SHOW_COUNTER', 1),
  setting('SHOW_BOOKINGS', 1),
  setting('SHOW_WEB_ORDERS', 1),
  setting('SHOW_CHANNELS', 1),
  setting('COOK_START', 1),
  setting('SERVE_FIRST', 0, 1),
  setting('CLOSE_WHEN_PAID', 1),
  setting('LATE_CANCEL', 0),
  setting('PETTY_CASH', 0),
]
const food = { trade: 'FOOD', line: 'EATERY', dayClosesAt: 4 } as const
const stores = [
  { id: 's1', name: 'Quận 1' },
  { id: 's2', name: 'Quận 3' },
] as StoreView[]
const plan = (answers: Answers, settings = all) => {
  const steps = stepsFor(
    settings,
    levelsFor(settings, questionsFor(food, settings, answers), answers),
    stores,
  )
  return Object.fromEntries(steps.map((s) => [s.setting.name, s.to]))
}

it('câu hỏi theo ngành: bán lẻ, dịch vụ không bị hỏi bàn, bếp, đặt bàn', () => {
  expect(questionsFor(food, all, {})).toEqual(['crew', 'seating', 'bookings', 'online', 'close'])
  expect(questionsFor(food, all, { seating: 'takeaway' })).not.toContain('bookings')
  const retail = { ...food, trade: 'RETAIL', line: 'FASHION' } as const
  expect(questionsFor(retail, all, {})).toEqual(['online', 'close'])
  // Chưa chọn ngành thì hỏi trước, và câu sau đi theo ngành vừa chọn.
  const blank = { ...food, line: null }
  expect(questionsFor(blank, all, {})[0]).toBe('line')
  expect(questionsFor(blank, all, { line: 'FASHION' })).toEqual(['line', 'online', 'close'])
})

it('mỗi câu ra đúng mức của nó, câu bỏ qua thì không đụng tới', () => {
  expect(plan({})).toEqual({})
  expect(plan({ crew: 'lean' })).toEqual({
    SHOW_KITCHEN: 0,
    COOK_START: 0,
    SERVE_FIRST: 0,
    LATE_CANCEL: 1,
    PETTY_CASH: 200_000,
  })
  expect(plan({ seating: 'takeaway' })).toEqual({ SHOW_TABLES: 0 })
  expect(plan({ seating: 'dine-in' })).toEqual({ SHOW_COUNTER: 0 })
  expect(plan({ bookings: 'no' })).toEqual({ SHOW_BOOKINGS: 0 })
  expect(plan({ online: 'none' })).toEqual({ SHOW_WEB_ORDERS: 0, SHOW_CHANNELS: 0 })
  expect(plan({ online: 'web' })).toEqual({ SHOW_CHANNELS: 0 })
  // Trả lời đặt bàn rồi đổi sang mang đi: câu đó không còn được hỏi.
  expect(plan({ bookings: 'no', seating: 'takeaway' })).toEqual({ SHOW_TABLES: 0 })
})

it('nói rõ cửa hàng giữ mức riêng', () => {
  const own = { ...setting('SHOW_CHANNELS', 1), stores: [{ storeId: 's2', value: 1 }] }
  const [step] = stepsFor([own], [['SHOW_CHANNELS', 0]], stores)
  expect(step?.apart).toEqual(['Quận 3'])
})

it('chỉ gửi mức còn khác, đúng mặc định thì bỏ mức riêng', () => {
  const steps = stepsFor(
    all,
    [
      ['SERVE_FIRST', 0],
      ['SHOW_CHANNELS', 0],
    ],
    stores,
  )
  expect(changesFor(all, steps)).toEqual([
    { name: 'SERVE_FIRST', value: null },
    { name: 'SHOW_CHANNELS', value: 0 },
  ])
  const after = all.map((s) => (s.name === 'SHOW_CHANNELS' ? { ...s, shop: 0 } : s))
  expect(changesFor(after, steps)).toEqual([{ name: 'SERVE_FIRST', value: null }])
})
