package vn.omnistock.ordering.internal;

import java.time.Duration;
import java.time.Instant;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

/** Khi nào người xin được hủy trước, quản lý duyệt sau. Quy tắc: docs/specs/DIN-1. */
record LateCancel(boolean allowed, Duration patience, long mostAmount, int mostTimes) {
  static LateCancel of(Settings.InForce rules) {
    return new LateCancel(
        rules.on(Setting.LATE_CANCEL),
        rules.time(Setting.LATE_CANCEL_WAIT),
        rules.amount(Setting.LATE_CANCEL_AMOUNT),
        rules.count(Setting.LATE_CANCEL_COUNT));
  }

  /** Trống là không bao giờ: chưa bật, là vé buffet, quá mức tiền, hoặc khách đã thấy tạm tính. */
  @Nullable Instant from(SalesOrder order, @Nullable OrderLine line, Instant requestedAt) {
    return allowed
            && line != null
            && !line.ticket()
            && line.amount() <= mostAmount
            && order.billPrintedAt() == null
        ? requestedAt.plus(patience)
        : null;
  }
}
