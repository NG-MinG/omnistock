import { expect, test } from 'vitest'
import { toCsv } from './csv'

test('giữ tiếng Việt, dấu nháy, và không để tên thành công thức', () => {
  expect(
    toCsv([
      ['Món', 'Phần'],
      ['Phở "đặc biệt", tái', 3],
      ['=1+1', 0],
    ]),
  ).toBe('\uFEFF"Món","Phần"\r\n"Phở ""đặc biệt"", tái",3\r\n"\'=1+1",0\r\n')
})
