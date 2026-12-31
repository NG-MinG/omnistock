import { expect, test } from 'vitest'
import { comingBack, serialProblem, settle } from './settle'

const line = (lineId: string, quantity: number, paid: number, returned = 0, refunded = 0) => ({
  lineId,
  itemId: lineId,
  name: lineId,
  options: [],
  goods: true,
  quantity,
  paid,
  returned,
  refunded,
})

test('trả một phần thì làm tròn xuống, trả nốt thì đủ số đã trả tiền', () => {
  expect(settle([line('a', 3, 10_000)], { a: 1 }, 10_000).total).toBe(3_333)
  expect(settle([line('a', 3, 10_000, 1, 3_333)], { a: 2 }, 6_667).total).toBe(6_667)
})

test('không hoàn quá số tiền còn giữ của đơn, dòng sau chịu phần thiếu', () => {
  const { amounts, total } = settle(
    [line('a', 1, 20_000), line('b', 1, 30_000)],
    { a: 1, b: 1 },
    35_000,
  )
  expect(total).toBe(35_000)
  expect([...amounts]).toEqual([
    ['a', 20_000],
    ['b', 15_000],
  ])
})

test('món tặng trả lại thì hoàn 0 đồng nhưng vẫn có trong phiếu', () => {
  expect([...settle([line('a', 1, 0)], { a: 1 }, 50_000).amounts]).toEqual([['a', 0]])
})

const machines = (quantity: number, serials: string[], returning: string[] = []) => [
  {
    itemId: 'm',
    name: 'Điện thoại',
    months: 12,
    quantity,
    serials: serials.map((serial) => ({
      id: serial,
      serial,
      validUntil: null,
      removable: true,
      returning: returning.includes(serial),
    })),
  },
]

test('trả hết máy thì mọi serial theo về, còn giữ lại thì phải chọn đúng máy', () => {
  const all = comingBack(machines(2, ['A', 'B']), [{ itemId: 'm', quantity: 2 }], [])
  expect(all[0]?.picked).toEqual(['A', 'B'])
  const one = [{ itemId: 'm', quantity: 1 }]
  const unsure = comingBack(machines(2, ['A', 'B']), one, [])
  expect(unsure[0]?.required).toBe(1)
  expect(serialProblem(unsure)).toContain('Chọn serial')
  expect(serialProblem(comingBack(machines(2, ['A', 'B']), one, ['B']))).toBeUndefined()
  expect(serialProblem(comingBack(machines(2, ['A', 'B']), one, ['A', 'B']))).toContain('bỏ bớt')
})

test('mới ghi một phần serial thì không ép, máy đang chờ duyệt trả thì không hỏi lại', () => {
  const one = [{ itemId: 'm', quantity: 1 }]
  expect(comingBack(machines(2, ['A']), one, [])[0]?.required).toBe(0)
  expect(comingBack(machines(2, ['A', 'B'], ['A']), one, [])[0]?.picked).toEqual(['B'])
  expect(comingBack(machines(2, ['A']), [{ itemId: 'm', quantity: 0 }], [])).toEqual([])
})
