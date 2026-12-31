import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'

/** Khớp với `Couriers.CODE` ở máy chủ. */
const CODE = /^[A-Za-z0-9._-]{3,40}$/

export const codeProblem = (code: string) =>
  code.trim() && !CODE.test(code.trim())
    ? 'Mã vận đơn từ 3 tới 40 chữ, số, không có khoảng trắng'
    : undefined

export function CourierCode(props: { value: string; onChange: (code: string) => void }) {
  return (
    <LabeledField label="Mã vận đơn" hint="Có mã thì đối soát chỉ cần dán, không phải dò từng đơn">
      {(c) => (
        <Input
          placeholder="Ví dụ: GHN8X2K19"
          {...c}
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={40}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </LabeledField>
  )
}
