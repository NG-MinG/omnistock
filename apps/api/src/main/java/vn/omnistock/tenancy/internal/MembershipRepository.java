package vn.omnistock.tenancy.internal;

import jakarta.persistence.LockModeType;
import jakarta.persistence.Tuple;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

interface MembershipRepository extends JpaRepository<Membership, UUID> {
  /**
   * Người đang làm ở cửa hàng.
   *
   * @param trainingOf cửa hàng thật, nếu đây là cửa hàng tập huấn; nơi gọi phải hỏi lại người này ở
   *     đó
   * @param dayClosesAt giờ chốt ngày của cửa hàng
   */
  record Visitor(CurrentUser user, @Nullable UUID trainingOf, int dayClosesAt) {}

  /** Chạy ở đầu mỗi request, nên ngừng nhân viên hoặc khóa cửa hàng có hiệu lực ngay. */
  @Transactional(readOnly = true)
  default Optional<Visitor> findVisitor(UUID tenantId, UUID userId, Collection<Tenant.Kind> kinds) {
    // Mỗi cửa hàng của người này là một dòng, cùng trỏ tới một Membership.
    return findWorking(tenantId, userId, kinds).stream()
        .findFirst()
        .map(w -> {
          var member = w.get("member", Membership.class);
          var own = w.get("shopRole", ShopRole.class);
          return new Visitor(
              own == null
                  ? new CurrentUser(userId, tenantId, member.role(), member.storeIds())
                  : new CurrentUser(
                      userId, tenantId, own.main(), own.roles(), own.denied(), member.storeIds()),
              w.get("trainingOf", UUID.class),
              w.get("dayClosesAt", Integer.class));
        });
  }

  @Query(
      """
      select m as member, r as shopRole, t.trainingOf as trainingOf, t.dayClosesAt as dayClosesAt
      from Membership m join Tenant t on t.id = :tenantId left join fetch m.storeIds
        left join ShopRole r on r.id = m.shopRoleId
      where m.userId = :userId and m.status = ACTIVE and t.status = ACTIVE and t.kind in :kinds
        and (t.trainingEndsAt is null or t.trainingEndsAt > instant)\
      """)
  List<Tuple> findWorking(UUID tenantId, UUID userId, Collection<Tenant.Kind> kinds);

  /** Chỉ hỏi khi đã không tìm thấy người đang làm, để nói đúng lý do với người của cửa hàng. */
  @Transactional(readOnly = true)
  @Query(
      """
      select count(m) > 0 from Membership m join Tenant t on t.id = :tenantId
      where m.userId = :userId and m.status = ACTIVE and t.status = SUSPENDED\
      """)
  boolean isShutOutBySuspension(UUID tenantId, UUID userId);

  /**
   * Gọi trong {@code TenantContext.callAsUser}, khi chưa chọn cửa hàng: RLS chỉ cho thấy dòng của
   * mình.
   */
  @Transactional(readOnly = true)
  @Query(
      """
      select new vn.omnistock.tenancy.internal.MyTenant(
        t.id, t.kind, t.name, t.logoId, t.line, t.dayClosesAt, m.role,
        r.name, r.roles, r.denied,
        case when t.status = SUSPENDED then true else false end, t.partnerName, t.planEndsOn,
        t.trainingEndsAt)
      from Membership m join Tenant t on t.id = m.tenantId
        left join ShopRole r on r.tenantId = m.tenantId and r.id = m.shopRoleId
      where m.status = ACTIVE
        and (t.trainingOf is null
          or t.status = ACTIVE and t.trainingEndsAt > instant and exists (
            select 1 from Membership real
            where real.tenantId = t.trainingOf and real.userId = m.userId and real.status = ACTIVE))
      order by t.name, t.id\
      """)
  List<MyTenant> findMyTenants();

  /** Như {@link #findMyTenants}: gọi trong {@code callAsUser}. Các đại lý mà người này đang làm. */
  @Transactional(readOnly = true)
  @Query(
      """
      select t.id from Membership m join Tenant t on t.id = m.tenantId
      where m.status = ACTIVE and t.status = ACTIVE and t.kind = PARTNER\
      """)
  List<UUID> findMyPartners();

  List<Membership> findAllByOrderByEmailAscUserIdAsc();

  @Query("select count(m) from Membership m where m.status = ACTIVE and m.role in :roles")
  long countWorking(Collection<Role> roles);

  @Query("select count(m) from Membership m where m.status = ACTIVE and m.shopRoleId = :shopRoleId")
  long countHolding(UUID shopRoleId);

  /** Vai trò riêng vừa đổi việc: người đang giữ, kể cả người đã nghỉ, theo việc đứng đầu mới. */
  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query(
      "update versioned Membership m set m.role = :role"
          + " where m.shopRoleId = :shopRoleId and m.role <> :role")
  void moveHolders(UUID shopRoleId, Role role);

  @Query("select count(m) from Membership m where m.status = ACTIVE")
  long countActive();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Membership> findAndLockByUserId(UUID userId);

  /**
   * Khóa mọi chủ cửa hàng theo thứ tự cố định, để hai chủ cửa hàng không thể ngừng nhau cùng lúc.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select m from Membership m where m.role = OWNER and m.status = ACTIVE order by m.userId")
  List<Membership> lockActiveOwners();
}
