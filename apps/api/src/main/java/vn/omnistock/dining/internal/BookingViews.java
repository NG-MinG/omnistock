package vn.omnistock.dining.internal;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.dining.internal.TableBooking.BookingStatus;
import vn.omnistock.dining.internal.TableBooking.CancelReason;

final class BookingViews {
  private BookingViews() {}

  /**
   * @param tableId trống là chọn bàn sau
   * @param version phiên bản người gửi đang sửa; tạo mới thì bỏ trống
   */
  record BookingRequest(
      @NotBlank @Size(max = 100) String guestName,
      @Nullable @Size(max = 30) String phone,
      @NotNull @Min(1) @Max(500) Integer guests,
      @NotNull Instant startsAt,
      @NotNull @Min(30) @Max(720) Integer minutes,
      @Nullable UUID tableId,
      @Nullable @Size(max = 200) String note,
      @Nullable Integer version) {}

  /**
   * @param alreadySeated bàn đã mở sẵn cho chính khách này; trống là mở bàn mới
   */
  record SeatBookingRequest(@NotNull UUID tableId, @Nullable Boolean alreadySeated) {}

  /** {@code reason} trống nghĩa là khách không tới. */
  record EndBookingRequest(@Nullable CancelReason reason) {}

  /**
   * @param phone chỉ còn 3 số cuối khi người xem là phục vụ, hoặc lần đặt đã xong
   * @param fromWeb khách tự đặt, không phải nhân viên ghi
   */
  record BookingView(
      UUID id,
      String guestName,
      @Nullable String phone,
      int guests,
      Instant startsAt,
      int minutes,
      @Nullable UUID tableId,
      @Nullable String tableName,
      @Nullable String note,
      BookingStatus status,
      @Nullable CancelReason reason,
      @Nullable UUID sessionId,
      boolean fromWeb,
      @Nullable Integer version) {
    static BookingView of(TableBooking b, @Nullable String tableName, boolean showPhone) {
      return new BookingView(
          b.id(),
          b.guestName(),
          showPhone || b.endedAt() != null ? b.phone() : PhoneNumber.masked(b.phone()),
          b.guests(),
          b.startsAt(),
          b.minutes(),
          b.tableId(),
          tableName,
          b.note(),
          b.status(),
          b.reason(),
          b.sessionId(),
          b.guestHash() != null,
          b.version());
    }
  }
}
