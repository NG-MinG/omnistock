package vn.omnistock.tenancy.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Invitation extends VersionedEntity {
  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private String email;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable String name;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private Role role;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID shopRoleId;

  private byte[] codeHash;

  @Getter(AccessLevel.PACKAGE)
  private Instant expiresAt;

  private @Nullable Instant acceptedAt;
  private @Nullable Instant revokedAt;

  @Getter(AccessLevel.PACKAGE)
  private UUID createdBy;

  @ElementCollection
  @CollectionTable(name = "invitation_store", joinColumns = @JoinColumn(name = "invitation_id"))
  @Column(name = "store_id")
  private Set<UUID> storeIds = new HashSet<>();

  Invitation(
      String email,
      @Nullable String name,
      Role role,
      @Nullable UUID shopRoleId,
      Collection<UUID> storeIds,
      byte[] codeHash,
      Instant expiresAt,
      UUID createdBy) {
    this.id = UUID.randomUUID();
    this.email = email;
    this.name = name;
    this.role = role;
    this.shopRoleId = shopRoleId;
    this.storeIds.addAll(storeIds);
    this.codeHash = codeHash;
    this.expiresAt = expiresAt;
    this.createdBy = createdBy;
  }

  void accept(Instant at) {
    acceptedAt = at;
  }

  void revoke(Instant at) {
    revokedAt = at;
  }

  boolean accepted() {
    return acceptedAt != null;
  }

  boolean revoked() {
    return revokedAt != null;
  }

  Set<UUID> storeIds() {
    return Set.copyOf(storeIds);
  }
}
