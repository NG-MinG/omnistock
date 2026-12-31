package vn.omnistock.ordering;

import java.util.UUID;

/**
 * Khách thực trả bao nhiêu cho một mặt hàng của bill, sau mọi khoản giảm.
 *
 * @param paid luôn lớn hơn 0: mặt hàng tặng, mặt hàng được giảm hết không có ở đây
 */
public record PaidItem(UUID itemId, String name, long paid) {}
