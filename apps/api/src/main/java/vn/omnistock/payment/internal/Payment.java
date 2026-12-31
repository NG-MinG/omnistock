package vn.omnistock.payment.internal;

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
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần thu, chỉ ghi thêm. Thu sai thì hoàn rồi thu lại. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Payment extends TenantEntity {
  /** Chuyển khoản chỉ được thêm vào đây cùng tín hiệu từ ngân hàng (PAY-2). */
  enum Method {
    CASH,
    /** Khách nợ: bill đủ tiền nhưng két không nhận gì. */
    CREDIT,
    /** Sàn thu hộ: bill đủ tiền, sàn trả cửa hàng sau. */
    CHANNEL,
    /** Trừ vào tiền cọc: tiền đã vào két từ lúc nhận cọc. */
    DEPOSIT,
    /** Đơn vị giao hàng ngoài thu hộ: như sàn, họ trả cửa hàng sau. */
    COURIER;

    /** Bên khác đang giữ tiền: hoàn thì trừ vào sổ của họ, không đụng két. */
    boolean heldByOthers() {
      return this == CHANNEL || this == COURIER;
    }
  }

  /**
   * @param amount số bill được trừ; tiền mặt nhận là {@code amount - roundedOff}
   * @param fromReturn không phải khách đưa tiền, mà cấn từ hàng trả
   * @param customer người nợ khi ghi nợ, người đặt cọc khi trừ cọc
   * @param courier đơn vị giao hàng đang giữ tiền
   */
  record PaymentView(
      UUID id,
      Method method,
      long amount,
      long roundedOff,
      long tendered,
      long change,
      boolean fromReturn,
      @Nullable String customer,
      @Nullable String courier,
      @Nullable String courierCode,
      Instant createdAt,
      List<RefundView> refunds) {}

  /**
   * @param roundedOff phần lẻ đã bớt lúc thu, nên không trả lại khách
   * @param toDebt phần trừ vào nợ; tiền mặt ra là {@code amount - roundedOff - toDebt}
   */
  record RefundView(
      UUID id, long amount, long roundedOff, long toDebt, String reason, ApprovalStatus status) {}

  @Id private UUID id;
  private UUID storeId;
  private UUID orderId;
  private UUID shiftId;

  @Enumerated(EnumType.STRING)
  private Method method;

  private long amount;

  /** Phần lẻ cửa hàng bớt: bill coi như đã trả đủ, tiền trong két ít hơn chừng này. */
  private long roundedOff;

  private long tendered;
  private UUID createdBy;
  private Instant createdAt;

  /** Tiền hàng trả cấn sang đơn đổi: đi đôi với lần hoàn của phiếu này trong cùng ca. */
  private @Nullable UUID returnId;

  /** Người nợ, chỉ với {@link Method#CREDIT}. */
  private @Nullable UUID customerId;

  /** Sàn đang giữ tiền, chỉ với {@link Method#CHANNEL}. */
  @Enumerated(EnumType.STRING)
  private @Nullable SalesChannel channel;

  /** Khoản cọc bị trừ, chỉ với {@link Method#DEPOSIT}. */
  private @Nullable UUID depositId;

  /** Đơn vị giao hàng đang giữ tiền, chỉ với {@link Method#COURIER}. */
  private @Nullable UUID courierId;

  private @Nullable String courierCode;

  Payment(
      UUID id,
      CashShift shift,
      UUID orderId,
      long amount,
      long roundedOff,
      long tendered,
      UUID createdBy) {
    this.id = id;
    storeId = shift.storeId();
    shiftId = shift.id();
    this.orderId = orderId;
    method = Method.CASH;
    this.amount = amount;
    this.roundedOff = roundedOff;
    this.tendered = tendered;
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  static Payment onCredit(
      UUID id, CashShift shift, UUID orderId, long amount, UUID customerId, UUID createdBy) {
    var payment = new Payment(id, shift, orderId, amount, 0, amount, createdBy);
    payment.method = Method.CREDIT;
    payment.customerId = customerId;
    return payment;
  }

  static Payment byChannel(
      UUID id, CashShift shift, UUID orderId, long amount, SalesChannel channel, UUID createdBy) {
    var payment = new Payment(id, shift, orderId, amount, 0, amount, createdBy);
    payment.method = Method.CHANNEL;
    payment.channel = channel;
    return payment;
  }

  static Payment fromDeposit(
      UUID id, CashShift shift, UUID orderId, long amount, UUID depositId, UUID createdBy) {
    var payment = new Payment(id, shift, orderId, amount, 0, amount, createdBy);
    payment.method = Method.DEPOSIT;
    payment.depositId = depositId;
    return payment;
  }

  static Payment byCourier(
      UUID id,
      CashShift shift,
      UUID orderId,
      long amount,
      UUID courierId,
      @Nullable String courierCode,
      UUID createdBy) {
    var payment = new Payment(id, shift, orderId, amount, 0, amount, createdBy);
    payment.method = Method.COURIER;
    payment.courierId = courierId;
    payment.courierCode = courierCode;
    return payment;
  }

  /** Bên đang giữ khoản này. */
  Holder holder() {
    return new Holder(channel, courierId);
  }

  /** Phần nợ của đơn gốc chuyển sang đơn đổi. */
  static Payment debtFromReturn(
      UUID returnId, CashShift shift, UUID orderId, long amount, UUID customerId, UUID createdBy) {
    var payment = onCredit(UUID.randomUUID(), shift, orderId, amount, customerId, createdBy);
    payment.returnId = returnId;
    return payment;
  }

  static Payment fromReturn(
      UUID returnId, CashShift shift, UUID orderId, long amount, long roundedOff, UUID createdBy) {
    var payment =
        new Payment(
            UUID.randomUUID(), shift, orderId, amount, roundedOff, amount - roundedOff, createdBy);
    payment.returnId = returnId;
    return payment;
  }

  PaymentView view(@Nullable String customer, @Nullable String courier, List<RefundView> refunds) {
    return new PaymentView(
        id,
        method,
        amount,
        roundedOff,
        tendered,
        tendered - (amount - roundedOff),
        returnId != null,
        customer,
        courier,
        courierCode,
        createdAt,
        refunds);
  }
}
