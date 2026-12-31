import { expect, it } from 'vitest'
import type { SettingView, SettingViewName, StoreView } from '@/api/generated/api'
import { type Answers, changesFor, levelsFor, questionsFor, stepsFor } from './assistant'

const setting = (name: SettingViewName, standard: number, shop: number | null = null) =>
  ({ name, standard, shop, stores: [], min: 0, max: 2_000_000 }) as unknown as SettingView
const all = [
  setting('SHOW_COUNTER', 1),
  setting('SHOW_WEB_ORDERS', 1),
  setting('SHOW_CHANNELS', 1),
  setting('CLOSE_WHEN_PAID', 1, 0),
  setting('LATE_CANCEL', 0),
  setting('PETTY_CASH', 0),
]
const stores = [
  { id: 's1', name: 'Quận 1' },
  { id: 's2', name: 'Quận 3' },
] as StoreView[]
const plan = (answers: Answers) =>
  Object.fromEntries(
    stepsFor(all, levelsFor(all, answers), stores).map((s) => [s.setting.name, s.to]),
  )

it('chỉ hỏi ngành khi cửa hàng chưa chọn', () => {
  expect(questionsFor({ line: 'FASHION', dayClosesAt: 4 })).toEqual(['crew', 'online', 'close'])
  expect(questionsFor({ line: null, dayClosesAt: 4 })[0]).toBe('line')
})

it('mỗi câu ra đúng mức của nó, câu bỏ qua thì không đụng tới', () => {
  expect(plan({})).toEqual({})
  expect(plan({ crew: 'lean' })).toEqual({
    CLOSE_WHEN_PAID: 1,
    LATE_CANCEL: 1,
    PETTY_CASH: 200_000,
  })
  expect(plan({ crew: 'strict' })).toEqual({})
  expect(plan({ online: 'none' })).toEqual({ SHOW_WEB_ORDERS: 0, SHOW_CHANNELS: 0 })
  expect(plan({ online: 'web' })).toEqual({ SHOW_CHANNELS: 0 })
})

it('nói rõ chi nhánh giữ mức riêng', () => {
  const own = { ...setting('SHOW_CHANNELS', 1), stores: [{ storeId: 's2', value: 1 }] }
  const [step] = stepsFor([own], [['SHOW_CHANNELS', 0]], stores)
  expect(step?.apart).toEqual(['Quận 3'])
})

it('chỉ gửi mức còn khác, đúng mặc định thì bỏ mức riêng', () => {
  const steps = stepsFor(
    all,
    [
      ['CLOSE_WHEN_PAID', 1],
      ['SHOW_CHANNELS', 0],
    ],
    stores,
  )
  expect(changesFor(all, steps)).toEqual([
    { name: 'CLOSE_WHEN_PAID', value: null },
    { name: 'SHOW_CHANNELS', value: 0 },
  ])
  const after = all.map((s) => (s.name === 'SHOW_CHANNELS' ? { ...s, shop: 0 } : s))
  expect(changesFor(after, steps)).toEqual([{ name: 'CLOSE_WHEN_PAID', value: null }])
})
