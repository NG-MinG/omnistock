package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Store extends VersionedEntity {
  @Id private UUID id;
  private String name;
  private @Nullable String address;
  private @Nullable String phone;

  /** In ở cuối phiếu: Wi-Fi, giờ mở cửa, lời cảm ơn. */
  private @Nullable String receiptNote;

  Store(UUID id, String name) {
    this.id = id;
    this.name = name;
  }

  StoreView view() {
    return new StoreView(id, name, address, phone, receiptNote, version());
  }

  void apply(StoreView wanted) {
    name = wanted.name();
    address = wanted.address();
    phone = wanted.phone();
    receiptNote = wanted.receiptNote();
  }
}
