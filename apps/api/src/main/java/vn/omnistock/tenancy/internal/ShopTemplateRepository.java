package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface ShopTemplateRepository extends JpaRepository<ShopTemplate, UUID> {
  List<ShopTemplate> findAllByOrderByNameAscIdAsc();

  boolean existsByActiveTrueAndNameIgnoreCaseAndIdNot(String name, UUID id);
}
