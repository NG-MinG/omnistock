package vn.omnistock.stock.internal;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.media.RestrictedPhotos;
import vn.omnistock.ordering.Period;
import vn.omnistock.stock.StockWrittenDown;
import vn.omnistock.stock.Suppliers;
import vn.omnistock.stock.internal.PurchaseOrder.OrderedLine;
import vn.omnistock.stock.internal.PurchaseOrder.PurchaseStatus;
import vn.omnistock.stock.internal.StockDocument.Content;
import vn.omnistock.stock.internal.StockDocument.Counted;
import vn.omnistock.stock.internal.StockDocument.Kind;
import vn.omnistock.stock.internal.StockViews.StockDocumentLineView;
import vn.omnistock.stock.internal.StockViews.StockDocumentView;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Lập và duyệt phiếu kho. Quy tắc và quyền: docs/specs/INV-1. */
@Service
@RequiredArgsConstructor
class StockDocumentService {
  private static final Limit SLIPS_SHOWN = Limit.of(100);

  private final StockDocumentRepository documents;
  private final StockItemRepository items;
  private final StockEntryRepository entries;
  private final StockLedger ledger;
  private final StockBatchService batches;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final PurchaseOrderRepository orders;
  private final SupplierBillRepository bills;
  private final StockLevelRepository levels;
  private final Suppliers suppliers;
  private final RestrictedPhotos photos;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  @Transactional
  public ApprovalStatus submit(CurrentUser user, UUID storeId, UUID id, Content content) {
    user.require(StockService.STOCK_KEEPERS);
    user.requireRight(content.kind() == Kind.ISSUE ? Right.STOCK_OUT : Right.STOCK_IN);
    if (content.kind() != Kind.ISSUE) {
      user.require(Role.OWNER, Role.MANAGER, Role.WAREHOUSE);
    }
    stores.requireAccess(user, storeId);
    if (content.reason() == IssueReason.RETURNED) {
      user.require(Role.OWNER, Role.MANAGER, Role.WAREHOUSE);
    }
    // Khóa đơn trước khi hỏi phiếu đã gửi chưa: gửi lại cùng lúc thì lần sau thấy phiếu của lần
    // đầu.
    var order =
        content.purchaseOrderId() == null
            ? null
            : orders
                .lock(content.purchaseOrderId(), storeId)
                .orElseThrow(BusinessException::notFound);
    var sent = documents.findById(id);
    if (sent.isPresent()) {
      if (sent.get().sameAs(storeId, user.userId(), content)) {
        return sent.get().status();
      }
      throw BusinessException.conflict("DOCUMENT_REUSED", "Phiếu này đã gửi với nội dung khác");
    }
    var ids = content.lines().stream().map(Counted::stockItemId).distinct().toList();
    if (items.countByIdIn(ids) != ids.size()) {
      throw BusinessException.notFound();
    }
    requireOpen(content, order);
    if (content.photoId() != null) {
      requireFreshPhoto(content.photoId());
    }
    // Khóa rồi mới lấy giờ lập phiếu, để so được với giờ của lần kiểm kê khác.
    Map<UUID, Long> book = content.kind() == Kind.COUNT ? ledger.lock(storeId, ids) : Map.of();
    var document = new StockDocument(id, storeId, content, book, user.userId());
    boolean atOnce = content.kind() == Kind.RECEIPT || user.role() == Role.OWNER;
    if (atOnce) {
      document.decide(ApprovalStatus.APPROVED, user.userId());
    }
    documents.saveAndFlush(document);
    if (order != null) {
      order.close(PurchaseStatus.RECEIVED);
    }
    if (atOnce) {
      batches.prepare(document);
      ledger.apply(document, user.userId());
      batches.arrive(storeId, id, content.lines(), user.userId());
    }
    record(user, atOnce ? "STOCK_DOCUMENT_APPROVED" : "STOCK_DOCUMENT_CREATED", document);
    if (atOnce) {
      announceLoss(document);
    }
    return document.status();
  }

  private void requireOpen(Content content, @Nullable PurchaseOrder order) {
    var supplier = content.supplierId();
    if (order == null) {
      if (supplier != null && !suppliers.isActive(supplier)) {
        throw BusinessException.notFound();
      }
      return;
    }
    if (order.status() != PurchaseStatus.OPEN) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã nhận hoặc đã hủy");
    }
    if (!order.supplierId().equals(supplier)) {
      throw BusinessException.conflict("WRONG_SUPPLIER", "Đơn này đặt của nhà cung cấp khác");
    }
  }

  /** Hai phiếu dùng cùng ảnh gửi cùng lúc thì chỉ mục duy nhất trong database chặn phiếu sau. */
  private void requireFreshPhoto(UUID photoId) {
    if (!photos.exists(photoId)) {
      throw BusinessException.notFound();
    }
    if (documents.existsByPhotoIdAndStatusNot(photoId, ApprovalStatus.REJECTED)) {
      throw BusinessException.conflict(
          "PHOTO_REUSED", "Ảnh này đã dùng cho phiếu khác, hãy chụp ảnh mới");
    }
  }

  /** Không mở transaction: ghi kho tệp là gọi mạng. */
  UUID savePhoto(CurrentUser user, UUID storeId, InputStream jpeg) throws IOException {
    user.require(StockService.STOCK_KEEPERS);
    user.requireAnyRight(Right.STOCK_IN, Right.STOCK_OUT);
    stores.requireAccess(user, storeId);
    return photos.save(user, jpeg);
  }

  /** Ai xem được phiếu thì xem được ảnh. Không mở transaction, như trên. */
  byte[] readPhoto(CurrentUser user, UUID storeId, UUID id, String size) {
    user.require(StockService.STOCK_KEEPERS);
    stores.requireAccess(user, storeId);
    var photoId =
        documents
            .findById(id)
            .filter(d -> d.storeId().equals(storeId))
            .filter(d -> seesAll(user) || d.createdBy().equals(user.userId()))
            .map(StockDocument::photoId)
            .orElseThrow(BusinessException::notFound);
    return photos.read(user.tenantId(), photoId, size);
  }

  @Transactional
  public void decide(CurrentUser user, UUID storeId, UUID id, boolean approve) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_DECIDE);
    stores.requireAccess(user, storeId);
    var document = documents.lock(id, storeId).orElseThrow(BusinessException::notFound);
    var decision = ApprovalStatus.of(approve);
    if (document.status() == decision) {
      return;
    }
    if (document.status() != ApprovalStatus.PENDING) {
      throw BusinessException.conflict("ALREADY_DECIDED", "Phiếu này đã có người quyết định");
    }
    staff.requireNotOwnRequest(user, document.createdBy());
    if (approve) {
      var ids = document.stockItemIds();
      ledger.lock(storeId, ids);
      if (document.kind() == Kind.COUNT
          && entries.countedSince(storeId, ids, document.createdAt())) {
        throw BusinessException.conflict(
            "COUNT_OUTDATED", "Đã có lần kiểm kê khác được duyệt sau phiếu này, cần đếm lại");
      }
      batches.prepare(document);
      ledger.apply(document, user.userId());
    }
    document.decide(decision, user.userId());
    record(user, approve ? "STOCK_DOCUMENT_APPROVED" : "STOCK_DOCUMENT_REJECTED", document);
    if (approve) {
      announceLoss(document);
    }
  }

  private void announceLoss(StockDocument document) {
    if (document.entryKind() == StockEntry.Kind.USED || document.returned()) {
      return;
    }
    var less =
        document.changes().entrySet().stream()
            .filter(c -> c.getValue() < 0)
            .map(Map.Entry::getKey)
            .toList();
    if (!less.isEmpty()) {
      publisher.publishEvent(new StockWrittenDown(document.storeId(), less));
    }
  }

  /** Kho và bếp chỉ thấy phiếu mình lập. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockDocumentView> recent(
      CurrentUser user, UUID storeId, @Nullable UUID before, int size) {
    user.require(StockService.STOCK_KEEPERS);
    stores.requireAccess(user, storeId);
    var after = after(storeId, before);
    var limit = Limit.of(size);
    return views(
        user,
        seesAll(user)
            ? documents.findAllByStoreIdOrderByCreatedAtDescIdDesc(storeId, after, limit).toList()
            : documents
                .findAllByStoreIdAndCreatedByOrderByCreatedAtDescIdDesc(
                    storeId, user.userId(), after, limit)
                .toList());
  }

  /** Người ghi giá nhập cần thấy phiếu của người khác, dù không xem được số tồn. */
  static boolean seesAll(CurrentUser user) {
    return StockService.seesNumbers(user) || StockService.seesPrices(user) || decides(user);
  }

  private static boolean decides(CurrentUser user) {
    return user.is(Role.OWNER, Role.MANAGER) && user.has(Right.STOCK_DECIDE);
  }

  private ScrollPosition after(UUID storeId, @Nullable UUID before) {
    if (before == null) {
      return ScrollPosition.keyset();
    }
    var last =
        documents
            .findById(before)
            .filter(d -> d.storeId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    return ScrollPosition.forward(Map.of("createdAt", last.createdAt(), "id", last.id()));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockDocumentView> pending(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_DECIDE);
    stores.requireAccess(user, storeId);
    return views(
        user,
        documents.findAllByStoreIdAndStatusOrderByCreatedAtAscIdAsc(
            storeId, ApprovalStatus.PENDING));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockDocumentView> losses(
      CurrentUser user, UUID storeId, UUID person, Period period) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.REPORTS);
    stores.requireAccess(user, storeId);
    return views(
        user, documents.declaredLosses(storeId, person, period.from(), period.to(), SLIPS_SHOWN));
  }

  private List<StockDocumentView> views(CurrentUser user, List<StockDocument> found) {
    var itemById =
        items
            .findAllById(found.stream().flatMap(d -> d.stockItemIds().stream()).distinct().toList())
            .stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));
    var names =
        staff.displayNames(
            found.stream()
                .flatMap(
                    d -> Stream.concat(Stream.of(d.createdBy()), Stream.ofNullable(d.decidedBy())))
                .distinct()
                .toList());
    boolean seesNumbers = StockService.seesNumbers(user);
    boolean seesPrices = StockService.seesPrices(user);
    // Duyệt phiếu kiểm kê thì phải thấy số sổ để so, trừ phiếu mình vừa đếm.
    boolean decides = decides(user);
    var supplierNames =
        suppliers.names(
            found.stream().flatMap(d -> Stream.ofNullable(d.supplierId())).distinct().toList());
    var money = seesPrices ? Money.of(found, orders, bills, levels) : Money.HIDDEN;
    boolean ownToo = staff.runsShopAlone(user);
    return found.stream()
        .map(d -> {
          var bill = money.bills().get(d.id());
          var billed = bill == null ? Map.<UUID, Long>of() : bill.amounts();
          return new StockDocumentView(
              d.id(),
              d.kind(),
              d.reason(),
              d.note(),
              d.photoId(),
              d.supplierId(),
              d.supplierId() == null ? null : supplierNames.get(d.supplierId()),
              bill == null ? null : bill.id(),
              bill == null ? null : bill.total(),
              seesPrices && bill == null && d.billable(),
              d.status(),
              d.totals().stream()
                  .map(l -> {
                    var item = Objects.requireNonNull(itemById.get(l.stockItemId()));
                    return new StockDocumentLineView(
                        item.id(),
                        item.name(),
                        item.unit(),
                        l.quantity(),
                        seesNumbers || decides && !d.createdBy().equals(user.userId())
                            ? l.book()
                            : null,
                        item.photoId(),
                        money.orderedQuantity(d, l),
                        billed.get(l.stockItemId()),
                        money.expected(d, l),
                        d.billable() ? money.usual(l) : null);
                  })
                  .toList(),
              names.getOrDefault(d.createdBy(), ""),
              d.createdAt(),
              d.decidedBy() == null ? null : names.get(d.decidedBy()),
              d.status() == ApprovalStatus.PENDING
                  && decides
                  && (ownToo || !d.createdBy().equals(user.userId())));
        })
        .toList();
  }

  /** Tiền đi cùng các phiếu; {@link #HIDDEN} cho người không được thấy. */
  private record Money(
      Map<UUID, SupplierBill> bills,
      Map<UUID, Map<UUID, OrderedLine>> ordered,
      Map<UUID, Long> unitCosts) {
    static final Money HIDDEN = new Money(Map.of(), Map.of(), Map.of());

    static Money of(
        List<StockDocument> found,
        PurchaseOrderRepository orders,
        SupplierBillRepository bills,
        StockLevelRepository levels) {
      var billable = found.stream().filter(StockDocument::billable).toList();
      if (found.isEmpty()) {
        return HIDDEN;
      }
      return new Money(
          bills.latest(billable.stream().map(StockDocument::id).toList()).stream()
              .collect(Collectors.toMap(SupplierBill::documentId, Function.identity())),
          orders
              .findAllById(
                  billable.stream().flatMap(d -> Stream.ofNullable(d.purchaseOrderId())).toList())
              .stream()
              .collect(
                  Collectors.toMap(
                      PurchaseOrder::id,
                      o ->
                          o.lines().stream()
                              .collect(
                                  Collectors.toMap(
                                      OrderedLine::stockItemId, Function.identity())))),
          levels.findAllByIdStoreId(found.getFirst().storeId()).stream()
              .filter(l -> l.unitCost() != null)
              .collect(
                  Collectors.toMap(
                      l -> l.id().stockItemId(), l -> Objects.requireNonNull(l.unitCost()))));
    }

    private @Nullable OrderedLine orderedLine(StockDocument document, StockDocument.Line line) {
      var order = document.purchaseOrderId();
      return order == null ? null : ordered.getOrDefault(order, Map.of()).get(line.stockItemId());
    }

    @Nullable Long orderedQuantity(StockDocument document, StockDocument.Line line) {
      var asked = orderedLine(document, line);
      return asked == null ? null : asked.quantity();
    }

    @Nullable Long expected(StockDocument document, StockDocument.Line line) {
      var asked = orderedLine(document, line);
      if (asked == null || asked.amount() == null) {
        return null;
      }
      return MarginService.toVnd(
          Math.multiplyExact(asked.amount() * 1000, line.quantity()), asked.quantity());
    }

    @Nullable Long usual(StockDocument.Line line) {
      var cost = unitCosts.get(line.stockItemId());
      return cost == null
          ? null
          : MarginService.toVnd(Math.multiplyExact(cost, line.quantity()), 1);
    }
  }

  private void record(CurrentUser user, String action, StockDocument document) {
    var payload = new HashMap<String, Object>(); // Map.of không nhận null
    payload.put("id", document.id());
    payload.put("storeId", document.storeId());
    payload.put("kind", document.kind());
    payload.put("reason", document.reason());
    payload.put("photoId", document.photoId());
    payload.put("supplierId", document.supplierId());
    payload.put("purchaseOrderId", document.purchaseOrderId());
    payload.put("createdBy", document.createdBy());
    payload.put("lines", document.lines());
    audit.record(user.userId(), action, payload);
  }
}
