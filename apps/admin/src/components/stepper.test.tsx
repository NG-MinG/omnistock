import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { Stepper } from './stepper'

function Line(props: { start: number; min?: number; max?: number }) {
  const [value, setValue] = useState(props.start)
  return (
    <>
      <Stepper {...props} name="Bia" value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  )
}
const box = () => screen.getByLabelText<HTMLInputElement>('Số lượng Bia')
const count = () => screen.getByRole('status').textContent

test('gõ thẳng số, đổi ngay', async () => {
  render(<Line start={1} />)
  await userEvent.click(box())
  await userEvent.keyboard('30')
  expect(count()).toBe('30')
})

test('xóa trống rồi gõ 5 là 5, không phải 15', async () => {
  render(<Line start={1} />)
  await userEvent.clear(box())
  expect(box().value).toBe('')
  expect(count()).toBe('1')
  await userEvent.type(box(), '5')
  expect(count()).toBe('5')
})

test('bỏ trống rồi rời ô thì về số cũ; số 0 không làm mất dòng', async () => {
  render(<Line start={4} />)
  await userEvent.clear(box())
  await userEvent.tab()
  expect(box().value).toBe('4')
  await userEvent.clear(box())
  await userEvent.type(box(), '0{Enter}')
  expect(box().value).toBe('4')
  expect(count()).toBe('4')
})

test('gõ quá mức thì về mức cao nhất; hai nút vẫn dùng được', async () => {
  render(<Line start={1} min={0} max={8} />)
  await userEvent.clear(box())
  await userEvent.type(box(), '20')
  expect(box().value).toBe('8')
  await userEvent.click(screen.getByRole('button', { name: 'Bớt Bia' }))
  expect(count()).toBe('7')
  await userEvent.clear(box())
  await userEvent.type(box(), '0')
  expect(count()).toBe('0')
})
