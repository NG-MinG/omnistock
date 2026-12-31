package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface SettingValueRepository extends JpaRepository<SettingValue, UUID> {
  List<SettingValue> findAllByStoreIdIsNull();

  List<SettingValue> findAllByStoreId(UUID storeId);

  /** Của cả cửa hàng và của riêng cửa hàng này. */
  @Query(
      """
      select v from SettingValue v
      where v.value is not null and (v.storeId is null or v.storeId = :storeId)\
      """)
  List<SettingValue> inForceAt(UUID storeId);
}
