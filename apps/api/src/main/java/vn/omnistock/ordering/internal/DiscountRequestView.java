package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.internal.OrderDiscount.DiscountKind;

/**
 * Khoản giảm giá đang chờ duyệt.
 *
 * @param kind voucher và điểm thì {@code note} là mã voucher
 * @param itemName tên mặt hàng nếu là tặng mặt hàng; null là giảm toàn đơn
 * @param value số tiền bill sẽ giảm nếu được duyệt lúc này
 * @param totalAfter tổng đơn nếu được duyệt lúc này
 * @param needsOwner vượt hạn mức của quản lý
 */
record DiscountRequestView(
    UUID id,
    UUID orderId,
    String orderLabel,
    DiscountKind kind,
    @Nullable String itemName,
    @Nullable Integer quantity,
    @Nullable Integer percent,
    long value,
    long totalAfter,
    DiscountReason reason,
    @Nullable String note,
    boolean billPrinted,
    String requestedBy,
    Instant requestedAt,
    boolean needsOwner,
    boolean canDecide) {}
