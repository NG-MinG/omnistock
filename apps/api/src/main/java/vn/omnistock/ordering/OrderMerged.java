package vn.omnistock.ordering;

import java.util.UUID;

/** Mọi món của một bill vừa dồn sang bill khác, đang giữ khóa cả hai. */
public record OrderMerged(UUID storeId, UUID orderId, UUID intoId, UUID by) {}
