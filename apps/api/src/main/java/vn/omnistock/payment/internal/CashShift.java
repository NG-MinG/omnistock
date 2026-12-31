package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lần một người giữ một ngăn tiền. Đóng rồi thì không số nào đổi nữa. */
@Entity
@DynamicUpdate // database chỉ cho sửa các cột đóng ca
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class CashShift extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private UUID drawerId;
  private UUID cashierId;
  private LocalDate businessDate;
  private long openingCash;
  private Instant openedAt;
  private @Nullable Long countedCash;
  private @Nullable Long expectedCash;
  private @Nullable String closeNote;
  private @Nullable UUID closedBy;
  private @Nullable Instant closedAt;

  CashShift(UUID id, CashDrawer drawer, UUID cashierId, long openingCash) {
    this.id = id;
    storeId = drawer.storeId();
    drawerId = drawer.id();
    this.cashierId = cashierId;
    this.openingCash = openingCash;
    openedAt = Instant.now();
    businessDate = BusinessDay.of(openedAt);
  }

  boolean open() {
    return closedAt == null;
  }

  void close(long counted, long expected, @Nullable String note, UUID by) {
    countedCash = counted;
    expectedCash = expected;
    closeNote = note;
    closedBy = by;
    closedAt = Instant.now();
  }
}
