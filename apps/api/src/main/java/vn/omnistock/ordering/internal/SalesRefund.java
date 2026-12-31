package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.TenantEntity;

/** Tiền hoàn sau khi đơn đã đóng, trừ vào doanh thu của ngày hoàn. Chỉ ghi thêm. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SalesRefund extends TenantEntity {
  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private long amount;

  /** Phần hoàn mà không có hàng về. */
  private long withoutGoods;

  private LocalDate businessDate;
  private Instant at;

  SalesRefund(UUID id, SalesOrder order, long amount, long withoutGoods) {
    this.id = id;
    storeId = order.storeId();
    orderId = order.id();
    this.amount = amount;
    this.withoutGoods = withoutGoods;
    at = Instant.now();
    businessDate = BusinessDay.of(at);
  }
}
