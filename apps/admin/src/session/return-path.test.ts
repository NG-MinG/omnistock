import { expect, test } from 'vitest'
import { safeReturnPath } from './return-path'

test.each([
  ['/shops/1/menu?store=2', '/shops/1/menu?store=2'],
  ['/accept-invitation#abc', '/accept-invitation#abc'],
  [null, '/'],
  [{ path: '/x' }, '/'],
  ['https://evil.com/x', '/'],
  ['//evil.com', '/'],
  ['/\\evil.com', '/'],
  ['/.//evil.com', '/'],
  ['javascript:alert(1)', '/'],
])('%s -> %s', (input, expected) => {
  expect(safeReturnPath(input)).toBe(expected)
})
