package vn.omnistock.customer.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.customer.internal.CustomerEntry.EntryKind;

final class CustomerViews {
  private CustomerViews() {}

  /** {@code owingSince}: ngày của khoản cũ nhất chưa trả hết; trống khi không nợ. */
  record CustomerView(
      UUID id,
      String name,
      @Nullable String phone,
      boolean marketing,
      long creditLimit,
      int creditDays,
      long debt,
      @Nullable LocalDate owingSince,
      boolean overdue,
      @Nullable UUID priceGroupId,
      CustomerDetails details,
      @Nullable Integer version) {}

  /** {@code more}: còn khách không nằm trong danh sách này, hãy gõ để tìm. */
  record CustomerList(List<CustomerView> customers, boolean more) {}

  /** Đủ để thu ngân chọn đúng người. Số điện thoại đã che. */
  record CustomerMatch(
      UUID id,
      String name,
      @Nullable String phone,
      long debt,
      long creditLeft,
      boolean overdue,
      @Nullable UUID priceGroupId) {}

  record CustomerEntryView(
      long id,
      EntryKind kind,
      long amount,
      long balance,
      @Nullable UUID orderId,
      @Nullable String orderLabel,
      String store,
      @Nullable String note,
      String actor,
      Instant at) {}

  /**
   * Nợ của một công trình. {@code site} trống là phần còn lại, không thuộc công trình nào.
   *
   * @param orders số đơn còn chưa trả hết
   */
  record SiteDebt(@Nullable String site, long debt, int orders) {}

  record CustomerLedger(CustomerView customer, List<CustomerEntryView> entries) {}
}
