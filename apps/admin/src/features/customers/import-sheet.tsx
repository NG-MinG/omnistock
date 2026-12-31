import { putCustomer, putCustomerAdjustment, type StoreView } from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { OwingRow, RowImport } from '@/components/row-import'
import { formatVnd } from '@/lib/format'
import { planOf, SAMPLE } from './import'

type Props = { store: StoreView; owner: boolean; onClose: () => void }

/** Dán bảng, xem trước, tạo từng khách rồi ghi nợ cũ thành khoản điều chỉnh. */
export function CustomerImportSheet({ store, owner, onClose }: Props) {
  return (
    <RowImport
      title="Nhập khách từ Excel"
      thing="khách"
      hint="Cột: Tên, Số điện thoại. Thêm Đang nợ, Được nợ tối đa nếu có."
      placeholder={'Chú Hùng\t0901234567\t350.000\nChị Mai\t0912000111'}
      sample={{ name: 'khach-hang-mau.csv', rows: SAMPLE }}
      read={(source) => {
        const plan = planOf(source, owner)
        return typeof plan === 'string' ? plan : { ...plan, rows: plan.customers }
      }}
      figure={{ label: 'Có nợ cũ', of: (c) => c.debt > 0 }}
      add={async (c, idOf) => {
        const id = idOf(c.phone)
        try {
          await putCustomer(id, {
            name: c.name,
            phone: c.phone,
            marketing: false,
            creditLimit: c.limit,
            creditDays: 30,
            version: null,
          })
        } catch (error) {
          if (!(error instanceof ApiError) || error.code !== 'PHONE_TAKEN') throw error
          return `Số này đã có khách dùng${c.debt > 0 ? `, chưa ghi nợ ${formatVnd(c.debt)}` : ''}`
        }
        if (c.debt > 0) {
          await putCustomerAdjustment(id, idOf(`nợ ${c.phone}`), {
            storeId: store.id,
            amount: c.debt,
            note: 'Nợ cũ chuyển sang',
          })
        }
        return undefined
      }}
      onClose={onClose}
    >
      {(c) => <OwingRow name={c.name} phone={c.phone} debt={c.debt} />}
    </RowImport>
  )
}
