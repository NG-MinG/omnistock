package vn.omnistock.stock.internal;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.stock.internal.StockViews.LotSource;
import vn.omnistock.stock.internal.StockViews.StockLotView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Tra số lô khi nhà sản xuất thu hồi hàng. Quy tắc và quyền: docs/specs/INV-12. */
@Service
@RequiredArgsConstructor
class StockLotService {
  private static final Limit SHOWN = Limit.of(200);

  private final StockBatchRepository batches;
  private final StockItemRepository items;
  private final StockDocumentRepository documents;
  private final StockTransferRepository transfers;
  private final SupplierRepository suppliers;
  private final StoreDirectory stores;

  private record Origin(LotSource source, String from) {}

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockLotView> find(CurrentUser user, String lot) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_VIEW);
    var storeNames = stores.names();
    var visible = storeNames.keySet().stream().filter(user::canAccessStore).toList();
    var found = batches.withLot(lot, visible, SHOWN);
    if (found.isEmpty()) {
      return List.of();
    }
    var itemIds = found.stream().map(StockBatch::stockItemId).distinct().toList();
    var itemById =
        items.findAllById(itemIds).stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));
    var leftById =
        batches.left(visible, itemIds).stream()
            .collect(
                Collectors.toMap(
                    StockBatchRepository.Left::id, StockBatchRepository.Left::quantity));
    var originById = origins(found, storeNames);
    return found.stream()
        .map(b -> {
          var item = Objects.requireNonNull(itemById.get(b.stockItemId()));
          var origin = b.sourceId() == null ? null : originById.get(b.sourceId());
          return new StockLotView(
              b.id(),
              b.storeId(),
              storeNames.getOrDefault(b.storeId(), ""),
              item.id(),
              item.name(),
              item.unit(),
              item.photoId(),
              Objects.requireNonNull(b.lot()),
              b.expiresOn(),
              b.quantity(),
              leftById.getOrDefault(b.id(), 0L),
              b.removedAt() != null,
              origin == null
                  ? (b.sourceId() == null ? LotSource.NOTED : LotSource.RECEIVED)
                  : origin.source(),
              origin == null ? null : origin.from(),
              b.notedAt());
        })
        .toList();
  }

  /** Nơi hàng tới, theo mã phiếu. Phiếu nhập không ghi nhà cung cấp thì vắng mặt. */
  private Map<UUID, Origin> origins(List<StockBatch> found, Map<UUID, String> storeNames) {
    var sourceIds =
        found.stream().map(StockBatch::sourceId).filter(Objects::nonNull).distinct().toList();
    var origins = new HashMap<UUID, Origin>();
    transfers
        .findAllById(sourceIds)
        .forEach(t ->
            origins.put(
                t.id(),
                new Origin(LotSource.TRANSFERRED, storeNames.getOrDefault(t.fromStoreId(), ""))));
    var receipts =
        documents.findAllById(sourceIds).stream().filter(d -> d.supplierId() != null).toList();
    var supplierNames =
        suppliers
            .findAllById(receipts.stream().map(StockDocument::supplierId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(Supplier::id, Supplier::name));
    receipts.forEach(d ->
        origins.put(
            d.id(),
            new Origin(LotSource.RECEIVED, supplierNames.getOrDefault(d.supplierId(), ""))));
    return origins;
  }
}
