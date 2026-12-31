package vn.omnistock.dining;

import java.util.UUID;

/**
 * Vừa đóng một bàn mà giờ tính tiền đã kết thúc trước đó khá lâu. Số liệu cộng 7 ngày của người
 * dừng giờ ở cửa hàng này. Không phát khi người dừng là chủ quán.
 *
 * @param early số lượt như vậy
 * @param stops mọi lượt người đó dừng giờ và bàn đã đóng
 * @param unbilled tiền giờ ước tính của khoảng từ lúc dừng tới lúc đóng bàn
 */
public record ClockStoppedEarly(
    UUID storeId, UUID stoppedBy, int early, int stops, long unbilled) {}
