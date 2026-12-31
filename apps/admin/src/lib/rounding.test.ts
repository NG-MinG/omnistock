import { expect, it } from 'vitest'
import { roundOff } from './rounding'

it.each([
  [141_750, 0, 0],
  [141_750, 500, 250],
  [141_750, 1000, 750],
  [142_000, 1000, 0],
  [300, 500, 0],
  [500, 500, 0],
])('%d với mức %d thì bớt %d', (due, unit, off) => {
  expect(roundOff(due, unit)).toBe(off)
})
