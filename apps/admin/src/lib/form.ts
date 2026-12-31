import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '@/api/http'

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
  return known.length > 0 && known.length === error.fields.length ? null : error.message
}

export const needsSecondFactor = (error: unknown) =>
  error instanceof ApiError && error.code === 'SECOND_FACTOR_REQUIRED'

export const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.'
