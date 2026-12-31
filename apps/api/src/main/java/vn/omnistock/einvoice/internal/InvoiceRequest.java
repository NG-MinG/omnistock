package vn.omnistock.einvoice.internal;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.Orders.Sale;
import vn.omnistock.tenancy.VersionedEntity;

/** Khách của một đơn cần hóa đơn. Mỗi đơn nhiều nhất một yêu cầu chưa hủy. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class InvoiceRequest extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private LocalDate businessDate;

  @Enumerated(EnumType.STRING)
  private InvoiceStatus status;

  @Embedded private Buyer buyer;

  /** Chỉ có khi thông tin lấy từ hồ sơ khách, để xóa theo hồ sơ. */
  private @Nullable UUID customerId;

  /** Chép từ đơn lúc chuyển sang chờ xuất. */
  private @Nullable Long amount;

  @Embedded private @Nullable IssuedInvoice invoice;

  /** Trống khi khách tự điền. */
  private @Nullable UUID askedBy;

  private @Nullable String askedDevice;
  private Instant askedAt;
  private @Nullable UUID cancelledBy;
  private @Nullable Instant cancelledAt;
  private @Nullable String cancelReason;

  InvoiceRequest(
      UUID id, UUID storeId, Sale sale, Buyer buyer, @Nullable UUID by, @Nullable String device) {
    this.id = id;
    this.storeId = storeId;
    orderId = sale.id();
    businessDate = sale.day();
    this.buyer = buyer;
    askedBy = by;
    askedDevice = device;
    askedAt = Instant.now();
    status = InvoiceStatus.HELD;
  }

  void from(@Nullable UUID customer) {
    customerId = customer;
  }

  void change(Buyer wanted) {
    buyer = wanted;
  }

  void ready(long total) {
    status = InvoiceStatus.WAITING;
    amount = total;
  }

  boolean editable() {
    return status == InvoiceStatus.HELD || status == InvoiceStatus.WAITING;
  }

  void moveTo(UUID order, LocalDate day) {
    orderId = order;
    businessDate = day;
  }

  void cancel(@Nullable UUID by, String reason) {
    status = InvoiceStatus.CANCELLED;
    cancelledBy = by;
    cancelledAt = Instant.now();
    cancelReason = reason;
  }

  void erase() {
    buyer = Buyer.ERASED;
    customerId = null;
  }

  void recorded(IssuedInvoice issued) {
    status = InvoiceStatus.RECORDED;
    invoice = issued;
  }
}
