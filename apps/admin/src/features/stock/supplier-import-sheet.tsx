import {
  putDebtAdjustment,
  putSupplier,
  type StoreView,
  type SupplierDebtView,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { OwingRow, RowImport } from '@/components/row-import'
import { planOf, SAMPLE, takenBecause } from './supplier-import'

type Props = {
  store: StoreView
  suppliers: SupplierDebtView[]
  owner: boolean
  onClose: () => void
}

/** Dán bảng, xem trước, tạo từng nhà cung cấp rồi ghi nợ cũ thành khoản điều chỉnh. */
export function SupplierImportSheet({ store, suppliers, owner, onClose }: Props) {
  return (
    <RowImport
      title="Nhập nhà cung cấp từ Excel"
      thing="nhà cung cấp"
      hint="Cột: Tên, Số điện thoại, Còn nợ, Trả trong (ngày). Chỉ Tên là bắt buộc."
      placeholder={'Lò bò cô Hoa\t0903111222\t2.500.000\t30\nĐại lý bia Tư Béo\t0912345678'}
      sample={{ name: 'nha-cung-cap-mau.csv', rows: SAMPLE }}
      read={(source) => planOf(source, suppliers, owner)}
      figure={{ label: 'Có nợ cũ', of: (s) => s.debt > 0 }}
      add={async (s, idOf) => {
        const id = idOf(`dòng ${s.line}`)
        try {
          await putSupplier(id, {
            name: s.name,
            phone: s.phone || null,
            termDays: s.termDays,
            active: true,
            version: null,
          })
        } catch (error) {
          if (!(error instanceof ApiError) || error.code !== 'NAME_TAKEN') throw error
          return takenBecause(s.debt)
        }
        if (s.debt > 0) {
          await putDebtAdjustment(store.id, id, idOf(`nợ ${s.line}`), {
            amount: s.debt,
            note: 'Nợ cũ chuyển sang',
          })
        }
        return undefined
      }}
      onClose={onClose}
    >
      {(s) => <OwingRow name={s.name} phone={s.phone} debt={s.debt} />}
    </RowImport>
  )
}
