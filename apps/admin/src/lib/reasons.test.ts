import { describe, expect, it } from 'vitest'
import { reasonToSend, sayReason } from './reasons'

describe('lý do của quán', () => {
  it('gửi thành "khác" kèm đúng chữ, ghi chú đứng sau', () => {
    expect(reasonToSend<'QUALITY'>('own:Khách về sớm', ' ')).toEqual({
      reason: 'OTHER',
      note: 'Khách về sớm',
    })
    expect(reasonToSend<'QUALITY'>('own:Khách về sớm', 'bàn 4 ')).toEqual({
      reason: 'OTHER',
      note: 'Khách về sớm: bàn 4',
    })
    expect(reasonToSend('QUALITY', '')).toEqual({ reason: 'QUALITY', note: '' })
  })

  it('đọc lại thì không lặp "Lý do khác"', () => {
    expect(sayReason('Lý do khác', { reason: 'OTHER', note: 'Khách về sớm' })).toBe('Khách về sớm')
    expect(sayReason('Khách đổi ý', { reason: 'CUSTOMER_CHANGED', note: 'gấp' })).toBe(
      'Khách đổi ý: gấp',
    )
    expect(sayReason('Khách đổi ý', { reason: 'CUSTOMER_CHANGED', note: null })).toBe('Khách đổi ý')
  })
})
