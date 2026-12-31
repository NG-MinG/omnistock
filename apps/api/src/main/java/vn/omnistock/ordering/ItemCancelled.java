package vn.omnistock.ordering;

import java.util.UUID;

/** Vừa duyệt hủy {@code quantity} phần của mặt hàng ở vị trí {@code position} trong lượt gọi. */
public record ItemCancelled(
    UUID storeId, UUID requestId, UUID roundId, int position, int quantity, UUID approvedBy) {}
