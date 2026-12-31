import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '@/api/http'
import { say } from './wording'

/** Lỗi có câu cố định, không kèm tên hàng hay tên người, nên đổi sang lời của ngành được. */
const FIXED = new Set([
  'ALREADY_MEMBER',
  'DISCOUNT_PENDING',
  'INVALID_STORES',
  'LAST_OWNER',
  'NEEDS_MANAGER',
  'NEEDS_OWNER',
  'NOTHING_TO_DISCOUNT',
  'NOT_A_CHANNEL',
  'NOT_RETURNABLE',
  'PHOTO_LIMIT',
  'POINTS_TOO_MANY',
  'REFUND_FIRST',
  'VARIANT_REUSED',
  'VOUCHER_MINIMUM',
])
const messageOf = (error: ApiError) => (FIXED.has(error.code) ? say(error.message) : error.message)

/** Gắn lỗi của API vào đúng ô. Trả về câu báo chung khi lỗi không thuộc ô nào. */
export function showServerError<T extends FieldValues>(
  form: UseFormReturn<T>,
  error: unknown,
): string | null {
  if (!(error instanceof ApiError)) return 'Có lỗi xảy ra. Thử lại sau.'
  const known = error.fields.filter((f) => (f.field.split('.')[0] ?? '') in form.getValues())
  known.forEach((f, i) => {
    form.setError(f.field as Path<T>, { message: f.message }, { shouldFocus: i === 0 })
  })
  return known.length > 0 && known.length === error.fields.length ? null : messageOf(error)
}

export const needsSecondFactor = (error: unknown) =>
  error instanceof ApiError && error.code === 'SECOND_FACTOR_REQUIRED'

export const errorText = (error: unknown) =>
  error instanceof ApiError ? messageOf(error) : 'Có lỗi xảy ra. Thử lại sau.'
