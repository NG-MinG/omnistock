package vn.omnistock.ordering;

import java.util.UUID;

/**
 * Vừa duyệt hủy {@code quantity} phần của món ở vị trí {@code position} trong lượt gọi.
 *
 * @param cooked đã nấu nên nguyên liệu không lấy lại được
 */
public record ItemCancelled(
    UUID storeId,
    UUID requestId,
    UUID roundId,
    int position,
    int quantity,
    boolean cooked,
    UUID approvedBy) {}
