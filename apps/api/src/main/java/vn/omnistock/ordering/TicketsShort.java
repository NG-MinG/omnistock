package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;

/**
 * Bàn buffet vừa đóng mà từng có nhiều khách hơn số vé (docs/specs/DIN-9). Phát sau khi đã ghi nhật
 * ký.
 *
 * @param orderId bill chính của bàn
 * @param missing số vé thiếu, theo số khách cao nhất từng ghi
 * @param amount {@code missing} nhân giá vé có tiền thấp nhất của loại đó
 * @param people người bán vé và người đóng bàn
 */
public record TicketsShort(
    UUID storeId, UUID orderId, int missing, int mostGuests, long amount, List<UUID> people) {}
