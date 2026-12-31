package vn.omnistock.tenancy.internal;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface ShopReasonRepository extends JpaRepository<ShopReason, UUID> {
  Optional<ShopReason> findByUsedFor(ShopReason.Use usedFor);
}
