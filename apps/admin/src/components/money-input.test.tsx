import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { MoneyInput } from './money-input'

function Form({ initial }: { initial: number | null }) {
  const [amount, setAmount] = useState(initial)
  return (
    <>
      <MoneyInput aria-label="Giá" value={amount} onChange={setAmount} />
      <output>{JSON.stringify(amount)}</output>
    </>
  )
}

test('gõ tới đâu chấm hàng nghìn tới đó, giá trị vẫn là số nguyên', async () => {
  render(<Form initial={null} />)
  await userEvent.type(screen.getByLabelText('Giá'), '45000')
  expect(screen.getByLabelText<HTMLInputElement>('Giá').value).toBe('45.000')
  expect(screen.getByRole('status').textContent).toBe('45000')
})

test('xóa hết là chưa nhập, không phải 0 đồng', async () => {
  render(<Form initial={5000} />)
  await userEvent.clear(screen.getByLabelText('Giá'))
  expect(screen.getByRole('status').textContent).toBe('null')
})
