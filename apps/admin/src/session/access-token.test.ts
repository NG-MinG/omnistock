import { expect, test } from 'vitest'
import { readAccessToken } from './access-token'

const token = (claims: unknown) => `x.${btoa(JSON.stringify(claims))}.x`

test.each([
  [{ acr: '2' }, true],
  [{ acr: '1', amr: ['otp'] }, true],
  [{ acr: '1', amr: [] }, false],
  [{ acr: '1', amr: 'otp' }, false],
  [{ acr: 2 }, false],
  [{}, false],
])('%j đã qua lớp hai: %s', (claims, expected) => {
  expect(readAccessToken(token(claims)).secondFactor).toBe(expected)
})

test('nhận ra người vận hành, token lạ thì coi như không có gì', () => {
  expect(readAccessToken(token({ roles: ['PLATFORM_OPERATOR'] })).isOperator).toBe(true)
  expect(readAccessToken(token({ roles: ['OWNER'] })).isOperator).toBe(false)
  expect(readAccessToken('rác')).toEqual({ isOperator: false, secondFactor: false })
  expect(readAccessToken(token(null))).toEqual({ isOperator: false, secondFactor: false })
})
