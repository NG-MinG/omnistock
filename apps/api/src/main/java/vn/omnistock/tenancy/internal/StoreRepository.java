package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.tenancy.StoreSign;

interface StoreRepository extends JpaRepository<Store, UUID> {
  List<Store> findAllByOrderByNameAscIdAsc();

  @Transactional(readOnly = true)
  @Query("select s.id from Store s")
  List<UUID> findAllIds();

  @Query(
      """
      select new vn.omnistock.tenancy.StoreSign(
        concat(t.name, ', ', s.name), t.logoId, s.address, s.phone,
        case when t.trainingOf is null then false else true end)
      from Store s join Tenant t on t.id = s.tenantId where s.id = :id\
      """)
  Optional<StoreSign> findSign(UUID id);
}
