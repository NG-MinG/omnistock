package vn.omnistock.dining.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Một lượt khách ngồi tại một bàn. Phiên trỏ tới bill chính; các bill khác do module ordering giữ.
 * Bàn gộp vẫn có phiên riêng, trỏ tới phiên của bàn chính, nên khách quét mã ở đó không bị lạc.
 */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class TableSession extends VersionedEntity {
  /**
   * @param orderId bill nhận món gọi thêm: bill chính, hoặc bill khác nếu bill chính đã đóng riêng
   * @param guests số khách của cả bàn, trống là chưa ghi
   * @param closedBills bill đã đóng riêng, bill chính đứng đầu
   * @param clocks các đoạn tính giờ của bàn và các bàn gộp, theo thứ tự bắt đầu
   * @param buffet vé buffet của bàn; trống khi không có vé hoặc bàn đã đóng
   */
  record SessionView(
      UUID id,
      UUID tableId,
      String tableName,
      UUID orderId,
      Instant openedAt,
      @Nullable Instant closedAt,
      @Nullable Integer guests,
      List<JoinedTable> joined,
      List<Orders.ClosedBill> closedBills,
      List<TableClock.ClockView> clocks,
      Orders.@Nullable Buffet buffet) {}

  /** {@code orderId}: bill bàn này mang theo khi được gộp vào; có thể đã dồn sang bill khác. */
  record JoinedTable(UUID sessionId, UUID tableId, String tableName, @Nullable UUID orderId) {}

  @Id private UUID id;
  private UUID storeId;
  private UUID tableId;

  /** Trống chỉ khi bàn trống được gộp vào bàn khác. */
  private @Nullable UUID orderId;

  private @Nullable UUID mergedInto;

  /** Phụ thu đã chốt cho lượt khách này. */
  private long surcharge;

  private UUID openedBy;
  private Instant openedAt;
  private @Nullable UUID closedBy;
  private @Nullable Instant closedAt;

  TableSession(UUID id, DiningTable table, UUID orderId, UUID openedBy) {
    this.id = id;
    storeId = table.storeId();
    tableId = table.id();
    this.orderId = orderId;
    surcharge = table.surcharge();
    this.openedBy = openedBy;
    openedAt = Instant.now();
  }

  /** Bàn trống được gộp vào {@code root}: không có bill riêng. */
  TableSession(DiningTable table, TableSession root, UUID openedBy) {
    id = UUID.randomUUID();
    storeId = table.storeId();
    tableId = table.id();
    mergedInto = root.id;
    surcharge = table.surcharge();
    this.openedBy = openedBy;
    openedAt = Instant.now();
  }

  /** ID phiên của bàn chính. */
  UUID rootId() {
    return mergedInto == null ? id : mergedInto;
  }

  UUID mainOrderId() {
    return Objects.requireNonNull(orderId, "bàn gộp không giữ bill chính");
  }

  void joinTo(TableSession root) {
    mergedInto = root.id;
  }

  void carry(UUID billId) {
    orderId = billId;
  }

  void standAlone(UUID newOrderId) {
    mergedInto = null;
    orderId = newOrderId;
  }

  /** Rời nhóm tay không: bill cũ ở lại, bàn khác mang theo được. */
  void leaveBill() {
    orderId = null;
  }

  boolean open() {
    return closedAt == null;
  }

  /** Trả phần phụ thu tăng thêm. Sang bàn rẻ hơn thì giữ số đã chốt. */
  long moveTo(DiningTable table) {
    tableId = table.id();
    long more = Math.max(0, table.surcharge() - surcharge);
    surcharge += more;
    return more;
  }

  void close(UUID by) {
    closedBy = by;
    closedAt = Instant.now();
  }

  SessionView view(
      DiningTable table,
      UUID receivingBill,
      @Nullable Integer guests,
      List<JoinedTable> joined,
      List<Orders.ClosedBill> closedBills,
      List<TableClock.ClockView> clocks,
      Orders.@Nullable Buffet buffet) {
    return new SessionView(
        id,
        tableId,
        table.name(),
        receivingBill,
        openedAt,
        closedAt,
        guests,
        joined,
        closedBills,
        clocks,
        buffet);
  }
}
