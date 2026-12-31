package vn.omnistock.tenancy.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import java.util.Collection;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Một người ở một cửa hàng. Khóa trong database là (tenant_id, user_id); một phiên Hibernate chỉ
 * thấy một cửa hàng nên {@code userId} đủ để phân biệt.
 */
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Membership extends VersionedEntity {
  enum Status {
    ACTIVE,
    DISABLED
  }

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID userId;

  @Getter(AccessLevel.PACKAGE)
  private String email;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable String name;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID photoId;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private Role role;

  /** Có giá trị thì {@code role} là việc đứng đầu của vai trò riêng đó (docs/specs/TEN-11). */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID shopRoleId;

  @Embedded private @Nullable MemberProfile profile;

  @Enumerated(EnumType.STRING)
  private Status status;

  @ElementCollection
  @CollectionTable(name = "membership_store", joinColumns = @JoinColumn(name = "user_id"))
  @Column(name = "store_id")
  private Set<UUID> storeIds = new HashSet<>();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  Membership(UUID userId) {
    this.userId = userId;
  }

  /** Nhận việc lần đầu, hoặc nhận lại người đã ngừng. Lời mời không ghi tên thì giữ tên cũ. */
  void activate(
      String newEmail,
      @Nullable String newName,
      Role newRole,
      @Nullable UUID newShopRoleId,
      Collection<UUID> newStoreIds) {
    email = newEmail;
    if (newName != null) {
      name = newName;
    }
    status = Status.ACTIVE;
    assign(newRole, newShopRoleId, newStoreIds);
  }

  void assign(Role newRole, @Nullable UUID newShopRoleId, Collection<UUID> newStoreIds) {
    role = newRole;
    shopRoleId = newShopRoleId;
    storeIds.retainAll(newStoreIds);
    storeIds.addAll(newStoreIds);
  }

  void rename(@Nullable String newName) {
    name = newName;
  }

  void changePhoto(@Nullable UUID newPhotoId) {
    photoId = newPhotoId;
  }

  /** Hibernate trả null khi mọi cột đều trống. */
  MemberProfile profile() {
    return Objects.requireNonNullElse(profile, MemberProfile.NONE);
  }

  void changeProfile(MemberProfile next) {
    profile = next;
  }

  /** Người đã nghỉ thì cửa hàng không còn lý do giữ ảnh, số điện thoại của họ. */
  void disable() {
    status = Status.DISABLED;
    photoId = null;
    profile = profile().afterLeaving();
  }

  boolean active() {
    return status == Status.ACTIVE;
  }

  Set<UUID> storeIds() {
    return Set.copyOf(storeIds);
  }

  String shortName() {
    if (name != null) {
      return name;
    }
    int at = email.indexOf('@');
    return at > 0 ? email.substring(0, at) : email;
  }

  /** Dùng khi {@link #shortName} trùng với người khác. */
  String fullName() {
    return name == null ? email : name + " (" + email + ")";
  }

  Member view() {
    return new Member(
        userId, email, name, role, shopRoleId, active(), storeIds(), photoId, profile());
  }
}
