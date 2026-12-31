package vn.omnistock.einvoice.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

final class InvoiceViews {
  /**
   * @param amount trống khi đơn chưa đóng
   * @param changed đơn đã hoàn tiền sau khi chép số tiền
   * @param askedBy tên người ghi; trống khi khách tự điền
   */
  record InvoiceView(
      UUID id,
      UUID orderId,
      String orderTitle,
      int orderNumber,
      LocalDate day,
      InvoiceStatus status,
      Buyer buyer,
      @Nullable Long amount,
      boolean changed,
      @Nullable IssuedInvoice invoice,
      @Nullable String askedBy,
      Instant askedAt,
      @Nullable String cancelReason,
      int version) {}

  /** {@code records}: mới nhất trước; dòng đầu là hóa đơn đang có hiệu lực. */
  record InvoiceDetail(InvoiceView request, List<InvoiceRecordView> records) {}

  record InvoiceRecordView(
      UUID id,
      IssuedInvoice invoice,
      @Nullable String reason,
      String recordedBy,
      Instant recordedAt) {}

  /** {@code suggested}: lấy từ hồ sơ của khách gắn với đơn. */
  record OrderInvoice(@Nullable InvoiceView current, @Nullable Buyer suggested) {}

  record InvoiceSum(long orders, long total) {}

  /** {@code asked} cộng {@code missing} luôn bằng {@code sold}. */
  record InvoiceSummary(
      InvoiceSum sold, InvoiceSum asked, InvoiceSum missing, long waiting, long recorded) {}

  /** {@code id}: của đơn. */
  record MissingInvoice(
      UUID id,
      String orderTitle,
      int orderNumber,
      LocalDate day,
      @Nullable Instant closedAt,
      long total) {}

  private InvoiceViews() {}
}
