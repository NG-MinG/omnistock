package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface PartnerNoteRepository extends JpaRepository<PartnerNote, UUID> {
  List<PartnerNote> findTop100ByShopIdOrderByWrittenAtDescIdAsc(UUID shopId);
}
