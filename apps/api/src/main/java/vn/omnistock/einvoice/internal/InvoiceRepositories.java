package vn.omnistock.einvoice.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface InvoiceRequestRepository extends JpaRepository<InvoiceRequest, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select r from InvoiceRequest r where r.id = :id and r.storeId = :storeId")
  Optional<InvoiceRequest> lock(UUID id, UUID storeId);

  /** Chỉ lấy ID: phải khóa đơn trước rồi mới được đọc yêu cầu. */
  @Query("select r.orderId from InvoiceRequest r where r.id = :id and r.storeId = :storeId")
  Optional<UUID> findOrderId(UUID id, UUID storeId);

  Optional<InvoiceRequest> findByIdAndStoreId(UUID id, UUID storeId);

  @Query("select r from InvoiceRequest r where r.orderId = :orderId and r.status <> CANCELLED")
  Optional<InvoiceRequest> findCurrent(UUID orderId);

  @Query(
      """
      select r from InvoiceRequest r
      where r.storeId = :storeId and r.businessDate between :from and :to
        and r.status in :statuses
      order by r.businessDate desc, r.askedAt desc, r.id\
      """)
  List<InvoiceRequest> list(
      UUID storeId, LocalDate from, LocalDate to, Collection<InvoiceStatus> statuses, Limit limit);

  /** Trang sau của {@link #list}: những dòng đứng sau dòng cuối của trang trước. */
  @Query(
      """
      select r from InvoiceRequest r
      where r.storeId = :storeId and r.businessDate >= :from and r.status in :statuses
        and (r.businessDate < :day
          or (r.businessDate = :day and (r.askedAt < :askedAt
            or (r.askedAt = :askedAt and r.id > :id))))
      order by r.businessDate desc, r.askedAt desc, r.id\
      """)
  List<InvoiceRequest> listAfter(
      UUID storeId,
      LocalDate from,
      Collection<InvoiceStatus> statuses,
      LocalDate day,
      Instant askedAt,
      UUID id,
      Limit limit);

  record Asked(UUID orderId, InvoiceStatus status) {}

  @Query(
      """
      select new vn.omnistock.einvoice.internal.InvoiceRequestRepository$Asked(r.orderId, r.status)
      from InvoiceRequest r
      where r.storeId = :storeId and r.businessDate between :from and :to
        and r.status <> CANCELLED\
      """)
  List<Asked> asked(UUID storeId, LocalDate from, LocalDate to);

  @Query(
      """
      select count(r) > 0 from InvoiceRequest r
      where r.invoice.symbol = :symbol and r.invoice.number = :number and r.id <> :except\
      """)
  boolean numberTaken(String symbol, int number, UUID except);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select r from InvoiceRequest r where r.customerId = :customerId order by r.id")
  List<InvoiceRequest> lockOf(UUID customerId);
}

interface InvoiceRecordRepository extends JpaRepository<InvoiceRecord, UUID> {
  List<InvoiceRecord> findAllByRequestIdOrderByRecordedAtDescIdDesc(UUID requestId);

  @Nullable InvoiceRecord findFirstByRequestIdOrderByRecordedAtDescIdDesc(UUID requestId);
}

interface InvoiceCodeRepository extends JpaRepository<InvoiceCode, UUID> {
  Optional<InvoiceCode> findBySecret(String secret);
}
