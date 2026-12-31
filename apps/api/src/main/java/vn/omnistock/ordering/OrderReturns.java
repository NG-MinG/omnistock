package vn.omnistock.ordering;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Đổi, trả hàng nhìn từ phía đơn; tiền do nơi gọi lo. Nơi gọi đã kiểm quyền và cửa hàng. Quy tắc:
 * docs/specs/ORD-6.
 */
public interface OrderReturns {
  enum ReturnReason {
    DEFECTIVE,
    WRONG_ITEM,
    NOT_SUITABLE,
    CHANGED_MIND,
    OTHER
  }

  enum ReturnCondition {
    RESELLABLE,
    DAMAGED,
    /** Hoàn tiền mà không có hàng về, gồm mọi mặt hàng đã nấu. */
    NOT_RETURNED
  }

  record Wanted(UUID lineId, int quantity, ReturnCondition condition) {}

  /**
   * @param amount số hoàn mà người lập đã thấy; khác số tính lại thì phiếu bị từ chối
   * @param exchange hàng khách lấy thay; rỗng nếu chỉ trả
   * @param serialIds các serial theo máy về cửa hàng (docs/specs/INV-11)
   */
  record Request(
      List<Wanted> lines,
      ReturnReason reason,
      @Nullable String note,
      long amount,
      List<RoundLine> exchange,
      List<UUID> serialIds) {
    public Request {
      lines = List.copyOf(lines);
      exchange = List.copyOf(exchange);
      serialIds = serialIds.stream().distinct().sorted().toList();
    }
  }

  /**
   * @param paid khách thực trả cho cả dòng, sau mọi khoản giảm
   * @param returned số phần đã trả hoặc đang chờ duyệt trả
   * @param refunded tiền của số phần đó
   */
  record ReturnableLine(
      UUID lineId,
      UUID itemId,
      String name,
      List<String> options,
      boolean goods,
      int quantity,
      long paid,
      int returned,
      long refunded) {}

  record ReturnedLine(
      String name, List<String> options, int quantity, long amount, ReturnCondition condition) {}

  record ExchangeLine(String name, List<String> options, int quantity) {}

  /** {@code due}: khách còn phải bù; chưa trừ tiền hàng trả khi phiếu chưa duyệt. */
  record Exchange(
      UUID orderId, String label, boolean open, long total, long due, List<ExchangeLine> lines) {}

  record Return(
      UUID id,
      UUID orderId,
      String orderLabel,
      @Nullable Instant soldAt,
      ApprovalStatus status,
      long amount,
      ReturnReason reason,
      @Nullable String note,
      UUID requestedBy,
      Instant requestedAt,
      @Nullable UUID decidedBy,
      List<ReturnedLine> lines,
      @Nullable Exchange exchange) {}

  /** Phần cần để quyết một phiếu. */
  record Ticket(
      UUID orderId,
      @Nullable UUID exchangeOrderId,
      ApprovalStatus status,
      UUID requestedBy,
      long amount) {}

  /** Đơn gốc của phiếu, để khóa trước khi đọc phiếu. */
  Optional<UUID> orderOf(UUID storeId, UUID id);

  Optional<Ticket> ticket(UUID storeId, UUID id);

  /**
   * Lập phiếu chờ duyệt, và đơn đổi nếu có. Nơi gọi đã khóa đơn rồi tới ca.
   *
   * @param available tiền của đơn còn hoàn được
   * @return false nếu phiếu này đã lập từ lần gửi trước
   */
  boolean request(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, Request request, long available);

  /**
   * Hàng về kho, tiền trừ vào đơn gốc, đơn đổi mở khóa.
   *
   * @return tổng đã hoàn mà không có hàng của đơn gốc; 0 nếu lần này hàng về đủ
   */
  long approve(CurrentUser user, UUID id);

  /** Đơn đổi bị hủy và hàng của nó về kho. */
  void reject(CurrentUser user, UUID id);

  /** Rỗng nếu đơn không phải đơn đã hoàn tất. */
  List<ReturnableLine> returnable(UUID orderId);

  /** Đơn đã quá hạn để thu ngân tự lập phiếu. */
  boolean needsManager(UUID orderId);

  /** Các phiếu trả của đơn, và phiếu đã sinh ra đơn này nếu đây là đơn đổi. */
  List<Return> ofOrder(UUID orderId);

  List<Return> pending(UUID storeId);

  long countPending(UUID storeId);
}
