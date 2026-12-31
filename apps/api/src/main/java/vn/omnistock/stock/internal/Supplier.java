package vn.omnistock.stock.internal;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Nhà cung cấp, dùng chung mọi cửa hàng; nợ thì tính riêng từng cửa hàng. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Supplier extends VersionedEntity {
  /**
   * {@code termDays}: được nợ bao nhiêu ngày; trống là không theo dõi hạn. {@code details} trống
   * khi ghi là giữ như cũ.
   */
  record SupplierView(
      UUID id,
      String name,
      @Nullable String phone,
      @Nullable Integer termDays,
      boolean active,
      @Nullable SupplierDetails details,
      @Nullable Integer version) {}

  @Id private UUID id;
  private String name;
  private @Nullable String phone;
  private @Nullable Integer termDays;
  private boolean active;
  @Embedded private @Nullable SupplierDetails details;
  private Instant updatedAt;

  Supplier(SupplierView wanted) {
    id = wanted.id();
    apply(wanted);
  }

  final void apply(SupplierView wanted) {
    name = wanted.name();
    phone = wanted.phone();
    termDays = wanted.termDays();
    active = wanted.active();
    if (wanted.details() != null) {
      details = wanted.details();
    }
    updatedAt = Instant.now();
  }

  /** Hibernate trả null khi mọi cột đều trống. */
  SupplierDetails details() {
    return Objects.requireNonNullElse(details, SupplierDetails.NONE);
  }

  SupplierView view() {
    return new SupplierView(id, name, phone, termDays, active, details(), version());
  }
}
