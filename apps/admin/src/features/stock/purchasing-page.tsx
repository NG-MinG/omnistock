import { ArrowDownToLine, ClipboardList, FileUp, Plus } from 'lucide-react'
import { useState } from 'react'
import { type StoreView, useListStock, useListSuppliers } from '@/api/generated/api'
import { MoreMenu } from '@/components/more-menu'
import { OlderRows } from '@/components/older-rows'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { usePurchaseOrders, useStockDocuments } from './batched'
import { DocumentEditor } from './document-editor'
import { PurchaseEditor } from './purchase-editor'
import { PurchaseOrders } from './purchase-orders'
import { hasMoney, Receipts } from './receipts'
import { SupplierEditor } from './supplier-editor'
import { SupplierImportSheet } from './supplier-import-sheet'
import { Suppliers } from './suppliers'

export const PURCHASING_VIEWS = ['suppliers', 'purchase-orders', 'receipts'] as const
export type PurchasingView = (typeof PURCHASING_VIEWS)[number]

type Props = { store: StoreView; view: PurchasingView; onView: (view: PurchasingView) => void }
type Opened =
  | { kind: 'supplier' }
  | { kind: 'import' }
  | { kind: 'order' }
  | { kind: 'receive'; orderId?: string }

export function PurchasingPage({ store, view, onView }: Props) {
  const tenant = useTenant()
  const { role } = tenant
  const receives = can(tenant, 'STOCK_IN')
  const suppliers = useListSuppliers(store.id)
  const orders = usePurchaseOrders(store.id)
  const documents = useStockDocuments(store.id)
  const stock = useListStock(store.id)
  const [opened, setOpened] = useState<Opened | null>(null)
  const close = () => setOpened(null)
  const failed = [suppliers, orders.query, documents.query, stock].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  if (!suppliers.data || !orders.rows || !documents.rows || !stock.data) return <LoadingPage />
  const receipts = documents.rows.filter(hasMoney)
  const ready = suppliers.data.some((s) => s.active) && stock.data.some((i) => i.active)
  const add = () => setOpened({ kind: 'supplier' })
  const bring = () => setOpened({ kind: 'import' })
  const fromExcel = { label: 'Nhập từ Excel', icon: FileUp, onClick: bring }
  const order = () => setOpened({ kind: 'order' })
  const receive = () => setOpened({ kind: 'receive' })
  const taking = { label: 'Nhận hàng', icon: ArrowDownToLine, onClick: receive }
  const placing = { label: 'Đặt hàng', icon: ClipboardList, onClick: order }
  const main = view === 'purchase-orders' || !receives ? placing : taking
  const others = receives ? [main === taking ? placing : taking] : []
  return (
    <>
      <PageHeader
        title="Nhập hàng"
        hint={say(
          'Đặt hàng, nhận hàng, rồi ghi giá theo giấy giao. Nhận hàng thì kho tăng; ghi giá thì mới thành nợ và tính lại giá vốn. Số nợ tính riêng từng cửa hàng.',
        )}
        action={
          ready ? (
            <>
              <Button onClick={main.onClick}>
                <main.icon aria-hidden />
                {main.label}
              </Button>
              <MoreMenu
                items={[
                  ...others,
                  { label: 'Thêm nhà cung cấp', icon: Plus, onClick: add },
                  fromExcel,
                ]}
              />
            </>
          ) : (
            suppliers.data.length > 0 && (
              <>
                <Button onClick={add}>
                  <Plus aria-hidden />
                  Thêm nhà cung cấp
                </Button>
                <MoreMenu items={[fromExcel]} />
              </>
            )
          )
        }
      />
      <TabsBar
        label="Phần của nhập hàng"
        tabs={[
          { key: 'suppliers', label: 'Công nợ' },
          { key: 'purchase-orders', label: 'Đơn đặt' },
          { key: 'receipts', label: 'Phiếu nhập' },
        ]}
        current={view}
        onChange={onView}
      />
      {view === 'suppliers' && (
        <Suppliers
          store={store}
          suppliers={suppliers.data}
          waitingBills={receipts.filter((d) => d.needsBill).length}
          onAdd={add}
          onImport={bring}
        />
      )}
      {view === 'purchase-orders' && (
        <>
          <PurchaseOrders
            store={store}
            orders={orders.rows}
            onAdd={ready ? order : undefined}
            onReceive={receives ? (o) => setOpened({ kind: 'receive', orderId: o.id }) : undefined}
          />
          <OlderRows query={orders.query} loaded={orders.rows.length} />
        </>
      )}
      {view === 'receipts' && (
        <>
          <Receipts store={store} documents={receipts} suppliers={suppliers.data} />
          <OlderRows query={documents.query} loaded={receipts.length} />
        </>
      )}
      {opened?.kind === 'supplier' && <SupplierEditor original={null} onClose={close} />}
      {opened?.kind === 'import' && (
        <SupplierImportSheet
          store={store}
          suppliers={suppliers.data}
          owner={role === 'OWNER'}
          onClose={close}
        />
      )}
      {opened?.kind === 'order' && (
        <PurchaseEditor
          store={store}
          suppliers={suppliers.data}
          stock={stock.data}
          onClose={close}
        />
      )}
      {opened?.kind === 'receive' && (
        <DocumentEditor
          store={store}
          kind="RECEIPT"
          items={stock.data}
          {...(opened.orderId && { orderId: opened.orderId })}
          onClose={close}
        />
      )}
    </>
  )
}
