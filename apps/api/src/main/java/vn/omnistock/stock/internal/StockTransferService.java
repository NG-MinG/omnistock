package vn.omnistock.stock.internal;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.internal.StockDocument.Counted;
import vn.omnistock.stock.internal.StockTransfer.Content;
import vn.omnistock.stock.internal.StockTransfer.TransferStatus;
import vn.omnistock.stock.internal.StockViews.StockDestination;
import vn.omnistock.stock.internal.StockViews.StockTransferLineView;
import vn.omnistock.stock.internal.StockViews.StockTransferView;
import vn.omnistock.stock.internal.StockViews.StockTransfers;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Gửi, nhận, hủy phiếu chuyển kho. Quy tắc và quyền: docs/specs/INV-7. */
@Service
@RequiredArgsConstructor
class StockTransferService {
  static final Role[] MOVERS = {Role.OWNER, Role.MANAGER, Role.WAREHOUSE};

  private final StockTransferRepository transfers;
  private final StockItemRepository items;
  private final StockLedger ledger;
  private final StockBatchService batches;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional
  public void send(CurrentUser user, UUID storeId, UUID id, Content content) {
    user.require(MOVERS);
    user.requireRight(Right.STOCK_IN);
    stores.requireAccess(user, storeId);
    var sent = transfers.findById(id);
    if (sent.isPresent()) {
      if (sent.get().sameAs(storeId, user.userId(), content)) {
        return;
      }
      throw BusinessException.conflict("DOCUMENT_REUSED", "Phiếu này đã gửi với nội dung khác");
    }
    if (storeId.equals(content.toStoreId())) {
      throw BusinessException.conflict("SAME_STORE", "Nơi nhận phải là chi nhánh khác");
    }
    var ids = content.lines().stream().map(Counted::stockItemId).toList();
    if (!stores.names().containsKey(content.toStoreId()) || items.countByIdIn(ids) != ids.size()) {
      throw BusinessException.notFound();
    }
    var transfer =
        new StockTransfer(id, storeId, content, ledger.lockCosts(storeId, ids), user.userId());
    transfers.saveAndFlush(transfer);
    ledger.sendOut(transfer);
    record(user, "STOCK_TRANSFER_SENT", transfer);
  }

  @Transactional
  public void receive(CurrentUser user, UUID storeId, UUID id, List<Counted> lines) {
    user.require(MOVERS);
    user.requireRight(Right.STOCK_IN);
    stores.requireAccess(user, storeId);
    var transfer =
        transfers
            .lock(id)
            .filter(t -> t.toStoreId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    var counted = lines.stream().collect(Collectors.toMap(Counted::stockItemId, Counted::quantity));
    if (!counted.keySet().equals(Set.copyOf(transfer.stockItemIds()))) {
      throw BusinessException.conflict(
          "LINES_MISMATCH", "Ghi đủ từng thứ trong phiếu, không nhận được thì ghi 0");
    }
    if (transfer.status() == TransferStatus.RECEIVED
        && transfer.received().equals(transfer.stockItemIds().stream().map(counted::get).toList())
        && user.userId().equals(transfer.closedBy())) {
      return;
    }
    requireSent(transfer);
    if (user.role() != Role.OWNER) {
      staff.requireNotOwnRequest(user, transfer.sentBy());
    }
    transfer.receive(counted, user.userId());
    batches.settle(storeId, transfer.stockItemIds());
    ledger.takeIn(transfer);
    batches.arrive(storeId, id, lines, user.userId());
    record(user, "STOCK_TRANSFER_RECEIVED", transfer);
  }

  @Transactional
  public void cancel(CurrentUser user, UUID storeId, UUID id) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_IN);
    stores.requireAccess(user, storeId);
    var transfer =
        transfers
            .lock(id)
            .filter(t -> t.fromStoreId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    if (transfer.status() == TransferStatus.CANCELLED) {
      return;
    }
    requireSent(transfer);
    transfer.cancel(user.userId());
    ledger.bringBack(transfer);
    record(user, "STOCK_TRANSFER_CANCELLED", transfer);
  }

  private static void requireSent(StockTransfer transfer) {
    if (transfer.status() != TransferStatus.SENT) {
      throw BusinessException.conflict(
          "TRANSFER_CLOSED",
          transfer.status() == TransferStatus.RECEIVED
              ? "Phiếu này đã có người nhận"
              : "Phiếu này đã bị hủy");
    }
  }

  /** Phiếu đi và đến của một cửa hàng, phiếu chưa nhận đứng trước. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public StockTransfers list(CurrentUser user, UUID storeId, @Nullable UUID before, int size) {
    user.require(MOVERS);
    stores.requireAccess(user, storeId);
    var storeNames = stores.names();
    var found = page(storeId, before, Limit.of(size));
    var itemById =
        items
            .findAllById(found.stream().flatMap(t -> t.stockItemIds().stream()).distinct().toList())
            .stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));
    var people =
        staff.displayNames(
            found.stream()
                .flatMap(t -> Stream.concat(Stream.of(t.sentBy()), Stream.ofNullable(t.closedBy())))
                .distinct()
                .toList());
    boolean ownToo = user.role() == Role.OWNER || staff.runsShopAlone(user);
    var views =
        found.stream()
            .map(t -> {
              boolean open = t.status() == TransferStatus.SENT;
              boolean mine = t.sentBy().equals(user.userId());
              var received = t.received();
              // Người sắp đếm không được biết trước số đã gửi.
              boolean seesSent = !open || mine || StockService.seesNumbers(user);
              var lines =
                  Stream.iterate(0, i -> i < t.lines().size(), i -> i + 1)
                      .map(i -> {
                        var line = t.lines().get(i);
                        var item = Objects.requireNonNull(itemById.get(line.stockItemId()));
                        return new StockTransferLineView(
                            item.id(),
                            item.name(),
                            item.unit(),
                            item.photoId(),
                            seesSent ? line.sent() : null,
                            received.isEmpty() ? null : received.get(i));
                      })
                      .toList();
              return new StockTransferView(
                  t.id(),
                  t.fromStoreId(),
                  storeNames.getOrDefault(t.fromStoreId(), ""),
                  t.toStoreId(),
                  storeNames.getOrDefault(t.toStoreId(), ""),
                  t.note(),
                  t.status(),
                  lines,
                  people.getOrDefault(t.sentBy(), ""),
                  t.sentAt(),
                  t.closedBy() == null ? null : people.get(t.closedBy()),
                  t.closedAt(),
                  open
                      && t.toStoreId().equals(storeId)
                      && user.has(Right.STOCK_IN)
                      && (ownToo || !mine),
                  open
                      && t.fromStoreId().equals(storeId)
                      && user.is(Role.OWNER, Role.MANAGER)
                      && user.has(Right.STOCK_IN));
            })
            .toList();
    return new StockTransfers(
        storeNames.entrySet().stream()
            .filter(s -> !s.getKey().equals(storeId))
            .map(s -> new StockDestination(s.getKey(), s.getValue()))
            .sorted(
                Comparator.comparing(StockDestination::name, String.CASE_INSENSITIVE_ORDER)
                    .thenComparing(StockDestination::id))
            .toList(),
        views);
  }

  private void record(CurrentUser user, String action, StockTransfer transfer) {
    var payload = new HashMap<String, Object>(); // Map.of không nhận null
    payload.put("id", transfer.id());
    payload.put("fromStoreId", transfer.fromStoreId());
    payload.put("toStoreId", transfer.toStoreId());
    payload.put("note", transfer.note());
    payload.put("sentBy", transfer.sentBy());
    payload.put("lines", transfer.lines());
    payload.put("received", transfer.received());
    audit.record(user.userId(), action, payload);
  }

  private List<StockTransfer> page(UUID storeId, @Nullable UUID before, Limit limit) {
    if (before == null) {
      return transfers.latest(storeId, limit);
    }
    var last =
        transfers
            .findById(before)
            .filter(t -> t.fromStoreId().equals(storeId) || t.toStoreId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    boolean open = last.status() == TransferStatus.SENT;
    return transfers.older(storeId, open, last.sentAt(), last.id(), limit);
  }
}
