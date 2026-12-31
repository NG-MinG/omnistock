package vn.omnistock.tenancy.internal;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.StoreSign;

@Service
@RequiredArgsConstructor
class StoreService implements StoreDirectory {
  private final StoreRepository stores;
  private final PlanLimits limits;
  private final AuditLog audit;

  record Saved(StoreView store, boolean created) {}

  @Transactional(readOnly = true)
  public List<StoreView> list(CurrentUser user) {
    return stores.findAllByOrderByNameAscIdAsc().stream()
        .filter(s -> user.canAccessStore(s.id()))
        .map(Store::view)
        .toList();
  }

  /** Không có quyền và không tồn tại trả về như nhau, để không lộ ID nào có thật. */
  @Transactional(readOnly = true)
  public Optional<StoreView> find(CurrentUser user, UUID id) {
    return user.canAccessStore(id) ? stores.findById(id).map(Store::view) : Optional.empty();
  }

  /**
   * Tạo hoặc sửa. Client tự sinh ID nên gửi lại bao nhiêu lần cũng chỉ có một cửa hàng và một dòng
   * nhật ký.
   */
  @Transactional
  public Saved save(CurrentUser user, StoreView sent) {
    user.require(Role.OWNER);
    var existing = stores.findById(sent.id());
    var wanted = sent.withReceiptNote(existing.map(Store::receiptNote).orElse(null));
    if (existing.isEmpty()) {
      limits.requireRoomForStore(user.tenantId());
      var store = new Store(wanted.id(), wanted.name());
      store.apply(wanted);
      stores.save(store);
      audit.record(
          user.userId(), "STORE_CREATED", Map.of("id", wanted.id(), "name", wanted.name()));
      return new Saved(store.view(), true);
    }
    var store = existing.get();
    var before = store.view();
    if (before.sameContent(wanted)) {
      return new Saved(before, false);
    }
    if (!Objects.equals(before.version(), wanted.version())) {
      throw BusinessException.conflict(
          "EDIT_CONFLICT", "Người khác vừa sửa chi nhánh này, hãy tải lại");
    }
    store.apply(wanted);
    if (!before.name().equals(wanted.name())) {
      audit.record(
          user.userId(),
          "STORE_RENAMED",
          Map.of("id", wanted.id(), "from", before.name(), "to", wanted.name()));
    }
    recordChange(user, wanted.id(), "STORE_ADDRESS_CHANGED", before.address(), wanted.address());
    recordChange(user, wanted.id(), "STORE_PHONE_CHANGED", before.phone(), wanted.phone());
    recordChange(
        user,
        wanted.id(),
        "STORE_RECEIPT_NOTE_CHANGED",
        before.receiptNote(),
        wanted.receiptNote());
    return new Saved(store.view(), false);
  }

  private void recordChange(
      CurrentUser user, UUID id, String action, @Nullable String from, @Nullable String to) {
    if (!Objects.equals(from, to)) {
      var change = new HashMap<String, @Nullable Object>();
      change.put("id", id);
      change.put("from", from);
      change.put("to", to);
      audit.record(user.userId(), action, change);
    }
  }

  @Override
  @Transactional(readOnly = true)
  public boolean canAccess(CurrentUser user, UUID storeId) {
    return user.canAccessStore(storeId) && stores.existsById(storeId);
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, String> names() {
    return stores.findAll().stream().collect(Collectors.toMap(Store::id, Store::name));
  }

  @Override
  @Transactional(readOnly = true)
  public StoreSign signForGuests(UUID storeId) {
    return stores.findSign(storeId).orElseThrow(BusinessException::notFound);
  }

  @Override
  @Transactional(readOnly = true)
  public boolean canAccessAll(CurrentUser user) {
    return user.role() == Role.OWNER || user.canAccessAllStores(stores.findAllIds());
  }
}
