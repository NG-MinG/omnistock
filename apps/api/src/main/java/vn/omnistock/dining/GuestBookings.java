package vn.omnistock.dining;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Khách tự đặt bàn qua trang của cửa hàng. Bên gọi đã kiểm mã trang, giờ mở cửa, và cho các yêu cầu
 * của một cửa hàng đi lần lượt. Quy tắc: docs/specs/DIN-4-khach-tu-dat-ban.
 */
public interface GuestBookings {
  record Wish(
      String guestName, String phone, int guests, Instant startsAt, @Nullable String note) {}

  enum GuestBookingState {
    WAITING,
    CONFIRMED,
    ARRIVED,
    REJECTED,
    CANCELLED,
    NO_SHOW,
    EXPIRED
  }

  /** Không có tên bàn hay tên nhân viên. */
  record GuestBooking(
      UUID id,
      GuestBookingState state,
      int guests,
      Instant startsAt,
      @Nullable String note,
      Instant placedAt) {}

  /** Gửi lại cùng mã và nội dung thì chỉ trả tình trạng hiện tại. */
  GuestBooking request(UUID storeId, String guestHash, UUID id, Wish wish);

  List<GuestBooking> mine(UUID storeId, String guestHash);

  GuestBooking withdraw(UUID storeId, String guestHash, UUID id);
}
