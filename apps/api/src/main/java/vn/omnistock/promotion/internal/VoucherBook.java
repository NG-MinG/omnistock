package vn.omnistock.promotion.internal;

import java.time.Instant;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BenefitReleased;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.OrderBenefits.Bill;
import vn.omnistock.ordering.OrderBenefits.VoucherTerms;
import vn.omnistock.ordering.OrderClosed;
import vn.omnistock.ordering.Orders;
import vn.omnistock.promotion.internal.PromotionViews.VoucherState;
import vn.omnistock.promotion.internal.PromotionViews.VoucherUseView;
import vn.omnistock.promotion.internal.PromotionViews.VoucherView;
import vn.omnistock.promotion.internal.Voucher.VoucherSpec;
import vn.omnistock.promotion.internal.VoucherUseRepository.UseTotals;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Voucher và lượt dùng. Đếm lượt luôn khi đang khóa voucher, nên không bao giờ quá số lượt. */
@Service
@RequiredArgsConstructor
class VoucherBook {
  private static final Role[] MANAGERS = {Role.OWNER, Role.MANAGER};
  private static final Limit LIST_LENGTH = Limit.of(200);
  private static final Limit USES_SHOWN = Limit.of(200);

  private final VoucherRepository vouchers;
  private final VoucherUseRepository uses;
  private final Customers customers;
  private final Orders orders;
  private final MenuDirectory menu;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<VoucherView> list(CurrentUser user) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var found = vouchers.findAllByOrderByCreatedAtDescIdDesc(LIST_LENGTH);
    var totals =
        uses.totals(found.stream().map(Voucher::id).toList()).stream()
            .collect(Collectors.toMap(UseTotals::voucherId, Function.identity()));
    return found.stream().map(v -> view(v, totals.get(v.id()))).toList();
  }

  /** Chỉ chủ cửa hàng: quản lý tạo được voucher thì hạn mức giảm giá không còn nghĩa. */
  @Transactional
  public VoucherView create(CurrentUser user, UUID id, VoucherSpec spec) {
    user.require(Role.OWNER);
    var existing = vouchers.findById(id);
    if (existing.isPresent()) {
      if (existing.get().spec().equals(spec)) {
        return current(existing.get());
      }
      throw BusinessException.conflict(
          "VOUCHER_FIXED", "Voucher đã tạo thì không sửa được, hãy dừng rồi tạo cái mới");
    }
    spec.storeIds().forEach(storeId -> stores.requireAccess(user, storeId));
    if (!menu.hasItems(new HashSet<>(spec.itemIds()))
        || !menu.hasCategories(new HashSet<>(spec.categoryIds()))) {
      throw BusinessException.notFound();
    }
    if (spec.endsOn().isBefore(PointBook.today())) {
      throw BusinessException.invalid("VOUCHER_ENDED", "Ngày kết thúc đã qua");
    }
    if (vouchers.existsByCodeAndStoppedAtIsNull(spec.code())) {
      throw BusinessException.conflict(
          "CODE_TAKEN", "Mã này đang có voucher khác dùng, hãy dừng voucher đó trước");
    }
    var voucher = vouchers.saveAndFlush(new Voucher(id, spec, user.userId()));
    audit.record(user.userId(), "VOUCHER_CREATED", Map.of("id", id, "spec", spec));
    return current(voucher);
  }

  /** Dừng hẳn. Bill đang mở đã áp thì vẫn được giảm. */
  @Transactional
  public void stop(CurrentUser user, UUID id) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var voucher = vouchers.lock(id).orElseThrow(BusinessException::notFound);
    if (!voucher.stopped()) {
      voucher.stop(user.userId());
      audit.record(user.userId(), "VOUCHER_STOPPED", Map.of("id", id, "code", voucher.code()));
    }
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<VoucherUseView> uses(CurrentUser user, UUID id) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var _ = vouchers.findById(id).orElseThrow(BusinessException::notFound);
    var found = uses.findAllByVoucherIdOrderByUsedAtDescIdDesc(id, USES_SHOWN);
    var labels = orders.labels(found.stream().map(VoucherUse::orderId).distinct().toList());
    var names = staff.displayNames(found.stream().map(VoucherUse::usedBy).distinct().toList());
    var guests =
        customers.names(
            found.stream()
                .map(VoucherUse::customerId)
                .filter(Objects::nonNull)
                .distinct()
                .toList());
    var storeNames = stores.names();
    return found.stream()
        .map(u ->
            new VoucherUseView(
                u.id(),
                u.orderId(),
                labels.getOrDefault(u.orderId(), ""),
                storeNames.getOrDefault(u.storeId(), ""),
                u.customerId() == null ? null : guests.get(u.customerId()),
                names.getOrDefault(u.usedBy(), ""),
                u.usedAt(),
                u.value(),
                u.released()))
        .toList();
  }

  @Nullable VoucherUse find(UUID useId) {
    return uses.findById(useId).orElse(null);
  }

  Voucher voucherOf(VoucherUse use) {
    return vouchers.findById(use.voucherId()).orElseThrow(BusinessException::notFound);
  }

  /** Bill đang dùng voucher tính theo khách, nên không đổi khách được. */
  boolean tiesMember(UUID orderId) {
    return uses.findAllByOrderIdAndReleasedFalse(orderId).stream()
        .anyMatch(u -> u.customerId() != null && voucherOf(u).oncePerCustomer());
  }

  /** Danh sách mặt hàng được giảm theo danh sách hàng lúc này, để chụp vào bill. */
  VoucherTerms termsNow(Voucher voucher) {
    return voucher.terms(covered(voucher));
  }

  private Set<UUID> covered(Voucher voucher) {
    var covered = new HashSet<>(voucher.itemIds());
    var categories = voucher.categoryIds();
    if (!categories.isEmpty()) {
      covered.addAll(menu.itemsIn(categories));
    }
    return covered;
  }

  /** Voucher dùng được cho bill này, đã khóa. Nơi gọi đã khóa đơn rồi tới khách. */
  Voucher lockUsable(
      UUID storeId, String code, Bill bill, @Nullable UUID customerId, boolean hasPhone) {
    var voucher =
        vouchers
            .lockRunning(code)
            .orElseThrow(() ->
                BusinessException.conflict("VOUCHER_UNKNOWN", "Không có voucher nào mã " + code));
    var instant = Instant.now();
    var now = BusinessDay.clockAt(instant);
    var businessDay = BusinessDay.of(instant);
    var today = voucher.hours().dayOf(now, businessDay);
    if (today.isBefore(voucher.startsOn())) {
      throw BusinessException.conflict("VOUCHER_NOT_STARTED", "Voucher này chưa tới ngày dùng");
    }
    if (today.isAfter(voucher.endsOn())) {
      throw BusinessException.conflict("VOUCHER_ENDED", "Voucher này đã hết hạn");
    }
    if (!voucher.usableAt(storeId)) {
      throw BusinessException.conflict(
          "VOUCHER_WRONG_STORE", "Voucher này không dùng ở chi nhánh này");
    }
    if (!voucher.usableOn(bill.channel())) {
      throw BusinessException.conflict(
          "VOUCHER_WRONG_CHANNEL", "Voucher này không dùng cho đơn " + bill.channel().title());
    }
    if (!voucher.hours().contains(now, businessDay)) {
      throw BusinessException.conflict(
          "VOUCHER_WRONG_TIME", "Voucher này chỉ dùng " + voucher.hours().label());
    }
    if (bill.dishes() < voucher.minSubtotal()) {
      throw BusinessException.conflict(
          "VOUCHER_MINIMUM", "Tiền hàng phải từ %,d đồng".formatted(voucher.minSubtotal()));
    }
    var paidItems =
        bill.dishesByItem().entrySet().stream()
            .filter(e -> e.getValue() > 0)
            .map(Map.Entry::getKey)
            .collect(Collectors.toSet());
    if (voucher.narrow() && Collections.disjoint(paidItems, covered(voucher))) {
      throw BusinessException.conflict(
          "VOUCHER_NO_ITEM", "Bill chưa có mặt hàng nào được giảm theo voucher này");
    }
    if (voucher.oncePerCustomer()) {
      if (customerId == null || !hasPhone) {
        throw BusinessException.conflict(
            "MEMBER_NEEDED", "Mỗi khách chỉ dùng một lần, hãy chọn khách có số điện thoại trước");
      }
      if (uses.existsByVoucherIdAndCustomerIdAndReleasedFalse(voucher.id(), customerId)) {
        throw BusinessException.conflict("VOUCHER_USED", "Khách này đã dùng voucher rồi");
      }
    }
    if (uses.countByVoucherIdAndReleasedFalse(voucher.id()) >= voucher.maxUses()) {
      throw BusinessException.conflict("VOUCHER_USED_UP", "Voucher này đã hết lượt");
    }
    return voucher;
  }

  void use(VoucherUse use) {
    uses.saveAndFlush(use);
  }

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(OrderClosed event) {
    for (var benefit : event.benefits()) {
      uses.findById(benefit.id()).ifPresent(u -> u.settle(benefit.value()));
    }
  }

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(BenefitReleased event) {
    uses.findById(event.id()).ifPresent(VoucherUse::release);
  }

  private VoucherView current(Voucher voucher) {
    return view(voucher, uses.totals(List.of(voucher.id())).stream().findFirst().orElse(null));
  }

  private static VoucherView view(Voucher v, @Nullable UseTotals totals) {
    long used = totals == null ? 0 : totals.uses();
    return new VoucherView(
        v.id(), v.spec(), state(v, used), used, totals == null ? 0 : totals.discounted());
  }

  private static VoucherState state(Voucher v, long used) {
    if (v.stopped()) {
      return VoucherState.STOPPED;
    }
    var instant = Instant.now();
    var now = BusinessDay.clockAt(instant);
    var businessDay = BusinessDay.of(instant);
    var today = v.hours().dayOf(now, businessDay);
    if (today.isAfter(v.endsOn())) {
      return VoucherState.ENDED;
    }
    if (used >= v.maxUses()) {
      return VoucherState.USED_UP;
    }
    if (today.isBefore(v.startsOn())) {
      return VoucherState.UPCOMING;
    }
    return v.hours().contains(now, businessDay) ? VoucherState.RUNNING : VoucherState.WAITING;
  }
}
