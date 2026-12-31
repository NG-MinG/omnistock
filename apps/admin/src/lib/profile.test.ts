import { describe, expect, it } from 'vitest'
import { billingText, birthdayText, parseDay, phoneText, taxCodeText } from './profile'

describe('hồ sơ', () => {
  it('đọc ngày viết kiểu Việt Nam', () => {
    expect(parseDay('28/02/1990')).toBe('1990-02-28')
    expect(parseDay(' 5-1-2026 ')).toBe('2026-01-05')
  })
  it('từ chối ngày không có thật', () => {
    for (const typed of ['31/02/2000', '29/02/2025', '1/13/2000', '2000-01-02', '1/1/90', ''])
      expect(parseDay(typed), typed).toBeNull()
  })
  it('ngày sinh không ở tương lai, không quá xưa, được bỏ trống', () => {
    expect(birthdayText.safeParse('').success).toBe(true)
    expect(birthdayText.safeParse('28/02/1990').success).toBe(true)
    expect(birthdayText.safeParse('01/01/2999').success).toBe(false)
    expect(birthdayText.safeParse('01/01/1850').success).toBe(false)
  })
  it('mã số thuế, điện thoại trống hoặc đúng dạng', () => {
    for (const code of ['', '0312345678', '0312345678-001', '079123456789'])
      expect(taxCodeText.safeParse(code).success, code).toBe(true)
    expect(taxCodeText.safeParse('031234567').success).toBe(false)
    expect(phoneText.safeParse('(028) 3822 1234').success).toBe(true)
    expect(phoneText.safeParse('0901').success).toBe(false)
  })
  it('chép thông tin hóa đơn bỏ mục trống', () => {
    expect(billingText({ companyName: 'Công ty A', taxCode: '0312345678', email: null })).toBe(
      'Công ty A\nMST: 0312345678',
    )
    expect(billingText({})).toBe('')
  })
})
