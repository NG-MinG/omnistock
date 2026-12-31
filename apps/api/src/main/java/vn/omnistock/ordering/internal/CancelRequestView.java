package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.LineStatus;

/**
 * Một yêu cầu hủy đang chờ. {@code needsManager}: bếp không quyết được nữa. {@code canDecide}:
 * người đang xem được quyết yêu cầu này. {@code appliedAt}: người xin đã hủy trước lúc này.
 */
record CancelRequestView(
    UUID id,
    UUID orderId,
    String orderLabel,
    String itemName,
    List<String> options,
    int quantity,
    long amount,
    LineStatus lineStatus,
    boolean goods,
    CancelReason reason,
    @Nullable String note,
    String requestedBy,
    Instant requestedAt,
    @Nullable Instant appliedAt,
    boolean needsManager,
    boolean canDecide) {}
