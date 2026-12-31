package vn.omnistock.stock.internal;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.PrintSource;
import vn.omnistock.stock.internal.StockDocument.Kind;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.StoreDirectory;

/** Phiếu nhập, xuất, kiểm kê, chuyển kho (docs/specs/PRN-1). */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class StockPrints implements PrintSource {
  private final StockDocumentRepository documents;
  private final StockTransferRepository transfers;
  private final StoreDirectory stores;

  @Override
  public Set<PrintKind> kinds() {
    return Set.of(PrintKind.STOCK);
  }

  @Override
  public Printed print(
      CurrentUser user, UUID storeId, PrintKind kind, UUID documentId, @Nullable String part) {
    user.require(StockService.STOCK_KEEPERS);
    user.requireAnyRight(Right.STOCK_IN, Right.STOCK_OUT);
    stores.requireAccess(user, storeId);
    var transfer = transfers.findById(documentId);
    if (transfer.isPresent()) {
      user.require(StockTransferService.MOVERS);
      user.requireRight(Right.STOCK_IN);
      if (!transfer.get().fromStoreId().equals(storeId)
          && !transfer.get().toStoreId().equals(storeId)) {
        throw BusinessException.notFound();
      }
      return new Printed(null, null);
    }
    var document =
        documents
            .findById(documentId)
            .filter(d -> d.storeId().equals(storeId))
            .filter(d -> StockDocumentService.seesAll(user) || d.createdBy().equals(user.userId()))
            .orElseThrow(BusinessException::notFound);
    user.requireRight(document.kind() == Kind.ISSUE ? Right.STOCK_OUT : Right.STOCK_IN);
    if (document.status() == ApprovalStatus.REJECTED) {
      throw BusinessException.conflict("DOCUMENT_REJECTED", "Phiếu này đã bị từ chối");
    }
    return new Printed(null, null);
  }

  @Override
  public Map<UUID, Document> documents(PrintKind kind, Collection<UUID> ids) {
    var titles = new HashMap<UUID, Document>();
    for (var document : documents.findAllById(ids)) {
      titles.put(
          document.id(),
          new Document(
              switch (document.kind()) {
                case RECEIPT -> "Nhập kho";
                case ISSUE -> "Xuất kho";
                case COUNT -> "Kiểm kê";
              }));
    }
    transfers.findAllById(ids).forEach(t -> titles.put(t.id(), new Document("Chuyển kho")));
    return titles;
  }
}
