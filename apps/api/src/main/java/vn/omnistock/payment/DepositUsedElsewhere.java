package vn.omnistock.payment;

import java.util.UUID;

/**
 * Cọc của một lần đặt bàn vừa được trừ vào bill không thuộc lượt khách đó. Không phát khi chủ quán
 * tự làm.
 *
 * @param orderId bill vừa được trừ
 * @param total mọi lần trừ như vậy của khoản cọc này, để chia nhỏ ra nhiều bill vẫn thấy
 */
public record DepositUsedElsewhere(UUID storeId, UUID orderId, long total, UUID usedBy) {}
