package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.tenancy.ConfigKey;

interface ConfigVersionRepository extends JpaRepository<ConfigVersion, UUID> {
  /** Giữ tới hết transaction. {@code scope}: cửa hàng, cửa hàng và phần. */
  @Query(
      nativeQuery = true,
      value =
          """
          select count(*) from pg_advisory_xact_lock(
            hashtextextended('config:' || cast(:scope as text), 0))\
          """)
  long lock(String scope);

  @Query(
      """
      select v from ConfigVersion v
      where v.part in :parts
        and (:storeId is null or v.storeId = :storeId)
        and (v.changedAt < :at or (v.changedAt = :at and v.id < :after))
      order by v.changedAt desc, v.id desc\
      """)
  List<ConfigVersion> latest(
      Collection<ConfigKey> parts, @Nullable UUID storeId, Instant at, UUID after, Limit limit);
}
