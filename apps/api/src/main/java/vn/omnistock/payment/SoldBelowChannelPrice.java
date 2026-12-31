package vn.omnistock.payment;

import java.util.UUID;

/**
 * Vừa ghi một đơn từ file sàn với giá thấp hơn giá kênh. Phát sau khi đã ghi nhật ký, đúng một lần
 * cho mỗi đơn.
 *
 * @param below tổng tiền thấp hơn giá kênh, gồm voucher của shop
 * @param permille mức thấp nhiều nhất, của một dòng hay của cả đơn
 */
public record SoldBelowChannelPrice(
    UUID storeId, UUID importId, long below, int permille, UUID importedBy) {}
