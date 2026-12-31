package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Dữ liệu vào, ra của báo giá (docs/specs/ORD-9). */
final class SalesQuotes {
  private SalesQuotes() {}

  /** {@code price} trống: theo giá máy. */
  record NewQuoteLine(UUID itemId, int quantity, @Nullable Long price) {}

  record NewQuote(
      String title,
      @Nullable UUID customerId,
      @Nullable String note,
      LocalDate validUntil,
      List<NewQuoteLine> lines) {
    NewQuote {
      lines = List.copyOf(lines);
    }
  }

  /** {@code WAITING}: chưa giao chuyến nào. {@code EXPIRED}: quá hạn mà chưa giao. */
  enum QuoteState {
    WAITING,
    EXPIRED,
    PARTLY,
    DONE,
    CLOSED
  }

  /** {@code delivered}: tiền hàng đã giao, tính theo giá báo. */
  record QuoteEntry(
      UUID id,
      int number,
      String title,
      @Nullable String customerName,
      LocalDate validUntil,
      QuoteState state,
      Instant createdAt,
      long total,
      long delivered) {}

  record QuoteLineView(
      UUID itemId, String name, int quantity, long delivered, long listPrice, long price) {}

  /** {@code orders}: các chuyến đã lập đơn, mới nhất trước. */
  record QuoteView(
      UUID id,
      int number,
      String title,
      @Nullable UUID customerId,
      @Nullable String customerName,
      @Nullable UUID priceGroupId,
      @Nullable String note,
      LocalDate validUntil,
      QuoteState state,
      String createdBy,
      Instant createdAt,
      long total,
      long delivered,
      List<QuoteLineView> lines,
      List<OrderListEntry> orders) {}
}
