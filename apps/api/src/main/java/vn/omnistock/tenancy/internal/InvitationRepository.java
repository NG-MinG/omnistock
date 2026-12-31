package vn.omnistock.tenancy.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.tenancy.Role;

interface InvitationRepository extends JpaRepository<Invitation, UUID> {
  @Modifying
  @Query(
      """
      update Invitation i set i.revokedAt = :now
      where i.email = :email and i.acceptedAt is null and i.revokedAt is null\
      """)
  void revokePending(String email, Instant now);

  /**
   * Cửa hàng chưa có chủ thì chỉ một người được mời làm chủ: email gõ sai lần trước phải hết hiệu
   * lực.
   */
  @Modifying
  @Query(
      """
      update Invitation i set i.revokedAt = :now
      where i.role = OWNER and i.acceptedAt is null and i.revokedAt is null\
      """)
  void revokePendingOwners(Instant now);

  @Query(
      """
      select count(i) from Invitation i
      where i.email <> :email and i.acceptedAt is null and i.revokedAt is null
        and i.expiresAt > :now\
      """)
  long countPendingExcept(String email, Instant now);

  @Query(
      """
      select count(i) > 0 from Invitation i
      where i.shopRoleId = :shopRoleId and i.acceptedAt is null and i.revokedAt is null
        and i.expiresAt > :now\
      """)
  boolean isRolePending(UUID shopRoleId, Instant now);

  /** Chưa nhận, chưa hủy; hết hạn vẫn tính. */
  @Query(
      """
      select distinct i from Invitation i left join fetch i.storeIds
      where i.acceptedAt is null and i.revokedAt is null
      order by i.expiresAt, i.id\
      """)
  List<Invitation> findPending();

  @Query(
      """
      select count(i) > 0 from Invitation i
      where i.email = :email and i.acceptedAt is null and i.revokedAt is null\
      """)
  boolean isPending(String email);

  record Addressee(String email, Role role, @Nullable UUID shopRoleId) {}

  /** Bản đọc trước khi khóa. Không nạp entity, để lần khóa sau thấy trạng thái mới nhất. */
  @Query("select i.email, i.role, i.shopRoleId from Invitation i where i.id = :id")
  Optional<Addressee> findAddressee(UUID id);

  @Query("select s from Invitation i join i.storeIds s where i.id = :id")
  Set<UUID> findStoreIds(UUID id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Invitation> findAndLockById(UUID id);

  /** Đọc trước khi khóa: vai trò riêng luôn khóa trước lời mời. */
  @Query("select i.shopRoleId from Invitation i where i.codeHash = :codeHash")
  Optional<UUID> findShopRoleId(byte[] codeHash);

  /** Người đến sau chờ khóa rồi thấy lời mời đã dùng, nên một mã chỉ nhận được một lần. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      """
      select i from Invitation i
      where i.codeHash = :codeHash and i.email = :email and i.acceptedAt is null
        and i.revokedAt is null and i.expiresAt > :now\
      """)
  Optional<Invitation> lockUsable(byte[] codeHash, String email, Instant now);
}
