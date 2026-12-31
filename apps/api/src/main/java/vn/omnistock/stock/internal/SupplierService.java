package vn.omnistock.stock.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.stock.Suppliers;
import vn.omnistock.stock.internal.PurchasingViews.DebtEntryView;
import vn.omnistock.stock.internal.PurchasingViews.DebtLedger;
import vn.omnistock.stock.internal.PurchasingViews.SupplierDebtView;
import vn.omnistock.stock.internal.PurchasingViews.SupplierDue;
import vn.omnistock.stock.internal.Supplier.SupplierView;
import vn.omnistock.stock.internal.SupplierEntry.DebtKind;
import vn.omnistock.stock.internal.SupplierEntry.PaidBy;
import vn.omnistock.stock.internal.SupplierEntry.Reason;
import vn.omnistock.stock.internal.SupplierEntryRepository.Debt;
import vn.omnistock.stock.internal.SupplierEntryRepository.Unpaid;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Nhà cung cấp và sổ công nợ. Quy tắc và quyền: docs/specs/INV-5. */
@Service
@RequiredArgsConstructor
class SupplierService implements Suppliers {
  private final SupplierRepository suppliers;
  private final SupplierEntryRepository entries;
  private final StoreDirectory stores;
  private final Settings settings;
  private final StaffDirectory staff;
  private final AuditLog audit;

  /** Kho cần tên để nhận hàng, thu ngân cần tên để chi tiền; chỉ chủ và quản lý thấy nợ. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<SupplierDebtView> list(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER, Role.WAREHOUSE, Role.CASHIER);
    stores.requireAccess(user, storeId);
    boolean seesMoney = StockService.seesPrices(user);
    Map<UUID, Long> debts =
        seesMoney
            ? entries.debts(storeId).stream()
                .collect(Collectors.toMap(Debt::supplierId, Debt::amount))
            : Map.of();
    Map<UUID, List<Unpaid>> unpaid =
        seesMoney
            ? entries.unpaid(storeId).stream().collect(Collectors.groupingBy(Unpaid::getSupplierId))
            : Map.of();
    var today = BusinessDay.of(Instant.now());
    var soon = today.plusDays(settings.at(storeId).count(Setting.SUPPLIER_DUE_SOON));
    return suppliers.findAll(Sort.by("name", "id")).stream()
        .map(s ->
            new SupplierDebtView(
                s.id(),
                s.name(),
                seesMoney ? s.phone() : null,
                s.active(),
                s.version(),
                seesMoney ? debts.getOrDefault(s.id(), 0L) : null,
                seesMoney ? s.termDays() : null,
                due(unpaid.getOrDefault(s.id(), List.of()), s.termDays(), today, soon),
                seesMoney ? s.details() : null))
        .toList();
  }

  /** {@code unpaid}: khoản cũ đứng trước. */
  private static @Nullable SupplierDue due(
      List<Unpaid> unpaid, @Nullable Integer termDays, LocalDate today, LocalDate soon) {
    if (termDays == null || unpaid.isEmpty()) {
      return null;
    }
    var first = unpaid.getFirst().getSince().plusDays(termDays);
    long overdue =
        unpaid.stream()
            .filter(u -> u.getSince().plusDays(termDays).isBefore(today))
            .mapToLong(Unpaid::getAmount)
            .sum();
    return new SupplierDue(first, overdue, overdue == 0 && !first.isAfter(soon));
  }

  @Transactional
  public SupplierView save(CurrentUser user, SupplierView wanted) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PURCHASE);
    var existing = suppliers.findById(wanted.id());
    var before = existing.map(Supplier::view).orElse(null);
    if (before != null) {
      if (sameContent(before, wanted)) {
        return before;
      }
      if (!Objects.equals(before.version(), wanted.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa nhà cung cấp này, hãy tải lại");
      }
    }
    if (wanted.active()
        && suppliers.existsByNameIgnoreCaseAndActiveTrueAndIdNot(wanted.name(), wanted.id())) {
      throw BusinessException.conflict("NAME_TAKEN", "Đã có nhà cung cấp tên " + wanted.name());
    }
    var supplier = existing.orElseGet(() -> new Supplier(wanted));
    supplier.apply(wanted);
    suppliers.saveAndFlush(supplier);
    // Có thể là người thật: nhật ký không xóa được nên không ghi tên, số điện thoại vào đó.
    var details = new HashMap<String, @Nullable Object>();
    details.put("id", wanted.id());
    details.put("active", wanted.active());
    details.put("termDays", wanted.termDays());
    if (before != null) {
      details.put("termDaysBefore", before.termDays());
    }
    details.put(
        "details",
        audit.changedFields(
            before == null || before.details() == null ? SupplierDetails.NONE : before.details(),
            supplier.details()));
    audit.record(user.userId(), before == null ? "SUPPLIER_CREATED" : "SUPPLIER_CHANGED", details);
    return supplier.view();
  }

  private static boolean sameContent(SupplierView a, SupplierView b) {
    return a.name().equals(b.name())
        && Objects.equals(a.phone(), b.phone())
        && Objects.equals(a.termDays(), b.termDays())
        && a.active() == b.active()
        && (b.details() == null || b.details().equals(a.details()));
  }

  /** {@code before}: mã dòng cũ nhất đã hiện; trống là từ dòng mới nhất. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public DebtLedger ledger(
      CurrentUser user, UUID storeId, UUID supplierId, @Nullable Long before, int size) {
    requireMoney(user, storeId, supplierId);
    long debt =
        entries.debts(storeId).stream()
            .filter(d -> d.supplierId().equals(supplierId))
            .mapToLong(Debt::amount)
            .sum();
    long from = before == null ? Long.MAX_VALUE : before;
    var latest =
        entries.findAllByStoreIdAndSupplierIdAndIdLessThanOrderByIdDesc(
            storeId, supplierId, from, Limit.of(size));
    var names = staff.displayNames(latest.stream().map(SupplierEntry::actorId).distinct().toList());
    var rows = new ArrayList<DebtEntryView>();
    long balance = debt - entries.sumFrom(storeId, supplierId, from);
    for (var e : latest) {
      rows.add(
          new DebtEntryView(
              Objects.requireNonNull(e.id()),
              e.kind(),
              e.method(),
              e.amount(),
              balance,
              e.note(),
              names.getOrDefault(e.actorId(), ""),
              e.at()));
      balance -= e.amount();
    }
    return new DebtLedger(debt, rows);
  }

  /** Tiền trả không qua két. Trả nhiều hơn nợ là trả trước, nên không chặn. */
  @Transactional
  public void pay(
      CurrentUser user,
      UUID storeId,
      UUID supplierId,
      UUID id,
      PaidBy method,
      long amount,
      @Nullable String note) {
    requireMoney(user, storeId, supplierId);
    if (method == PaidBy.DRAWER) {
      throw BusinessException.conflict(
          "PAY_FROM_SHIFT", "Tiền trong két phải ghi bằng phiếu chi của ca");
    }
    write(user, storeId, supplierId, new Reason(DebtKind.PAYMENT, method, id, note), -amount);
  }

  /** Nợ đầu kỳ hoặc sửa sai; dương là nợ thêm. */
  @Transactional
  public void adjust(
      CurrentUser user, UUID storeId, UUID supplierId, UUID id, long amount, String note) {
    user.require(Role.OWNER);
    requireMoney(user, storeId, supplierId);
    write(user, storeId, supplierId, new Reason(DebtKind.ADJUSTMENT, null, id, note), amount);
  }

  private void write(CurrentUser user, UUID storeId, UUID supplierId, Reason reason, long amount) {
    var sent = entries.findAllBySourceId(reason.sourceId());
    if (!sent.isEmpty()) {
      if (sent.getFirst().sameAs(storeId, supplierId, reason, amount)) {
        return;
      }
      throw BusinessException.conflict("ENTRY_REUSED", "Khoản này đã ghi với nội dung khác");
    }
    entries.saveAndFlush(new SupplierEntry(storeId, supplierId, reason, amount, user.userId()));
    audit.record(
        user.userId(),
        reason.kind() == DebtKind.PAYMENT ? "SUPPLIER_PAID" : "SUPPLIER_DEBT_ADJUSTED",
        Map.of(
            "supplierId", supplierId,
            "storeId", storeId,
            "id", reason.sourceId(),
            "amount", amount));
  }

  private void requireMoney(CurrentUser user, UUID storeId, UUID supplierId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PURCHASE);
    stores.requireAccess(user, storeId);
    if (!suppliers.existsById(supplierId)) {
      throw BusinessException.notFound();
    }
  }

  @Override
  @Transactional(readOnly = true)
  public boolean isActive(UUID supplierId) {
    return suppliers.existsByIdAndActiveTrue(supplierId);
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, String> names(Collection<UUID> supplierIds) {
    if (supplierIds.isEmpty()) {
      return Map.of();
    }
    return suppliers.findAllById(supplierIds).stream()
        .collect(Collectors.toMap(Supplier::id, Supplier::name));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void paidFromDrawer(
      UUID storeId, UUID supplierId, UUID movementId, long amount, UUID payerId) {
    entries.save(
        new SupplierEntry(
            storeId,
            supplierId,
            new Reason(DebtKind.PAYMENT, PaidBy.DRAWER, movementId, null),
            -amount,
            payerId));
  }
}
