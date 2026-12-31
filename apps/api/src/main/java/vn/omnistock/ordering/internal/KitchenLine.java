package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.LineStatus;

/**
 * Món trên màn hình bếp: không có giá, vì bếp không cần. {@code canUndoReady} do máy chủ tính, vì
 * đồng hồ máy ở bếp hay sai. Các dòng cùng đơn, cùng lượt gọi là một phiếu. {@code station} trống
 * thì khu nào cũng phải thấy.
 */
record KitchenLine(
    UUID id,
    UUID orderId,
    UUID roundId,
    String orderLabel,
    @Nullable String station,
    String name,
    List<String> options,
    int quantity,
    @Nullable String note,
    LineStatus status,
    Instant sentAt,
    @Nullable Instant readyAt,
    boolean canUndoReady,
    @Nullable UUID cancelRequestId) {}
