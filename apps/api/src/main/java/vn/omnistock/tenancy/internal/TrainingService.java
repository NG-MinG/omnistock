package vn.omnistock.tenancy.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.TenantContext;
import vn.omnistock.tenancy.TrainingDirectory;
import vn.omnistock.tenancy.TrainingSetup;

/**
 * Cửa hàng tập huấn: một tenant riêng chép thiết lập từ cửa hàng thật (docs/specs/TEN-5-tap-huan).
 * Phạm vi chỉ đổi được khi chưa có transaction, nên không method nào ở đây có
 * {@code @Transactional}.
 */
@Service
@RequiredArgsConstructor
class TrainingService implements TrainingDirectory {
  static final Duration LASTS = Duration.ofDays(30);
  static final int MAX_PER_DAY = 5;
  private static final int NAME_LENGTH = 200;

  /** Đã có cửa hàng tập huấn khác đang chạy, hoặc mã đã là của cửa hàng khác. */
  private static final Set<String> TAKEN = Set.of("tenant_training_running", "tenant_pkey");

  record TrainingShop(UUID id, String name, Instant endsAt) {
    private static @Nullable TrainingShop of(Tenant tenant) {
      var endsAt = tenant.trainingEndsAt();
      return endsAt == null ? null : new TrainingShop(tenant.id(), tenant.name(), endsAt);
    }
  }

  record Training(@Nullable TrainingShop running) {}

  /** Những gì đọc được ở cửa hàng thật, trước khi sang phạm vi của cửa hàng mới. */
  private record Source(
      Tenant shop, @Nullable Tenant existing, List<UUID> toStop, Map<String, String> rows) {}

  private final TenantRepository tenants;
  private final List<TrainingSetup> setups;
  private final AuditLog audit;
  private final TransactionTemplate transaction;
  private final PlatformTransactionManager transactions;

  @Override
  public Optional<UUID> realShopOf(UUID tenantId) {
    return TenantContext.<Optional<UUID>, RuntimeException>callAs(
        tenantId, () -> tenants.findTrainingOf(tenantId));
  }

  Training running(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    return new Training(
        tenants.findTrainingShops(user.tenantId()).stream()
            .filter(t -> t.trainingRunsAt(Instant.now()))
            .map(TrainingShop::of)
            .findFirst()
            .orElse(null));
  }

  /** Gửi lại cùng mã trả đúng cửa hàng đã tạo. Đang có cửa hàng tập huấn khác thì đóng nó trước. */
  TrainingShop start(CurrentUser user, UUID id) {
    user.require(Role.OWNER);
    var source = read(user.tenantId(), id);
    if (source.existing() != null) {
      return shown(source.existing());
    }
    source.toStop().forEach(old -> close(user, old));
    var training = Tenant.trainingOf(source.shop(), id, name(source.shop()), endsAt());
    try {
      inShop(
          id,
          () -> {
            // Khóa chính chặn việc ghi đè một cửa hàng đang có, kể cả cửa hàng người này không
            // thấy.
            var opened = tenants.saveAndFlush(training);
            setups.stream()
                .flatMap(s -> s.tables().stream())
                .forEach(t ->
                    tenants.addSetupRows(
                        t.name(),
                        source.rows().getOrDefault(t.name(), "[]"),
                        String.join(",", t.leftEmpty())));
            opened.changeLogo(source.shop().logoId()); // sau khi có ảnh, vì khóa ngoại
            audit.record(user.userId(), "TRAINING_STARTED", Map.of("of", user.tenantId()));
          });
    } catch (DataIntegrityViolationException e) {
      if (!(e.getCause() instanceof ConstraintViolationException broken)
          || !TAKEN.contains(broken.getConstraintName())) {
        throw e;
      }
      throw BusinessException.conflict(
          "TRAINING_CONFLICT", "Người khác vừa tạo cửa hàng tập huấn, hãy tải lại");
    }
    inShop(
        user.tenantId(),
        () -> audit.record(user.userId(), "TRAINING_STARTED", Map.of("training", id)));
    return shown(training);
  }

  void stop(CurrentUser user, UUID id) {
    user.require(Role.OWNER);
    var mine = tenants.findTrainingShops(user.tenantId()).stream().filter(t -> t.id().equals(id));
    if (mine.findAny().isEmpty()) {
      throw BusinessException.notFound();
    }
    close(user, id);
  }

  private void close(CurrentUser user, UUID id) {
    boolean closed =
        Boolean.TRUE.equals(
            TenantContext.<@Nullable Boolean, RuntimeException>callAs(
                id,
                () ->
                    transaction.execute(s -> {
                      var training =
                          tenants.findAndLockById(id).orElseThrow(BusinessException::notFound);
                      if (training.suspended()) {
                        return false;
                      }
                      training.suspend("Đóng tập huấn", Instant.now());
                      audit.record(user.userId(), "TRAINING_STOPPED", Map.of());
                      return true;
                    })));
    if (closed) {
      inShop(
          user.tenantId(),
          () -> audit.record(user.userId(), "TRAINING_STOPPED", Map.of("training", id)));
    }
  }

  private Source read(UUID shopId, UUID id) {
    // Mọi bảng phải cùng một thời điểm, nếu không mặt hàng chép được mà nhóm của nó thì chưa có.
    var snapshot = new TransactionTemplate(transactions);
    snapshot.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    snapshot.setReadOnly(true);
    var source =
        snapshot.execute(s -> {
          var shop = tenants.findById(shopId).orElseThrow(BusinessException::notFound);
          if (shop.trainingOf() != null) {
            throw BusinessException.conflict(
                "TRAINING_SHOP", "Đây đã là cửa hàng tập huấn. Làm việc này ở cửa hàng thật");
          }
          var before = tenants.findTrainingShops(shopId);
          var existing = before.stream().filter(t -> t.id().equals(id)).findFirst().orElse(null);
          if (existing != null) {
            return new Source(shop, existing, List.of(), Map.of());
          }
          if (tenants.countTrainingShopsSince(shopId, Instant.now().minus(Duration.ofDays(1)))
              >= MAX_PER_DAY) {
            throw BusinessException.conflict(
                "TRAINING_LIMIT", "Đã làm mới " + MAX_PER_DAY + " lần trong 24 giờ. Mai làm tiếp");
          }
          var rows = new LinkedHashMap<String, String>();
          setups.stream()
              .flatMap(setup -> setup.tables().stream())
              .forEach(t -> rows.put(t.name(), tenants.setupRows(t.name())));
          return new Source(
              shop,
              null,
              before.stream().filter(t -> !t.suspended()).map(Tenant::id).toList(),
              rows);
        });
    if (source == null) {
      throw BusinessException.notFound();
    }
    return source;
  }

  private static TrainingShop shown(Tenant training) {
    var shop = TrainingShop.of(training);
    if (shop == null || training.suspended()) {
      throw BusinessException.conflict("TRAINING_CLOSED", "Cửa hàng tập huấn này đã đóng");
    }
    return shop;
  }

  private static Instant endsAt() {
    return Instant.now().plus(LASTS);
  }

  private static String name(Tenant shop) {
    var name = "Tập huấn: " + shop.name();
    return name.length() <= NAME_LENGTH ? name : name.substring(0, NAME_LENGTH);
  }

  private void inShop(UUID tenantId, Runnable work) {
    TenantContext.<@Nullable Void, RuntimeException>callAs(
        tenantId,
        () -> {
          transaction.executeWithoutResult(s -> work.run());
          return null;
        });
  }
}
