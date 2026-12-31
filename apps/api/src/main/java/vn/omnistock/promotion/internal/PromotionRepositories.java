package vn.omnistock.promotion.internal;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface LoyaltyProgramRepository extends JpaRepository<LoyaltyProgram, UUID> {}

interface LoyaltyRateRepository extends JpaRepository<LoyaltyRate, UUID> {
  List<LoyaltyRate> findAllByRevision(int revision);
}

interface LoyaltyBoostRepository extends JpaRepository<LoyaltyBoost, UUID> {
  @Query(
      """
      select b from LoyaltyBoost b left join fetch b.storeIds
      where b.revision = :revision order by b.position\
      """)
  List<LoyaltyBoost> findRevision(int revision);
}

interface PointEntryLineRepository extends JpaRepository<PointEntryLine, UUID> {
  List<PointEntryLine> findAllByEntryIdOrderByPosition(long entryId);
}

interface BillMemberRepository extends JpaRepository<BillMember, UUID> {}

interface PointEntryRepository extends JpaRepository<PointEntry, Long> {
  /**
   * @param balance cộng cả sổ, gồm điểm đã quá hạn mà chưa ghi dòng hết hạn
   * @param expired điểm được thêm mà hạn dùng đã qua
   * @param expiring điểm được thêm mà hạn dùng rơi vào trước {@code soon}, gồm cả {@code expired}
   * @param taken điểm đã bớt trừ điểm đã trả lại; bớt vào điểm hết hạn trước, trả lại cũng vào đó.
   *     Tính gộp nên khi điểm được trả lại sau hạn mà khách đã tiêu điểm mới hơn thì có thể tính dư
   *     cho khách, nhiều nhất bằng số đã tiêu
   */
  record Totals(long balance, long expired, long expiring, long taken) {}

  @Query(
      """
      select new vn.omnistock.promotion.internal.PointEntryRepository$Totals(
        coalesce(sum(e.points), 0),
        coalesce(sum(case when e.expiresOn < :today then e.points else 0 end), 0),
        coalesce(sum(case when e.expiresOn < :soon then e.points else 0 end), 0),
        coalesce(sum(case when e.expiresOn is null then -e.points else 0 end), 0))
      from PointEntry e where e.customerId = :customerId\
      """)
  Totals totals(UUID customerId, LocalDate today, LocalDate soon);

  @Query(
      """
      select coalesce(sum(e.spent), 0) from PointEntry e
      where e.customerId = :customerId and e.businessDate > :after\
      """)
  long spentSince(UUID customerId, LocalDate after);

  /** Điểm còn dùng được của mọi khách; khách đang âm không bù cho khách khác. */
  interface Outstanding {
    long getPoints();

    long getMembers();
  }

  @Query(
      nativeQuery = true,
      value =
          """
          select cast(coalesce(sum(usable), 0) as bigint) as "points", count(*) as "members"
          from (
            select sum(points) - greatest(0,
                coalesce(sum(points) filter (where expires_on < :today), 0)
                + coalesce(sum(points) filter (where expires_on is null), 0)) as usable
            from point_entry where tenant_id = current_tenant_id()
            group by customer_id) held
          where usable > 0\
          """)
  Outstanding outstanding(LocalDate today);

  Optional<PointEntry> findBySourceIdAndKind(UUID sourceId, PointEntry.PointKind kind);

  List<PointEntry> findAllByOrderIdOrderByIdAsc(UUID orderId);

  List<PointEntry> findAllByCustomerIdAndIdLessThanOrderByIdDesc(
      UUID customerId, long before, Limit limit);

  record Earned(long bills, long spent) {}

  @Query(
      """
      select new vn.omnistock.promotion.internal.PointEntryRepository$Earned(
        count(e), coalesce(sum(e.spent), 0))
      from PointEntry e where e.customerId = :customerId and e.storeId = :storeId
        and e.kind = EARNED and e.businessDate = :day\
      """)
  Earned earnedOn(UUID customerId, UUID storeId, LocalDate day);

  @Query(
      """
      select distinct m.attachedBy from BillMember m join PointEntry e on e.orderId = m.orderId
      where e.customerId = :customerId and e.storeId = :storeId
        and e.kind = EARNED and e.businessDate = :day\
      """)
  List<UUID> attachersOn(UUID customerId, UUID storeId, LocalDate day);
}

interface VoucherRepository extends JpaRepository<Voucher, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select v from Voucher v where v.id = :id")
  Optional<Voucher> lock(UUID id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select v from Voucher v where v.code = :code and v.stoppedAt is null")
  Optional<Voucher> lockRunning(String code);

  boolean existsByCodeAndStoppedAtIsNull(String code);

  List<Voucher> findAllByOrderByCreatedAtDescIdDesc(Limit limit);
}

interface VoucherUseRepository extends JpaRepository<VoucherUse, UUID> {
  long countByVoucherIdAndReleasedFalse(UUID voucherId);

  boolean existsByVoucherIdAndCustomerIdAndReleasedFalse(UUID voucherId, UUID customerId);

  List<VoucherUse> findAllByOrderIdAndReleasedFalse(UUID orderId);

  List<VoucherUse> findAllByVoucherIdOrderByUsedAtDescIdDesc(UUID voucherId, Limit limit);

  /** {@code discounted}: chỉ các bill đã đóng. */
  record UseTotals(UUID voucherId, long uses, long discounted) {}

  @Query(
      """
      select new vn.omnistock.promotion.internal.VoucherUseRepository$UseTotals(
        u.voucherId, count(u), coalesce(sum(u.value), 0))
      from VoucherUse u where u.voucherId in :voucherIds and u.released = false
      group by u.voucherId\
      """)
  List<UseTotals> totals(Collection<UUID> voucherIds);
}
