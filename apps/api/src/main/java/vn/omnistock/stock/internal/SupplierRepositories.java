package vn.omnistock.stock.internal;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.data.domain.Window;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface SupplierRepository extends JpaRepository<Supplier, UUID> {
  boolean existsByNameIgnoreCaseAndActiveTrueAndIdNot(String name, UUID id);

  boolean existsByIdAndActiveTrue(UUID id);
}

interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from PurchaseOrder o where o.id = :id and o.storeId = :storeId")
  Optional<PurchaseOrder> lock(UUID id, UUID storeId);

  Window<PurchaseOrder> findAllByStoreIdOrderByCreatedAtDescIdDesc(
      UUID storeId, ScrollPosition after, Limit limit);

  Window<PurchaseOrder> findAllByStoreIdAndStatusOrderByCreatedAtDescIdDesc(
      UUID storeId, PurchaseOrder.PurchaseStatus status, ScrollPosition after, Limit limit);
}

interface SupplierBillRepository extends JpaRepository<SupplierBill, UUID> {
  Optional<SupplierBill> findFirstByDocumentIdOrderByRevisionDesc(UUID documentId);

  @Query(
      """
      select b from SupplierBill b left join fetch b.lines
      where b.documentId in :documentIds and b.revision =
        (select max(l.revision) from SupplierBill l where l.documentId = b.documentId)\
      """)
  List<SupplierBill> latest(Collection<UUID> documentIds);
}

interface SupplierEntryRepository extends JpaRepository<SupplierEntry, Long> {
  record Debt(UUID supplierId, long amount) {}

  List<SupplierEntry> findAllBySourceId(UUID sourceId);

  List<SupplierEntry> findAllByStoreIdAndSupplierIdAndIdLessThanOrderByIdDesc(
      UUID storeId, UUID supplierId, long before, Limit limit);

  /** Tổng các dòng từ {@code from} trở đi, để biết số dư ngay trước đó. */
  @Query(
      """
      select coalesce(sum(e.amount), 0) from SupplierEntry e
      where e.storeId = :storeId and e.supplierId = :supplierId and e.id >= :from\
      """)
  long sumFrom(UUID storeId, UUID supplierId, long from);

  @Query(
      """
      select new vn.omnistock.stock.internal.SupplierEntryRepository$Debt(
        e.supplierId, sum(e.amount))
      from SupplierEntry e where e.storeId = :storeId group by e.supplierId\
      """)
  List<Debt> debts(UUID storeId);

  /** Phần chưa trả của các khoản nợ phát sinh trong một ngày. */
  interface Unpaid {
    UUID getSupplierId();

    LocalDate getSince();

    long getAmount();
  }

  /**
   * Các khoản chưa trả hết, tính trả khoản cũ trước: cộng ngược từ khoản mới nhất tới khi đủ số
   * đang nợ. Mọi lần ghi giá của một phiếu gộp thành một khoản, tính từ ngày nhận hàng.
   */
  @Query(
      nativeQuery = true,
      value =
          """
          with line as (
            select e.supplier_id, e.id, e.amount,
              coalesce(d.id, e.source_id) as origin,
              coalesce(cast(d.created_at at time zone 'Asia/Ho_Chi_Minh' as date),
                e.business_date) as since
            from supplier_entry e
            left join supplier_bill b on b.tenant_id = e.tenant_id and b.id = e.source_id
            left join stock_document d on d.tenant_id = b.tenant_id and d.id = b.document_id
            where e.tenant_id = current_tenant_id() and e.store_id = :storeId),
          charge as (
            select supplier_id, min(since) as since, min(id) as id, sum(amount) as amount,
              sum(sum(amount)) over (partition by supplier_id) as debt
            from line group by supplier_id, origin),
          stacked as (
            select supplier_id, since, amount, debt,
              sum(amount) over (partition by supplier_id order by since desc, id desc) - amount
                as newer
            from charge where amount > 0 and debt > 0)
          select supplier_id as "supplierId", since as "since",
            cast(sum(least(amount, debt - newer)) as bigint) as "amount"
          from stacked where newer < debt group by supplier_id, since order by since\
          """)
  List<Unpaid> unpaid(UUID storeId);
}
