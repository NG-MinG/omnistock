package vn.omnistock.ordering;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Phần khách đang ngồi ở bàn được xem của đơn: không có người ghi, lý do hủy hay số lần in. */
public record GuestOrder(
    long total,
    long discount,
    long serviceFee,
    long surcharge,
    long timeCharge,
    long due,
    boolean billPrinted,
    List<GuestLine> lines) {
  /** {@code inTicket}: món theo vé buffet, {@code amount} chỉ còn tiền tùy chọn. */
  public record GuestLine(
      UUID id,
      String name,
      List<String> options,
      int quantity,
      long amount,
      boolean gift,
      boolean inTicket,
      @Nullable String note,
      LineStatus status) {}
}
