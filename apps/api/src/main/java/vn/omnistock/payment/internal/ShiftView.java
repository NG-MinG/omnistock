package vn.omnistock.payment.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ApprovalStatus;

/**
 * Đếm mù: ca còn mở thì {@code result} luôn null, để người giữ ca không biết số phải có trước khi
 * đếm.
 */
record ShiftView(
    UUID id,
    String drawerName,
    String cashier,
    LocalDate businessDate,
    long openingCash,
    Instant openedAt,
    @Nullable Instant closedAt,
    @Nullable String closeNote,
    @Nullable CashCount result,
    List<MovementView> movements) {
  /**
   * {@code expected} = đầu ca + bán + thu nợ + nhận cọc − trả cọc + thu khác − chi khác − hoàn −
   * nộp két. {@code roundedOff}, {@code onCredit}, {@code byChannel} và {@code byDeposit} chỉ để
   * giải thích vì sao tiền bán ít hơn tổng bill, không nằm trong phép cộng.
   */
  record CashCount(
      long sales,
      long payIns,
      long payOuts,
      long refunds,
      long safeDrops,
      long expected,
      long counted,
      long difference,
      long roundedOff,
      long onCredit,
      long byChannel,
      long debtPaid,
      long depositsIn,
      long depositsOut,
      long byDeposit) {}

  /** {@code allowed}: chi trong mức chủ cửa hàng cho nên không qua ai duyệt. */
  record MovementView(
      UUID id,
      CashMovement.Kind kind,
      long amount,
      String reason,
      @Nullable String customer,
      ApprovalStatus status,
      boolean allowed,
      Instant createdAt) {}

  record MyShift(@Nullable ShiftView shift) {}
}
