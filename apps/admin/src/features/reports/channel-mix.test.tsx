import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { ChannelMix } from './channel-mix'

test('chỉ bán tại chỗ thì không chia theo kênh', () => {
  const { container } = render(
    <ChannelMix channels={[{ channel: 'DIRECT', orders: 3, sales: 90_000 }]} />,
  )
  expect(container.childElementCount).toBe(0)
})

test('kênh bán nhiều đứng trước, kênh hoàn nhiều hơn bán vẫn ghi số âm mà không có phần', () => {
  render(
    <ChannelMix
      channels={[
        { channel: 'DIRECT', orders: 1, sales: 100_000 },
        { channel: 'ZALO', orders: 1, sales: -50_000 },
        { channel: 'SHOPEE', orders: 4, sales: 300_000 },
      ]}
    />,
  )
  const [first, second, third] = screen.getAllByRole('listitem').map((li) => li.textContent)
  expect(first).toMatch(/Shopee.*75%.*300\.000/)
  expect(second).toMatch(/25%.*100\.000/)
  expect(third).toMatch(/Zalo.*0%.*50\.000/)
})
