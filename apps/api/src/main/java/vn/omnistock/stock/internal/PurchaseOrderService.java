package vn.omnistock.stock.internal;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.internal.PurchaseOrder.Content;
import vn.omnistock.stock.internal.PurchaseOrder.OrderedLine;
import vn.omnistock.stock.internal.PurchaseOrder.PurchaseStatus;
import vn.omnistock.stock.internal.PurchasingViews.PurchaseLineView;
import vn.omnistock.stock.internal.PurchasingViews.PurchaseOrderView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Đặt hàng nhà cung cấp. Nhận hàng là phiếu nhập, ở {@link StockDocumentService}. */
@Service
@RequiredArgsConstructor
class PurchaseOrderService {
  private final PurchaseOrderRepository orders;
  private final SupplierRepository suppliers;
  private final StockItemRepository items;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  /** Kho chỉ thấy đơn đang chờ nhận, không thấy giá. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<PurchaseOrderView> recent(
      CurrentUser user, UUID storeId, @Nullable UUID before, int size) {
    user.require(Role.OWNER, Role.MANAGER, Role.WAREHOUSE);
    stores.requireAccess(user, storeId);
    boolean seesMoney = StockService.seesPrices(user);
    var after = after(storeId, before);
    var limit = Limit.of(size);
    var page =
        seesMoney
            ? orders.findAllByStoreIdOrderByCreatedAtDescIdDesc(storeId, after, limit)
            : orders.findAllByStoreIdAndStatusOrderByCreatedAtDescIdDesc(
                storeId, PurchaseStatus.OPEN, after, limit);
    var found = page.toList();
    var itemById =
        items
            .findAllById(
                found.stream()
                    .flatMap(o -> o.lines().stream())
                    .map(OrderedLine::stockItemId)
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));
    var supplierNames =
        suppliers
            .findAllById(found.stream().map(PurchaseOrder::supplierId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(Supplier::id, Supplier::name));
    var people =
        staff.displayNames(found.stream().map(PurchaseOrder::createdBy).distinct().toList());
    return found.stream()
        .map(o -> {
          var lines = o.lines();
          boolean priced = seesMoney && lines.stream().allMatch(l -> l.amount() != null);
          return new PurchaseOrderView(
              o.id(),
              o.supplierId(),
              supplierNames.getOrDefault(o.supplierId(), ""),
              o.note(),
              o.status(),
              lines.stream()
                  .map(l -> {
                    var item = Objects.requireNonNull(itemById.get(l.stockItemId()));
                    return new PurchaseLineView(
                        item.id(),
                        item.name(),
                        item.unit(),
                        item.photoId(),
                        l.quantity(),
                        seesMoney ? l.amount() : null);
                  })
                  .toList(),
              priced
                  ? lines.stream().mapToLong(l -> Objects.requireNonNull(l.amount())).sum()
                  : null,
              people.getOrDefault(o.createdBy(), ""),
              o.createdAt());
        })
        .toList();
  }

  @Transactional
  public void place(CurrentUser user, UUID storeId, UUID id, Content content) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PURCHASE);
    stores.requireAccess(user, storeId);
    var sent = orders.findById(id);
    if (sent.isPresent()) {
      if (sent.get().sameAs(storeId, content)) {
        return;
      }
      throw BusinessException.conflict("ORDER_REUSED", "Đơn này đã đặt với nội dung khác");
    }
    var ids = content.lines().stream().map(OrderedLine::stockItemId).toList();
    if (!suppliers.existsByIdAndActiveTrue(content.supplierId())
        || items.countByIdIn(ids) != ids.size()) {
      throw BusinessException.notFound();
    }
    orders.saveAndFlush(new PurchaseOrder(id, storeId, content, user.userId()));
    audit.record(
        user.userId(),
        "PURCHASE_ORDERED",
        Map.of(
            "id",
            id,
            "storeId",
            storeId,
            "supplierId",
            content.supplierId(),
            "lines",
            content.lines()));
  }

  @Transactional
  public void cancel(CurrentUser user, UUID storeId, UUID id) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PURCHASE);
    stores.requireAccess(user, storeId);
    var order = orders.lock(id, storeId).orElseThrow(BusinessException::notFound);
    if (order.status() == PurchaseStatus.CANCELLED) {
      return;
    }
    if (order.status() == PurchaseStatus.RECEIVED) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã nhận hàng rồi");
    }
    order.close(PurchaseStatus.CANCELLED);
    audit.record(user.userId(), "PURCHASE_CANCELLED", Map.of("id", id, "storeId", storeId));
  }

  private ScrollPosition after(UUID storeId, @Nullable UUID before) {
    if (before == null) {
      return ScrollPosition.keyset();
    }
    var last =
        orders
            .findById(before)
            .filter(d -> d.storeId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    return ScrollPosition.forward(Map.of("createdAt", last.createdAt(), "id", last.id()));
  }
}
