package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class CashDrawer extends VersionedEntity {
  record DrawerView(
      UUID id,
      @NotBlank @Size(max = 50) String name,
      @NotNull Boolean active,
      @Nullable Integer version) {
    DrawerView normalized(UUID id, @Nullable Integer version) {
      return new DrawerView(id, name.strip(), active, version);
    }
  }

  @Id private UUID id;
  private UUID storeId;
  private String name;
  private boolean active;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  CashDrawer(UUID id, UUID storeId) {
    this.id = id;
    this.storeId = storeId;
  }

  void apply(DrawerView wanted) {
    name = wanted.name();
    active = wanted.active();
  }

  DrawerView view() {
    return new DrawerView(id, name, active, version());
  }
}
