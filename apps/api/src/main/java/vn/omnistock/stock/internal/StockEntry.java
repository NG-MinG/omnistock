package vn.omnistock.stock.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.TenantEntity;

/** Một dòng sổ kho, chỉ ghi thêm. Số âm là ra khỏi kho. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class StockEntry extends TenantEntity {
  enum Kind {
    SOLD,
    /** Mặt hàng bị hủy nên không còn là hàng bán. */
    SALE_CANCELLED,
    /** Khách trả lại hàng đã mua. */
    SALE_RETURNED,
    /** Hỏng, hết hạn, đổ vỡ, mất, hoặc mặt hàng đã nấu rồi bị hủy. */
    WRITTEN_OFF,
    USED,
    /** Trả nhà cung cấp. */
    RETURNED,
    RECEIVED,
    COUNTED,
    TRANSFERRED_OUT,
    /** Hàng tới từ cửa hàng khác, hoặc về lại vì phiếu chuyển bị hủy. */
    TRANSFERRED_IN,
    /** Số thực nhận trừ số đã gửi. */
    TRANSFER_GAP
  }

  /** Việc gây ra dòng sổ. {@code portions}: số phần mặt hàng, để trả lại đúng một phần khi hủy. */
  record Source(UUID storeId, UUID id, int line, int portions, @Nullable UUID actorId) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID storeId;
  private UUID stockItemId;

  @Enumerated(EnumType.STRING)
  private Kind kind;

  private long quantity;
  private UUID sourceId;
  private int sourceLine;
  private int portions;
  private @Nullable UUID actorId;
  private Instant at;
  private LocalDate businessDate;

  /** Giá vốn lúc ghi sổ, phần nghìn đồng một đơn vị; trống là lúc đó chưa biết giá. */
  private @Nullable Long unitCost;

  /** Mặt hàng đã bán, chỉ có ở dòng {@link Kind#SOLD}. */
  private @Nullable UUID menuItemId;

  StockEntry(Source source, Kind kind, UUID stockItemId, long quantity) {
    storeId = source.storeId();
    sourceId = source.id();
    sourceLine = source.line();
    portions = source.portions();
    actorId = source.actorId();
    this.kind = kind;
    this.stockItemId = stockItemId;
    this.quantity = quantity;
    at = Instant.now();
    businessDate = BusinessDay.of(at);
  }

  /** Chỉ gọi trước khi lưu. */
  StockEntry costing(@Nullable Long cost) {
    unitCost = cost;
    return this;
  }

  StockEntry forItem(UUID itemId) {
    menuItemId = itemId;
    return this;
  }
}
