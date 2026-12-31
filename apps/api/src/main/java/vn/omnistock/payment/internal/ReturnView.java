package vn.omnistock.payment.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.OrderReturns.Exchange;
import vn.omnistock.ordering.OrderReturns.Return;
import vn.omnistock.ordering.OrderReturns.ReturnReason;
import vn.omnistock.ordering.OrderReturns.ReturnableLine;
import vn.omnistock.ordering.OrderReturns.ReturnedLine;
import vn.omnistock.payment.internal.Refund.Split;
import vn.omnistock.tenancy.ApprovalStatus;

/**
 * Một phiếu trả hàng.
 *
 * @param soldAt lúc đơn gốc đóng
 * @param toCustomer tiền mặt phải đưa cho khách, sau khi đã cấn vào đơn đổi
 * @param toDebt phần trừ vào nợ của khách
 * @param canDecide người đang xem được duyệt phiếu này
 * @param exchange đơn khách lấy thay; trống nếu chỉ trả
 */
record ReturnView(
    UUID id,
    UUID orderId,
    String orderLabel,
    @Nullable Instant soldAt,
    ApprovalStatus status,
    long amount,
    long toCustomer,
    long toDebt,
    ReturnReason reason,
    @Nullable String note,
    String requestedBy,
    Instant requestedAt,
    @Nullable String decidedBy,
    List<ReturnedLine> lines,
    @Nullable Exchange exchange,
    boolean canDecide) {

  /**
   * Bàn trả hàng của một đơn.
   *
   * @param available tiền của đơn còn hoàn được
   * @param lines các dòng của đơn, rỗng nếu đơn chưa hoàn tất
   * @param returns gồm cả phiếu đã sinh ra đơn này, nếu đây là đơn đổi
   * @param needsManager đơn đã quá hạn để thu ngân tự lập phiếu
   */
  record OrderReturnsView(
      long available, boolean needsManager, List<ReturnableLine> lines, List<ReturnView> returns) {}

  /**
   * {@code credited}: đã cấn vào đơn đổi; phiếu chưa duyệt thì tính trước theo giá đơn đó. {@code
   * apart}: phần lẻ đã bớt lúc thu và phần trừ nợ. Cấn sang đơn đổi thì lấy tiền mặt trước, nên
   * khách còn nợ không cầm tiền mặt về.
   */
  static ReturnView of(
      Return r, Map<UUID, String> names, @Nullable Long credited, Split apart, boolean canDecide) {
    var exchange = r.exchange();
    long expected = exchange == null ? 0 : Math.min(r.amount(), exchange.total());
    long moved = credited == null ? expected : credited;
    long cash = r.amount() - apart.toDebt();
    return new ReturnView(
        r.id(),
        r.orderId(),
        r.orderLabel(),
        r.soldAt(),
        r.status(),
        r.amount(),
        Math.max(0, cash - moved - apart.roundedOff()),
        apart.toDebt() - Math.max(0, moved - cash),
        r.reason(),
        r.note(),
        names.getOrDefault(r.requestedBy(), ""),
        r.requestedAt(),
        r.decidedBy() == null ? null : names.getOrDefault(r.decidedBy(), ""),
        r.lines(),
        exchange,
        canDecide);
  }
}
