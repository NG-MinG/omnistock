package vn.omnistock.ordering;

import java.util.UUID;

/** Voucher hoặc điểm vừa bị bỏ khỏi bill, hay bị từ chối duyệt. */
public record BenefitReleased(UUID storeId, UUID orderId, UUID id, UUID by) {}
