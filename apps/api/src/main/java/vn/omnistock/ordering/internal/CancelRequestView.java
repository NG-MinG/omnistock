package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Một yêu cầu hủy đang chờ. {@code canDecide}: người đang xem được quyết yêu cầu này. {@code
 * appliedAt}: người xin đã hủy trước lúc này.
 */
record CancelRequestView(
    UUID id,
    UUID orderId,
    String orderLabel,
    String itemName,
    List<String> options,
    int quantity,
    long amount,
    CancelReason reason,
    @Nullable String note,
    String requestedBy,
    Instant requestedAt,
    @Nullable Instant appliedAt,
    boolean canDecide) {}
