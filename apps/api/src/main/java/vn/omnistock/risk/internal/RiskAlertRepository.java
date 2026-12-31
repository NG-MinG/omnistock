package vn.omnistock.risk.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.risk.internal.RiskAlert.Rule;

interface RiskAlertRepository extends JpaRepository<RiskAlert, UUID> {
  Optional<RiskAlert> findByStoreIdAndRuleAndSubjectIdAndOutcomeIsNull(
      UUID storeId, Rule rule, UUID subjectId);

  boolean existsByStoreIdAndRuleAndSubjectIdAndRaisedAtAfter(
      UUID storeId, Rule rule, UUID subjectId, Instant since);

  boolean existsByStoreIdAndRuleAndSubjectIdAndConcludedAtAfter(
      UUID storeId, Rule rule, UUID subjectId, Instant since);

  /** {@code seesAll} sai thì bỏ báo tin và cảnh báo có {@code viewer} trong đó. */
  @Query(
      """
      select a from RiskAlert a
      where a.storeId = :storeId and a.outcome is null
        and (:seesAll = true
          or (a.rule <> STAFF_TIP and not array_contains(a.people, :viewer)))
      order by a.raisedAt desc, a.id desc\
      """)
  List<RiskAlert> open(UUID storeId, boolean seesAll, UUID viewer, Limit limit);

  /** Đã kết luận trước mốc {@code at}, {@code id}. */
  @Query(
      """
      select a from RiskAlert a
      where a.storeId = :storeId and a.outcome is not null
        and (a.concludedAt < :at or (a.concludedAt = :at and a.id < :id))
        and (:seesAll = true
          or (a.rule <> STAFF_TIP and not array_contains(a.people, :viewer)))
      order by a.concludedAt desc, a.id desc\
      """)
  List<RiskAlert> concluded(
      UUID storeId, boolean seesAll, UUID viewer, Instant at, UUID id, Limit limit);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from RiskAlert a where a.id = :id and a.storeId = :storeId")
  Optional<RiskAlert> lock(UUID id, UUID storeId);

  @Query(
      """
      select count(a) from RiskAlert a
      where a.rule = STAFF_TIP and a.raisedAt > :since and array_contains(a.people, :sender)\
      """)
  long countTips(UUID sender, Instant since);
}
