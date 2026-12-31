package vn.omnistock.promotion.internal;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BuyerNamed;
import vn.omnistock.ordering.OrderBenefits;
import vn.omnistock.ordering.OrderBenefits.Bill;
import vn.omnistock.promotion.internal.LoyaltyRules.PointLimits;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;
import vn.omnistock.promotion.internal.PointEntry.Source;
import vn.omnistock.promotion.internal.PromotionViews.BillLoyalty;
import vn.omnistock.promotion.internal.PromotionViews.BillMemberView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Khách, điểm và voucher trên một bill. Thứ tự khóa: đơn, khách, voucher, nhật ký. */
@Service
@RequiredArgsConstructor
class BillLoyaltyService {
  private static final Role[] SELLERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final OrderBenefits bills;
  private final BillMemberRepository members;
  private final PointBook points;
  private final LoyaltyRulebook rulebook;
  private final VoucherBook vouchers;
  private final Customers customers;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public BillLoyalty of(CurrentUser user, UUID storeId, UUID orderId) {
    requireSeller(user, storeId);
    return view(storeId, orderId, bills.find(storeId, orderId));
  }

  /** {@code customerId} null: bỏ khách khỏi bill. */
  @Transactional
  public BillLoyalty attach(
      CurrentUser user, UUID storeId, UUID orderId, @Nullable UUID customerId) {
    requireCashier(user, storeId);
    var bill = bills.lock(storeId, orderId);
    var existing = members.findById(orderId);
    var before = existing.map(BillMember::customerId).orElse(null);
    if (Objects.equals(before, customerId)) {
      return view(storeId, orderId, bill);
    }
    requireOpen(bill);
    if (points.inUse(orderId) || vouchers.tiesMember(orderId)) {
      throw BusinessException.conflict(
          "BENEFIT_IN_USE", "Bill đang dùng điểm hoặc voucher của khách này, hãy bỏ ra trước");
    }
    if (before != null && bill.memberPriced()) {
      throw BusinessException.conflict(
          "PRICED_FOR_MEMBER", "Bill đang tính theo giá của khách này, hãy hủy đơn rồi lập lại");
    }
    if (customerId != null) {
      requireOwnGuest(bill);
      var _ = customers.find(customerId).orElseThrow(BusinessException::notFound);
    }
    existing.ifPresentOrElse(
        m -> m.change(customerId, user.userId()),
        () -> members.save(new BillMember(orderId, customerId, user.userId())));
    members.flush();
    if (before != null) {
      // Bỏ hoặc đổi khách mới đáng ngờ; ai gắn lần cuối đã nằm ở bill.
      audit.record(
          user.userId(),
          "BILL_MEMBER_CHANGED",
          customerId == null
              ? Map.of("orderId", orderId, "from", before)
              : Map.of("orderId", orderId, "from", before, "to", customerId));
    }
    return view(storeId, orderId, bill);
  }

  @EventListener
  public void attachBuyer(BuyerNamed event) {
    attach(event.user(), event.storeId(), event.orderId(), event.customerId());
  }

  /** {@code phone}: khách đọc đủ số, vì màn hình của thu ngân chỉ hiện 3 số cuối. */
  @Transactional
  public boolean usePoints(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, long wanted, String phone) {
    requireCashier(user, storeId);
    var bill = bills.lock(storeId, orderId);
    if (points.used(id)) {
      return bills.usePoints(
          user, storeId, orderId, id, wanted, rulebook.rules().limits().maxUsePercent());
    }
    requireOpen(bill);
    requireOwnGuest(bill);
    var member = member(orderId);
    if (member == null || member.phone() == null) {
      throw BusinessException.conflict("MEMBER_NEEDED", "Hãy chọn khách có số điện thoại trước");
    }
    var _ = customers.lock(member.id()).orElseThrow(BusinessException::notFound);
    if (!customers.hasPhone(member.id(), phone)) {
      throw BusinessException.conflict(
          "PHONE_MISMATCH", "Số điện thoại không đúng với khách đang chọn");
    }
    if (member.overdue()) {
      throw BusinessException.conflict(
          "CREDIT_OVERDUE", "Khách có khoản nợ quá hạn nên chưa dùng điểm được");
    }
    if (wanted > bill.net()) {
      throw BusinessException.conflict(
          "POINTS_TOO_MANY", "Tiền hàng của bill chỉ còn %,d đồng".formatted(bill.net()));
    }
    var limits = rulebook.rules().limits();
    if (wanted < limits.minUse()) {
      throw BusinessException.conflict(
          "POINTS_TOO_FEW", "Mỗi lần dùng ít nhất %,d điểm".formatted(limits.minUse()));
    }
    if (wanted > mostUse(bill, limits)) {
      throw BusinessException.conflict(
          "POINTS_TOO_MANY",
          "Điểm chỉ trả được %d%% tiền hàng, bill này nhiều nhất %,d điểm"
              .formatted(limits.maxUsePercent(), mostUse(bill, limits)));
    }
    points.requireEnough(member.id(), wanted);
    boolean waiting = bills.usePoints(user, storeId, orderId, id, wanted, limits.maxUsePercent());
    points.use(user, member.id(), wanted, new Source(id, storeId, orderId, null));
    return waiting;
  }

  private static long mostUse(Bill bill, PointLimits limits) {
    return Math.multiplyExact(bill.net(), (long) limits.maxUsePercent()) / 100;
  }

  @Transactional
  public boolean useVoucher(CurrentUser user, UUID storeId, UUID orderId, UUID id, String code) {
    requireCashier(user, storeId);
    var bill = bills.lock(storeId, orderId);
    var sent = vouchers.find(id);
    if (sent != null) {
      var voucher = vouchers.voucherOf(sent);
      if (!sent.orderId().equals(orderId) || !voucher.code().equals(code)) {
        throw BusinessException.conflict("DISCOUNT_REUSED", "Khoản này đã gửi với nội dung khác");
      }
      return bills.useVoucher(user, storeId, orderId, id, vouchers.termsNow(voucher));
    }
    requireOpen(bill);
    requireOwnGuest(bill);
    var member = member(orderId);
    if (member != null) {
      var _ = customers.lock(member.id()).orElseThrow(BusinessException::notFound);
    }
    var customerId = member == null ? null : member.id();
    var voucher =
        vouchers.lockUsable(
            storeId, code, bill, customerId, member != null && member.phone() != null);
    boolean waiting = bills.useVoucher(user, storeId, orderId, id, vouchers.termsNow(voucher));
    vouchers.use(new VoucherUse(id, voucher.id(), storeId, orderId, customerId, user.userId()));
    return waiting;
  }

  private BillLoyalty view(UUID storeId, UUID orderId, Bill bill) {
    var rules = rulebook.rules();
    var member = member(orderId);
    return new BillLoyalty(
        rules.enabled(), member == null ? null : view(storeId, orderId, bill, rules, member));
  }

  private BillMemberView view(
      UUID storeId, UUID orderId, Bill bill, LoyaltyRules rules, Customers.Member member) {
    var standing = points.standing(member.id(), rules);
    return new BillMemberView(
        member.id(),
        member.name(),
        member.phone(),
        member.overdue(),
        standing,
        rules.enabled() && bill.open() ? earning(rules, standing.tier(), storeId, bill) : 0,
        rules.limits().minUse(),
        mostUse(bill, rules.limits()),
        bill.open() ? null : points.earnedFrom(orderId));
  }

  private long earning(LoyaltyRules rules, Tier tier, UUID storeId, Bill bill) {
    var lines = rulebook.lines(rules, tier, storeId, FormulaClock.now(), bill.paid());
    return PointFormula.result(lines, rules.limits().minBill(), rules.limits().maxPoints())
        .points();
  }

  private Customers.@Nullable Member member(UUID orderId) {
    return members
        .findById(orderId)
        .map(BillMember::customerId)
        .flatMap(customers::find)
        .orElse(null);
  }

  private void requireCashier(CurrentUser user, UUID storeId) {
    requireSeller(user, storeId);
    user.requireRight(Right.SHIFT);
  }

  private void requireSeller(CurrentUser user, UUID storeId) {
    user.require(SELLERS);
    stores.requireAccess(user, storeId);
  }

  /** Gắn khách vào đơn sàn là cách gom điểm bằng đơn của người khác (docs/specs/CRM-2). */
  private static void requireOwnGuest(Bill bill) {
    if (bill.channel().marketplace()) {
      throw BusinessException.conflict(
          "MARKETPLACE_BILL", "Đơn trên sàn không tích điểm, không dùng voucher của cửa hàng");
    }
  }

  private static void requireOpen(Bill bill) {
    if (!bill.open()) {
      throw BusinessException.conflict("ORDER_CLOSED", "Bill này đã đóng hoặc đang chờ duyệt");
    }
  }
}
