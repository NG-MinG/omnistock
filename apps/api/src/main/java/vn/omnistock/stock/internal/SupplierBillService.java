package vn.omnistock.stock.internal;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.internal.SupplierBill.BilledLine;
import vn.omnistock.stock.internal.SupplierEntry.DebtKind;
import vn.omnistock.stock.internal.SupplierEntry.Reason;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Ghi giá phiếu nhập, phiếu trả hàng: nơi duy nhất sinh nợ và đổi giá vốn. */
@Service
@RequiredArgsConstructor
class SupplierBillService {
  private final StockDocumentRepository documents;
  private final SupplierBillRepository bills;
  private final SupplierEntryRepository entries;
  private final SupplierRepository suppliers;
  private final StockLedger ledger;
  private final StoreDirectory stores;
  private final AuditLog audit;

  /** {@code replaces}: bản giá người ghi đang nhìn thấy; trống khi phiếu chưa có giá. */
  record Content(@Nullable UUID supplierId, @Nullable UUID replaces, List<BilledLine> lines) {}

  @Transactional
  public void bill(CurrentUser user, UUID storeId, UUID documentId, UUID id, Content content) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PURCHASE);
    stores.requireAccess(user, storeId);
    var document = documents.lock(documentId, storeId).orElseThrow(BusinessException::notFound);
    var sent = bills.findById(id);
    if (sent.isPresent()) {
      if (sent.get().sameAs(documentId, content.supplierId(), content.lines())) {
        return;
      }
      throw BusinessException.conflict("BILL_REUSED", "Giá này đã ghi với nội dung khác");
    }
    if (!document.billable()) {
      throw BusinessException.conflict(
          "NOT_BILLABLE", "Chỉ ghi giá phiếu nhập và phiếu trả hàng đã duyệt");
    }
    var before = bills.findFirstByDocumentIdOrderByRevisionDesc(documentId);
    if (!Objects.equals(before.map(SupplierBill::id).orElse(null), content.replaces())) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa ghi giá phiếu này");
    }
    requireComplete(document, content);
    var bill =
        new SupplierBill(
            id,
            document,
            before.map(b -> b.revision() + 1).orElse(0),
            content.supplierId(),
            content.lines(),
            user.userId());
    if (!document.returned()) {
      ledger.reprice(document, bill.amounts(), before.map(SupplierBill::amounts).orElse(Map.of()));
    }
    bills.saveAndFlush(bill);
    changeDebt(user, document, before.orElse(null), bill);
    var payload = new HashMap<String, Object>(); // Map.of không nhận null
    payload.put("id", id);
    payload.put("documentId", documentId);
    payload.put("storeId", storeId);
    payload.put("supplierId", bill.supplierId());
    payload.put("lines", content.lines());
    payload.put("total", bill.total());
    payload.put("totalBefore", before.map(SupplierBill::total).orElse(null));
    audit.record(user.userId(), "SUPPLIER_BILLED", payload);
  }

  private void requireComplete(StockDocument document, Content content) {
    var billed = new HashSet<>(content.lines().stream().map(BilledLine::stockItemId).toList());
    if (billed.size() != content.lines().size()
        || !billed.equals(new HashSet<>(document.stockItemIds()))) {
      throw BusinessException.conflict("BILL_INCOMPLETE", "Ghi giá đủ mọi dòng của phiếu");
    }
    if (content.supplierId() == null) {
      if (document.returned()) {
        throw BusinessException.conflict("SUPPLIER_REQUIRED", "Chọn nhà cung cấp nhận lại hàng");
      }
    } else if (!suppliers.existsById(content.supplierId())) {
      throw BusinessException.notFound();
    }
  }

  /** Sổ chỉ ghi thêm nên bản sửa chỉ ghi phần chênh; đổi người thì trả nợ cũ về 0. */
  private void changeDebt(
      CurrentUser user, StockDocument document, @Nullable SupplierBill before, SupplierBill now) {
    var changes = new HashMap<UUID, Long>();
    if (before != null && before.supplierId() != null) {
      changes.merge(before.supplierId(), -before.total(), Long::sum);
    }
    if (now.supplierId() != null) {
      changes.merge(now.supplierId(), now.total(), Long::sum);
    }
    var note = now.revision() == 0 ? null : "Sửa giá đã ghi";
    var reason =
        new Reason(document.returned() ? DebtKind.RETURN : DebtKind.BILL, null, now.id(), note);
    int sign = document.returned() ? -1 : 1;
    changes.forEach((supplier, change) -> {
      if (change != 0) {
        entries.save(
            new SupplierEntry(document.storeId(), supplier, reason, sign * change, user.userId()));
      }
    });
  }
}
