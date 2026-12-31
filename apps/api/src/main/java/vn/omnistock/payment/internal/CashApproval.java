package vn.omnistock.payment.internal;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;

/**
 * Một khoản tiền đang chờ duyệt. {@code orderLabel} chỉ có với hoàn tiền và trả hàng; {@code
 * returned} chỉ có với trả hàng; {@code toDebt}: phần trừ vào nợ của khách, hoặc vào tiền sàn
 * {@code channel} hay đơn vị giao hàng {@code courier} còn nợ cửa hàng, ngoài tiền mặt; {@code
 * depositor}: trả cọc cho ai; {@code canDecide} sai khi người xem chính là người xin.
 */
record CashApproval(
    UUID id,
    CashApprovalKind kind,
    @Nullable String orderLabel,
    long amount,
    String reason,
    @Nullable String supplier,
    @Nullable String depositor,
    String requestedBy,
    Instant requestedAt,
    boolean canDecide,
    long toDebt,
    @Nullable SalesChannel channel,
    @Nullable String courier,
    @Nullable ReturnView returned) {
  enum CashApprovalKind {
    REFUND,
    RETURN,
    PAY_IN,
    PAY_OUT,
    SAFE_DROP,
    DEPOSIT_OUT
  }
}
