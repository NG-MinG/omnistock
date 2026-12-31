package vn.omnistock.dining.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.ordering.Orders.Agreed;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lượt khách gửi từ điện thoại. Được nhận thì thành lượt gọi cùng ID trong đơn. */
@Entity
@DynamicUpdate // database chỉ cho sửa phiên và quyết định
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class GuestRound extends VersionedEntity {
  /**
   * Tên và tiền chụp lúc khách gửi, để người xác nhận đọc. {@code inTicket}: lúc gửi thì món này
   * theo vé buffet; lượt cũ không có trường này.
   */
  record RequestedLine(
      UUID itemId,
      List<UUID> optionIds,
      int quantity,
      @Nullable String note,
      String name,
      List<String> options,
      long amount,
      MenuQuotes.@Nullable InTicket inTicket) {
    RoundLine toRoundLine() {
      return new RoundLine(itemId, optionIds, quantity, note);
    }
  }

  @Id private UUID id;
  private UUID storeId;
  private UUID tableId;
  private @Nullable UUID sessionId;
  private String guestHash;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<RequestedLine> lines;

  private long total;

  @Enumerated(EnumType.STRING)
  private ApprovalStatus status;

  private Instant createdAt;
  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;

  GuestRound(
      UUID id, TableRef table, @Nullable UUID sessionId, String guestHash, List<RequestedLine> of) {
    this.id = id;
    storeId = table.storeId();
    tableId = table.id();
    this.sessionId = sessionId;
    this.guestHash = guestHash;
    lines = List.copyOf(of);
    total = lines.stream().mapToLong(RequestedLine::amount).sum();
    status = ApprovalStatus.PENDING;
    createdAt = Instant.now();
  }

  List<RoundLine> roundLines() {
    return lines.stream().map(RequestedLine::toRoundLine).toList();
  }

  /** Giá khách thấy lúc bấm gửi, theo thứ tự món. */
  List<Agreed> agreed() {
    return lines.stream().map(l -> new Agreed(l.amount() / l.quantity(), l.inTicket())).toList();
  }

  /** {@code by} null: vào thẳng bếp vì điện thoại này đã được xác nhận trước đó. */
  void approve(UUID session, @Nullable UUID by) {
    sessionId = session;
    decide(ApprovalStatus.APPROVED, by);
  }

  void reject(UUID by) {
    decide(ApprovalStatus.REJECTED, by);
  }

  private void decide(ApprovalStatus result, @Nullable UUID by) {
    status = result;
    decidedBy = by;
    decidedAt = Instant.now();
  }
}
