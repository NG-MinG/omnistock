package vn.omnistock.tenancy.internal;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;

@Service
@RequiredArgsConstructor
class StaffService implements StaffDirectory {
  private final MembershipRepository memberships;
  private final ShopRoleRepository shopRoles;

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, String> displayNames(Collection<UUID> userIds) {
    if (userIds.isEmpty()) {
      return Map.of();
    }
    // Đọc cả cửa hàng (vài chục người) để một người luôn có cùng một tên trên mọi màn hình.
    var staff = memberships.findAll();
    var holders =
        staff.stream()
            .collect(Collectors.groupingBy(StaffService::sameLook, Collectors.counting()));
    return staff.stream()
        .filter(m -> userIds.contains(m.userId()))
        .collect(
            Collectors.toMap(
                Membership::userId,
                m -> holders.getOrDefault(sameLook(m), 0L) > 1 ? m.fullName() : m.shortName()));
  }

  @Override
  @Transactional(readOnly = true)
  public List<Colleague> workingAt(UUID storeId) {
    var working =
        memberships.findAll().stream()
            .filter(Membership::active)
            .filter(m -> m.role() == Role.OWNER || m.storeIds().contains(storeId))
            .toList();
    var names = displayNames(working.stream().map(Membership::userId).toList());
    var own = shopRoles.findAll().stream().collect(Collectors.toMap(ShopRole::id, ShopRole::roles));
    return working.stream()
        .map(m ->
            new Colleague(
                m.userId(),
                names.getOrDefault(m.userId(), ""),
                m.role(),
                m.shopRoleId() == null
                    ? Set.of(m.role())
                    : own.getOrDefault(m.shopRoleId(), Set.of(m.role()))))
        .sorted(Comparator.comparing(Colleague::name).thenComparing(Colleague::userId))
        .toList();
  }

  /** "Lan" và "lan" nhìn như một người. */
  private static String sameLook(Membership m) {
    return m.shortName().toLowerCase(Locale.ROOT);
  }

  @Override
  @Transactional(readOnly = true)
  public boolean runsShopAlone(CurrentUser user) {
    return user.role() == Role.OWNER
        && memberships.countWorking(List.of(Role.OWNER, Role.MANAGER)) == 1;
  }
}
