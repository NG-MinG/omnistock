package vn.omnistock.catalog.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.tenancy.TenantEntity;

/** Món này là vé của loại nào. Không đổi, không xóa: vé bỏ khỏi loại thì chỉ ngừng bán. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class BuffetTicket extends TenantEntity {
  @Id private UUID itemId;
  private UUID planId;

  BuffetTicket(UUID itemId, UUID planId) {
    this.itemId = itemId;
    this.planId = planId;
  }
}
