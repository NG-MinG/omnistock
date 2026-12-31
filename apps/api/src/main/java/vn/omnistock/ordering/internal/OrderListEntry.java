package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;

/**
 * Một dòng ở danh sách đơn.
 *
 * @param items số phần chưa hủy
 * @param waiting số phần bếp chưa xong
 * @param ready số phần bếp đã xong, chưa giao
 * @param due âm nghĩa là đã thu dư
 */
record OrderListEntry(
    UUID id,
    int number,
    OrderKind kind,
    SalesChannel channel,
    @Nullable String channelCode,
    String label,
    OrderStatus status,
    LocalDate businessDate,
    Instant openedAt,
    @Nullable Instant closedAt,
    String openedBy,
    long items,
    long waiting,
    long ready,
    long pendingCancels,
    boolean billPrinted,
    boolean awaitingReturn,
    long total,
    long discount,
    long paid,
    long refunded,
    long due) {}
