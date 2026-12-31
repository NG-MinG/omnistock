package vn.omnistock.media.internal;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PhotoRepository extends JpaRepository<Photo, UUID> {
  long countByRestrictedFalse();

  long countByRestrictedTrueAndCreatedAtAfter(Instant since);

  boolean existsByIdAndRestrictedTrue(UUID id);

  /** Hai lần gửi cùng ảnh chồng nhau thì lần sau không ghi gì, và cũng không lỗi. */
  @Modifying
  @Query(
      nativeQuery = true,
      value =
          """
          insert into photo (tenant_id, id, created_by, created_at, restricted)
          values (current_tenant_id(), :id, :userId, now(), :restricted)
          on conflict (tenant_id, id) do nothing\
          """)
  void add(UUID id, UUID userId, boolean restricted);
}
