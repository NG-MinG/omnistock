package vn.omnistock.ordering.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.OrderReturns.Request;
import vn.omnistock.ordering.OrderReturns.ReturnCondition;
import vn.omnistock.ordering.OrderReturns.ReturnReason;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.VersionedEntity;

/** Phiếu trả hàng của một đơn đã đóng. Chỉ phần duyệt là sửa được. */
@Entity
@DynamicUpdate // database chỉ cho sửa các cột duyệt
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Getter(AccessLevel.PACKAGE)
class OrderReturn extends VersionedEntity {
  @Embeddable
  record Line(
      UUID lineId,
      int quantity,
      long amount,
      @Enumerated(EnumType.STRING) ReturnCondition condition) {}

  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;

  @Enumerated(EnumType.STRING)
  private ReturnReason reason;

  private @Nullable String note;
  private long amount;
  private String content;
  private @Nullable UUID exchangeOrderId;

  @Enumerated(EnumType.STRING)
  private ApprovalStatus status;

  private UUID requestedBy;
  private Instant requestedAt;
  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;

  @Getter(AccessLevel.NONE)
  @ElementCollection
  @CollectionTable(name = "order_return_line", joinColumns = @JoinColumn(name = "return_id"))
  @OrderColumn(name = "position")
  private List<Line> lines = new ArrayList<>();

  OrderReturn(
      UUID id,
      SalesOrder order,
      Request request,
      List<Line> lines,
      String content,
      @Nullable UUID exchangeOrderId,
      UUID requestedBy) {
    this.id = id;
    storeId = order.storeId();
    orderId = order.id();
    reason = request.reason();
    note = request.note();
    amount = lines.stream().mapToLong(Line::amount).sum();
    this.content = content;
    this.exchangeOrderId = exchangeOrderId;
    this.requestedBy = requestedBy;
    this.lines.addAll(lines);
    status = ApprovalStatus.PENDING;
    requestedAt = Instant.now();
  }

  List<Line> lines() {
    return List.copyOf(lines);
  }

  void decide(ApprovalStatus decision, UUID by) {
    status = decision;
    decidedBy = by;
    decidedAt = Instant.now();
  }
}
