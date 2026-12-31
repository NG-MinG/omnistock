package vn.omnistock.tenancy.internal;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ShopRoleRepository extends JpaRepository<ShopRole, UUID> {
  /** Người sửa và người giao cùng khóa ở đây, nên người được giao luôn nhận bản mới nhất. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<ShopRole> findAndLockById(UUID id);

  @Query(
      """
      select count(r) > 0 from ShopRole r
      where r.active and r.id <> :id and lower(r.name) = lower(:name)\
      """)
  boolean isNameTaken(UUID id, String name);

  long countByActiveTrue();
}
