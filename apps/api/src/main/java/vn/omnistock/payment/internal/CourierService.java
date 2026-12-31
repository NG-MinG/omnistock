package vn.omnistock.payment.internal;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.payment.Couriers;
import vn.omnistock.payment.internal.Courier.CourierView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Đơn vị giao hàng ngoài và tiền họ thu hộ. Quy tắc: docs/specs/PAY-7-don-vi-giao-hang. */
@Service
@RequiredArgsConstructor
class CourierService implements Couriers {
  private final CourierRepository couriers;
  private final PaymentRepository payments;
  private final PaymentService cash;
  private final ChannelBook book;
  private final Orders orders;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<CourierView> list(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER, Role.WAITER);
    boolean calls = user.role() != Role.WAITER;
    return couriers.findAll(Sort.by("name", "id")).stream()
        .map(Courier::view)
        .map(c -> calls ? c : new CourierView(c.id(), c.name(), null, c.active(), c.version()))
        .toList();
  }

  @Transactional
  public CourierView save(CurrentUser user, CourierView wanted) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.WEB_SHOP);
    var existing = couriers.findById(wanted.id());
    if (existing.isPresent()) {
      var before = existing.get().view();
      if (sameContent(before, wanted)) {
        return before;
      }
      if (!Objects.equals(before.version(), wanted.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa đơn vị giao hàng này, hãy tải lại");
      }
    }
    if (wanted.active()
        && couriers.existsByNameIgnoreCaseAndActiveTrueAndIdNot(wanted.name(), wanted.id())) {
      throw BusinessException.conflict("NAME_TAKEN", "Đã có đơn vị giao hàng tên " + wanted.name());
    }
    var courier = existing.orElseGet(() -> new Courier(wanted));
    courier.apply(wanted);
    couriers.saveAndFlush(courier);
    // Có thể là người thật: nhật ký không xóa được nên không ghi tên, số điện thoại vào đó.
    audit.record(
        user.userId(),
        existing.isPresent() ? "COURIER_CHANGED" : "COURIER_CREATED",
        Map.of("id", wanted.id(), "active", wanted.active()));
    return courier.view();
  }

  private static boolean sameContent(CourierView a, CourierView b) {
    return a.name().equals(b.name())
        && Objects.equals(a.phone(), b.phone())
        && a.active() == b.active();
  }

  /** Bill của đơn mang đi, đơn quầy thành trả đủ; tiền đang ở đơn vị giao hàng. */
  @Transactional
  public void pay(
      CurrentUser user,
      UUID storeId,
      UUID orderId,
      UUID id,
      UUID courierId,
      @Nullable String code,
      long amount) {
    user.require(ShiftService.CASH_HANDLERS);
    user.requireRight(Right.SHIFT);
    stores.requireAccess(user, storeId);
    var account = orders.lockAccount(storeId, orderId);
    var existing = payments.findById(id);
    if (existing.isPresent()) {
      var p = existing.get();
      if (p.orderId().equals(orderId)
          && p.amount() == amount
          && courierId.equals(p.courierId())
          && Objects.equals(code, p.courierCode())) {
        return;
      }
      throw BusinessException.conflict("PAYMENT_REUSED", "Lần ghi này đã có với nội dung khác");
    }
    if (account.atTable() || account.channel().marketplace()) {
      throw BusinessException.conflict(
          "COURIER_NOT_ALLOWED", "Đơn tại bàn và đơn trên sàn không gửi đơn vị giao hàng thu hộ");
    }
    PaymentService.requirePayable(account, amount);
    requireActive(courierId);
    write(user, storeId, orderId, id, courierId, code, amount);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void collected(
      CurrentUser user, UUID storeId, UUID orderId, UUID courierId, @Nullable String code) {
    long due = orders.lockAccount(storeId, orderId).due();
    if (due > 0) {
      write(user, storeId, orderId, UUID.randomUUID(), courierId, code, due);
    }
  }

  private void write(
      CurrentUser user,
      UUID storeId,
      UUID orderId,
      UUID id,
      UUID courierId,
      @Nullable String code,
      long amount) {
    var shift = cash.lockMyShift(user, storeId);
    // Khóa sổ trước khi soát mã, để hai người gửi cùng một mã thì người sau thấy người trước.
    couriers.lockCodes(courierId);
    requireUnusedCode(courierId, code, orderId);
    var payment =
        payments.saveAndFlush(
            Payment.byCourier(id, shift, orderId, amount, courierId, code, user.userId()));
    book.charge(payment);
    orders.recordPayment(user, orderId, amount);
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, String> names(Collection<UUID> courierIds) {
    return couriers.findAllById(courierIds).stream()
        .collect(Collectors.toMap(Courier::id, Courier::name));
  }

  @Override
  @Transactional(readOnly = true)
  public void requireUsable(UUID courierId, @Nullable String code, UUID orderId) {
    requireActive(courierId);
    requireUnusedCode(courierId, code, orderId);
  }

  private void requireActive(UUID courierId) {
    if (couriers.findById(courierId).filter(Courier::active).isEmpty()) {
      throw BusinessException.notFound();
    }
  }

  private void requireUnusedCode(UUID courierId, @Nullable String code, UUID orderId) {
    if (code != null
        && payments.existsByCourierIdAndCourierCodeAndOrderIdNot(courierId, code, orderId)) {
      throw BusinessException.conflict(
          "COURIER_CODE_USED", "Mã vận đơn " + code + " đã ghi cho đơn khác");
    }
  }
}
