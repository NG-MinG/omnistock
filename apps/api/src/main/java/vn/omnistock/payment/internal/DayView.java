package vn.omnistock.payment.internal;

import java.time.LocalDate;
import java.util.List;

/**
 * Một ngày kinh doanh của một cửa hàng. Không có tổng tiền mặt của ca đang mở, vì quản lý cũng có
 * thể là người giữ ca đó.
 */
record DayView(LocalDate date, SalesView sales, long pendingApprovals, List<ShiftView> shifts) {
  record SalesView(
      long completedOrders,
      long openOrders,
      long sales,
      long discounted,
      long serviceFees,
      long surcharges,
      long timeCharges,
      long refunded,
      long cancelledItems,
      long cancelledAmount,
      long wastedAmount,
      long refusedCancels,
      List<HourView> hours) {}

  /** Bán được theo giờ khách trả xong. Chỉ có giờ có đơn, theo thứ tự thời gian. */
  record HourView(int hour, long orders, long sales) {}
}
