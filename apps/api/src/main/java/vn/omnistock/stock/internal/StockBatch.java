package vn.omnistock.stock.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Một đợt hàng cùng ngày hết hạn, cùng số lô. Ghi xong chỉ còn chốt số còn và đánh dấu bỏ được. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockBatch extends VersionedEntity {
  record Content(UUID stockItemId, long quantity, LocalDate expiresOn, @Nullable String lot) {}

  @Id private UUID id;
  private UUID storeId;
  private UUID stockItemId;
  private LocalDate expiresOn;
  private @Nullable String lot;
  private long quantity;

  /** Số còn ở lần chốt gần nhất; hàng ra từ đó tới nay chưa trừ vào đây. */
  private long remaining;

  private @Nullable UUID sourceId;
  private UUID notedBy;
  private Instant notedAt;
  private @Nullable UUID removedBy;
  private @Nullable Instant removedAt;

  /**
   * @param sourceId phiếu nhập hoặc phiếu chuyển; trống khi ghi riêng
   */
  StockBatch(UUID id, UUID storeId, Content content, @Nullable UUID sourceId, UUID notedBy) {
    this.id = id;
    this.storeId = storeId;
    stockItemId = content.stockItemId();
    expiresOn = content.expiresOn();
    lot = content.lot();
    quantity = content.quantity();
    remaining = quantity;
    this.sourceId = sourceId;
    this.notedBy = notedBy;
    notedAt = Instant.now();
  }

  boolean sameAs(UUID store, UUID person, Content content) {
    return storeId.equals(store) && notedBy.equals(person) && content.equals(content());
  }

  Content content() {
    return new Content(stockItemId, quantity, expiresOn, lot);
  }

  /** Cùng một lô dù người gõ viết thường hay thừa dấu cách. */
  static @Nullable String lotOf(@Nullable String typed) {
    return typed == null || typed.isBlank()
        ? null
        : typed.strip().replaceAll("\\s+", " ").toUpperCase(Locale.ROOT);
  }

  void settle(long left) {
    remaining = left;
  }

  void remove(UUID by) {
    removedBy = by;
    removedAt = Instant.now();
  }
}
