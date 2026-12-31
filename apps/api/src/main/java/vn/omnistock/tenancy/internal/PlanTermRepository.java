package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

interface PlanTermRepository extends JpaRepository<PlanTerm, UUID> {
  List<PlanTerm> findByOrderByCreatedAtDescIdDesc(Limit limit);

  /** Gói đang dùng: dòng chưa hủy ghi sau cùng. */
  Optional<PlanTerm> findFirstByVoidedAtIsNullOrderByCreatedAtDescIdDesc();
}
