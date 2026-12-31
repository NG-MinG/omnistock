import { beforeEach, expect, test } from 'vitest'
import { recentShops, rememberShop } from './recent-shops'

beforeEach(() => localStorage.clear())

test('mở lại thì lên đầu, không lặp', () => {
  for (const id of ['a', 'b', 'a']) rememberShop(id)
  expect(recentShops()).toEqual(['a', 'b'])
})
