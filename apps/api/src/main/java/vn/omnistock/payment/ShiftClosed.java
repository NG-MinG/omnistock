package vn.omnistock.payment;

import java.util.UUID;

/**
 * Một ca vừa đóng.
 *
 * @param difference tiền đếm được trừ tiền phải có
 */
public record ShiftClosed(UUID storeId, UUID cashierId, long difference) {}
