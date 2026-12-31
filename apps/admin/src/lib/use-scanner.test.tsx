import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { useScanner } from './use-scanner'

function Till({ onCode, onSubmit }: { onCode: (c: string) => void; onSubmit: () => void }) {
  const [text, setText] = useState('áo')
  useScanner(onCode)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <input aria-label="Tìm" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit">Thu</button>
    </form>
  )
}

test('quét khi đang ở ô tìm: nhận mã, trả lại chữ cũ, không gửi phiếu', async () => {
  const onCode = vi.fn()
  const onSubmit = vi.fn()
  render(<Till onCode={onCode} onSubmit={onSubmit} />)
  await userEvent.type(screen.getByLabelText('Tìm'), '8931234{Enter}')
  expect(onCode).toHaveBeenCalledExactlyOnceWith('8931234')
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.getByLabelText<HTMLInputElement>('Tìm').value).toBe('áo')
})

test('quét khi đang đứng ở nút không bấm nút', async () => {
  const onCode = vi.fn()
  const onSubmit = vi.fn()
  render(<Till onCode={onCode} onSubmit={onSubmit} />)
  screen.getByRole('button').focus()
  await userEvent.keyboard('SKU-1{Enter}')
  expect(onCode).toHaveBeenCalledExactlyOnceWith('SKU-1')
  expect(onSubmit).not.toHaveBeenCalled()
})

test('người gõ chậm thì không phải máy quét', async () => {
  const onCode = vi.fn()
  const onSubmit = vi.fn()
  render(<Till onCode={onCode} onSubmit={onSubmit} />)
  await userEvent.setup({ delay: 90 }).type(screen.getByLabelText('Tìm'), ' đen{Enter}')
  expect(onCode).not.toHaveBeenCalled()
  expect(onSubmit).toHaveBeenCalledOnce()
  expect(screen.getByLabelText<HTMLInputElement>('Tìm').value).toBe('áo đen')
})

test('bộ gõ tiếng Việt giấu phím thì đọc theo vị trí phím', () => {
  const onCode = vi.fn()
  render(<Till onCode={onCode} onSubmit={() => {}} />)
  for (const code of ['Digit8', 'Digit9', 'KeyA']) {
    fireEvent.keyDown(document.body, { key: 'Process', code })
  }
  fireEvent.keyDown(document.body, { key: 'Enter' })
  expect(onCode).toHaveBeenCalledExactlyOnceWith('89a')
})

test('hai mã quét sát nhau, mã sau rơi vào ô tìm: cả hai đều nhận, ô tìm giữ chữ cũ', async () => {
  const onCode = vi.fn()
  render(<Till onCode={onCode} onSubmit={() => {}} />)
  await userEvent.keyboard('111{Enter}')
  await userEvent.type(screen.getByLabelText('Tìm'), '222{Enter}')
  expect(onCode.mock.calls).toEqual([['111'], ['222']])
  expect(screen.getByLabelText<HTMLInputElement>('Tìm').value).toBe('áo')
})

function Counting({ ready }: { ready: boolean }) {
  const [total, setTotal] = useState('')
  useScanner((code) => setTotal((now) => String(Number(now) + (code === '111' ? 24 : 1))), ready)
  return <input aria-label="Số lượng" value={total} onChange={(e) => setTotal(e.target.value)} />
}

test('bảng mã về giữa lúc đang quét mã sau: không mất mã trước', async () => {
  const { rerender } = render(<Counting ready={false} />)
  const box = screen.getByLabelText<HTMLInputElement>('Số lượng')
  await userEvent.type(box, '111{Enter}')
  expect(box.value).toBe('')
  await userEvent.keyboard('22')
  rerender(<Counting ready />)
  await userEvent.keyboard('2{Enter}')
  expect(box.value).toBe('25')
})

test('bảng mã về sau khi đã quét xong: tự cộng', async () => {
  const { rerender } = render(<Counting ready={false} />)
  await userEvent.keyboard('111{Enter}')
  rerender(<Counting ready />)
  await vi.waitFor(() =>
    expect(screen.getByLabelText<HTMLInputElement>('Số lượng').value).toBe('24'),
  )
})
