package vn.omnistock.stock.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.stock.internal.PurchaseOrder.PurchaseStatus;
import vn.omnistock.stock.internal.SupplierEntry.DebtKind;
import vn.omnistock.stock.internal.SupplierEntry.PaidBy;

/** Những gì API mua hàng trả ra. Tiền và hồ sơ {@code null} khi người xem không được biết. */
final class PurchasingViews {
  /**
   * @param on hạn của khoản cũ nhất chưa trả hết
   * @param overdue phần nợ đã qua hạn
   * @param soon chưa quá hạn nhưng sắp tới
   */
  record SupplierDue(LocalDate on, long overdue, boolean soon) {}

  /**
   * @param debt còn nợ ở cửa hàng này; âm là đã trả trước
   * @param due trống khi không đặt số ngày được nợ, hoặc không còn nợ
   */
  record SupplierDebtView(
      UUID id,
      String name,
      @Nullable String phone,
      boolean active,
      @Nullable Integer version,
      @Nullable Long debt,
      @Nullable Integer termDays,
      @Nullable SupplierDue due,
      @Nullable SupplierDetails details) {}

  /** {@code balance}: còn nợ ngay sau dòng này. */
  record DebtEntryView(
      long id,
      DebtKind kind,
      @Nullable PaidBy method,
      long amount,
      long balance,
      @Nullable String note,
      String by,
      Instant at) {}

  record DebtLedger(long debt, List<DebtEntryView> entries) {}

  record PurchaseLineView(
      UUID stockItemId,
      String name,
      String unit,
      @Nullable UUID photoId,
      long quantity,
      @Nullable Long amount) {}

  /** {@code total}: tổng dự kiến, trống khi có dòng chưa biết giá. */
  record PurchaseOrderView(
      UUID id,
      UUID supplierId,
      String supplier,
      @Nullable String note,
      PurchaseStatus status,
      List<PurchaseLineView> lines,
      @Nullable Long total,
      String createdBy,
      Instant createdAt) {}

  /**
   * Lãi gộp ước tính. {@code profit} = bán được − hoàn tiền − tiền món chưa biết giá vốn − giá vốn
   * + {@code returnedCost}, giá vốn của hàng khách trả mà bán lại được.
   */
  record MarginReport(
      long sales,
      long refunded,
      long unknownSales,
      long cost,
      long returnedCost,
      long profit,
      @Nullable TicketCost inTicket,
      List<MarginRow> items) {}

  /**
   * Mọi món theo vé buffet trong kỳ, gộp một dòng (docs/specs/DIN-9). {@code cost} đã nằm trong giá
   * vốn chung; {@code unknown}: số phần chưa biết giá vốn, chưa cộng vào đó.
   */
  record TicketCost(long quantity, long cost, long unknown) {}

  /**
   * Món đã bán trong kỳ, hoặc chưa bán nhưng đã có định lượng.
   *
   * @param name tên lúc bán gần nhất; trống khi chưa bán
   * @param amount tiền món trước giảm giá cả đơn, không gồm món tặng
   * @param portionCost giá vốn bình quân mỗi phần của những phần đã bán trong kỳ
   * @param earlierCost cùng số đó ở kỳ liền trước
   * @param costNow giá vốn mỗi phần nếu bán lúc này
   * @param measure món bán theo cân thì mọi giá vốn là cho một kg, mét, lít; {@code measured} là
   *     tổng số cân đã bán và tặng
   */
  record MarginRow(
      UUID itemId,
      @Nullable String name,
      long quantity,
      long gifts,
      long amount,
      @Nullable Long portionCost,
      @Nullable Long earlierCost,
      @Nullable Long costNow,
      @Nullable Long cost,
      @Nullable Long profit,
      long measured,
      @Nullable Measure measure) {}

  private PurchasingViews() {}
}
