package vn.omnistock.einvoice.internal;

import java.time.Instant;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/**
 * Những gì người cầm phiếu được biết. Không bao giờ có thông tin đã điền: ai nhặt được phiếu cũng
 * mở được trang này.
 *
 * @param until hạn điền; trống khi đơn chưa đóng
 */
record GuestInvoice(
    String shop,
    boolean training,
    int number,
    LocalDate day,
    long total,
    State state,
    @Nullable Instant until) {
  enum State {
    READY,
    /** Chính điện thoại này đã gửi, còn sửa được. */
    SENT,
    /** Người khác đã gửi, hoặc cửa hàng đã ghi số hóa đơn. */
    TAKEN,
    EXPIRED,
    /** Đơn đã hủy hoặc đã dồn sang bill khác. */
    GONE
  }
}
