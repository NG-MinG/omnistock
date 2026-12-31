import {
  type CustomerEntryView,
  type CustomerLedger,
  getCustomerLedger,
  getGetCustomerLedgerQueryKey,
  getGetMemberLedgerQueryKey,
  getMemberLedger,
  type MemberLedger,
  type PointEntryView,
} from '@/api/generated/api'
import { useBatches } from '@/lib/use-batches'

export const useCustomerLedger = (customer: string) =>
  useBatches<CustomerLedger, CustomerEntryView>(
    getGetCustomerLedgerQueryKey(customer),
    (slice) => getCustomerLedger(customer, slice),
    (page) => page.entries,
  )

export const useMemberLedger = (customer: string) =>
  useBatches<MemberLedger, PointEntryView>(
    getGetMemberLedgerQueryKey(customer),
    (slice) => getMemberLedger(customer, slice),
    (page) => page.entries,
  )
