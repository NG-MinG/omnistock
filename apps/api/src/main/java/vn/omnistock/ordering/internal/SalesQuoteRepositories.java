package vn.omnistock.ordering.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface SalesQuoteRepository extends JpaRepository<SalesQuote, UUID> {
  Optional<SalesQuote> findByIdAndStoreId(UUID id, UUID storeId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select q from SalesQuote q where q.id = :id and q.storeId = :storeId")
  Optional<SalesQuote> lock(UUID id, UUID storeId);

  /** Chưa kết thúc thì luôn hiện, dù cũ. */
  @Query(
      """
      select q from SalesQuote q
      where q.storeId = :storeId and (q.closedAt is null or q.createdAt >= :from)
      order by q.createdAt desc, q.id desc\
      """)
  List<SalesQuote> findListed(UUID storeId, Instant from, Limit limit);

  /** Dòng đếm bị khóa tới hết transaction, nên số liên tục và không trùng. */
  @Query(
      nativeQuery = true,
      value =
          """
          insert into sales_quote_number (store_id, last) values (:storeId, 1)
          on conflict (tenant_id, store_id) do update set last = sales_quote_number.last + 1
          returning last\
          """)
  int nextNumber(UUID storeId);
}

interface SalesQuoteLineRepository extends JpaRepository<SalesQuoteLine, UUID> {
  List<SalesQuoteLine> findAllByQuoteIdInOrderByPosition(Collection<UUID> quoteIds);

  record Delivered(UUID lineId, long quantity) {}

  /** Theo dòng báo giá, không kể dòng đã hủy. */
  @Query(
      """
      select new vn.omnistock.ordering.internal.SalesQuoteLineRepository$Delivered(
        q.id, sum(l.quantity))
      from SalesQuoteLine q join OrderLine l on l.quoteLineId = q.id
      where q.quoteId in :quoteIds and l.status <> VOIDED
      group by q.id\
      """)
  List<Delivered> delivered(Collection<UUID> quoteIds);
}
