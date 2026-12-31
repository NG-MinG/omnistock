import {
  type DebtEntryView,
  type DebtLedger,
  getGetStockCardQueryKey,
  getGetSupplierLedgerQueryKey,
  getListPurchaseOrdersQueryKey,
  getListStockDocumentsQueryKey,
  getListStockTransfersQueryKey,
  getStockCard,
  getSupplierLedger,
  listPurchaseOrders,
  listStockDocuments,
  listStockTransfers,
  type PurchaseOrderView,
  type StockCard,
  type StockCardEntry,
  type StockDocumentView,
  type StockTransfers,
  type StockTransferView,
} from '@/api/generated/api'
import { useBatches } from '@/lib/use-batches'

export const useStockDocuments = (store: string) =>
  useBatches<StockDocumentView[], StockDocumentView>(
    getListStockDocumentsQueryKey(store),
    (slice) => listStockDocuments(store, slice),
    (page) => page,
  )

export const usePurchaseOrders = (store: string) =>
  useBatches<PurchaseOrderView[], PurchaseOrderView>(
    getListPurchaseOrdersQueryKey(store),
    (slice) => listPurchaseOrders(store, slice),
    (page) => page,
  )

export const useStockTransfers = (store: string) =>
  useBatches<StockTransfers, StockTransferView>(
    getListStockTransfersQueryKey(store),
    (slice) => listStockTransfers(store, slice),
    (page) => page.transfers,
  )

export const useStockCard = (store: string, item: string) =>
  useBatches<StockCard, StockCardEntry>(
    getGetStockCardQueryKey(store, item),
    (slice) => getStockCard(store, item, slice),
    (page) => page.entries,
  )

export const useSupplierLedger = (store: string, supplier: string) =>
  useBatches<DebtLedger, DebtEntryView>(
    getGetSupplierLedgerQueryKey(store, supplier),
    (slice) => getSupplierLedger(store, supplier, slice),
    (page) => page.entries,
  )
