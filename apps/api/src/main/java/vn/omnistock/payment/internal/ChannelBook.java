package vn.omnistock.payment.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Period;
import vn.omnistock.payment.internal.ChannelEntry.EntryKind;
import vn.omnistock.payment.internal.ChannelEntryRepository.Balance;
import vn.omnistock.payment.internal.ChannelEntryRepository.Owed;
import vn.omnistock.payment.internal.ChannelPayout.Received;
import vn.omnistock.payment.internal.ChannelViews.ChannelAccount;
import vn.omnistock.payment.internal.ChannelViews.OwedOrder;
import vn.omnistock.payment.internal.ChannelViews.OwedOrders;
import vn.omnistock.payment.internal.ChannelViews.PayoutView;
import vn.omnistock.payment.internal.PaymentRepository.CourierCode;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Tiền sàn và đơn vị giao hàng thu hộ còn nợ cửa hàng, các lần họ trả. Quy tắc, quyền:
 * docs/specs/CHN-0, PAY-7-don-vi-giao-hang.
 */
@Service
@RequiredArgsConstructor
class ChannelBook {
  static final int MOST_ORDERS = 500;

  private final ChannelEntryRepository entries;
  private final ChannelPayoutRepository payouts;
  private final PaymentRepository payments;
  private final CourierRepository couriers;
  private final Orders orders;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final Settings settings;

  @Transactional(readOnly = true)
  public List<ChannelAccount> accounts(CurrentUser user, UUID storeId) {
    requireManager(user, storeId);
    var found = entries.accounts(storeId);
    var names = names(found.stream().map(Balance::courierId));
    var channelDue = lateBefore(storeId, false);
    var courierDue = lateBefore(storeId, true);
    return found.stream()
        .map(b ->
            new ChannelAccount(
                new Holder(b.channel(), b.courierId()).account(),
                b.channel(),
                b.courierId() == null ? null : names.get(b.courierId()),
                b.orders(),
                b.owed(),
                b.oldest(),
                !b.oldest().isAfter(b.courierId() == null ? channelDue : courierDue)))
        .toList();
  }

  /** Ghi thu hộ trước lúc này mà chưa được trả là lâu. */
  private Instant lateBefore(UUID storeId, boolean courier) {
    var after = courier ? Setting.COURIER_LATE : Setting.CHANNEL_LATE;
    return Instant.now().minus(settings.at(storeId).time(after));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public OwedOrders owed(CurrentUser user, UUID storeId, String account) {
    requireManager(user, storeId);
    var holder = Holder.parse(account).orElseThrow(BusinessException::notFound);
    var found = entries.owed(storeId, holder.account(), Limit.of(MOST_ORDERS + 1));
    var listed = found.stream().limit(MOST_ORDERS).toList();
    var ids = listed.stream().map(Owed::orderId).toList();
    var labels = orders.labels(ids);
    Map<UUID, String> codes =
        holder.courierId() == null
            ? Map.of()
            : payments.courierCodes(holder.courierId(), ids).stream()
                .collect(Collectors.toMap(CourierCode::orderId, CourierCode::code));
    var due = lateBefore(storeId, holder.courierId() != null);
    return new OwedOrders(
        listed.stream()
            .map(o ->
                new OwedOrder(
                    o.orderId(),
                    labels.getOrDefault(o.orderId(), ""),
                    codes.get(o.orderId()),
                    o.at(),
                    o.amount(),
                    o.amount() > 0 && !o.at().isAfter(due)))
            .toList(),
        found.size() > MOST_ORDERS);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<PayoutView> payouts(CurrentUser user, UUID storeId, Period period) {
    requireManager(user, storeId);
    return views(
        payouts.findAllByStoreIdAndReversesIsNullAndPaidOnBetweenOrderByPaidOnDescCreatedAtDesc(
            storeId, period.from(), period.to()));
  }

  /**
   * Sàn hoặc đơn vị giao hàng đã trả tiền cho các đơn này. {@code content.owed} là tổng người ghi
   * đang thấy: sổ vừa đổi thì từ chối, để phí họ giữ không bị tính sai.
   */
  @Transactional
  public PayoutView settle(
      CurrentUser user, UUID storeId, UUID id, Collection<UUID> orderIds, Received content) {
    requireManager(user, storeId);
    entries.lockBook(storeId, content.holder().account());
    var existing = payouts.findById(id);
    if (existing.isPresent()) {
      boolean same =
          existing.get().sameAs(storeId, content)
              && new HashSet<>(entries.ordersOf(id)).equals(new HashSet<>(orderIds));
      if (!same) {
        throw BusinessException.conflict("PAYOUT_REUSED", "Lần đối soát này đã ghi nội dung khác");
      }
      return view(existing.get());
    }
    var owed = entries.owed(storeId, content.holder().account(), orderIds);
    if (owed.size() != orderIds.size()
        || owed.stream().mapToLong(Owed::amount).sum() != content.owed()) {
      throw BusinessException.conflict(
          "PAYOUT_CHANGED", "Danh sách đơn vừa thay đổi, hãy xem lại rồi ghi lại");
    }
    var payout = payouts.saveAndFlush(new ChannelPayout(id, storeId, content, user.userId()));
    owed.forEach(
        o -> entries.save(new ChannelEntry(EntryKind.SETTLED, payout, o.orderId(), -o.amount())));
    entries.flush();
    record(user, "CHANNEL_PAYOUT_RECORDED", payout, content.note());
    return view(payout);
  }

  @Transactional
  public PayoutView reverse(CurrentUser user, UUID storeId, UUID id, String reason) {
    requireManager(user, storeId);
    var payout =
        payouts
            .findById(id)
            .filter(p -> p.storeId().equals(storeId))
            .orElseThrow(BusinessException::notFound);
    if (payout.reverses() != null) {
      throw BusinessException.conflict("IS_REVERSAL", "Đây đã là bản ghi hủy");
    }
    entries.lockBook(storeId, payout.holder().account());
    if (!payouts.existsByReverses(id)) {
      var back = payouts.saveAndFlush(payout.reversal(reason, user.userId()));
      entries
          .linesOf(id)
          .forEach(l ->
              entries.save(new ChannelEntry(EntryKind.REVERSED, back, l.orderId(), -l.amount())));
      entries.flush();
      record(user, "CHANNEL_PAYOUT_REVERSED", payout, reason);
    }
    return view(payout);
  }

  void charge(Payment payment) {
    entries.save(
        new ChannelEntry(
            EntryKind.CHARGE, payment, payment.id(), payment.amount(), payment.createdBy()));
  }

  void returned(Payment payment, UUID refundId, long amount, UUID actorId) {
    entries.save(new ChannelEntry(EntryKind.RETURNED, payment, refundId, -amount, actorId));
  }

  private void record(
      CurrentUser user, String action, ChannelPayout payout, @Nullable String note) {
    audit.record(
        user.userId(),
        action,
        Map.of(
            "payoutId",
            payout.id(),
            "storeId",
            payout.storeId(),
            "account",
            payout.holder().account(),
            "owed",
            payout.owed(),
            "received",
            payout.received(),
            "note",
            Objects.requireNonNullElse(note, "")));
  }

  private PayoutView view(ChannelPayout payout) {
    return views(List.of(payout)).getFirst();
  }

  private List<PayoutView> views(List<ChannelPayout> found) {
    var ids = found.stream().map(ChannelPayout::id).toList();
    var reversals =
        payouts.findAllByReversesIn(ids).stream()
            .collect(
                Collectors.toMap(p -> Objects.requireNonNull(p.reverses()), Function.identity()));
    var counts =
        entries.counts(ids).stream()
            .collect(
                Collectors.toMap(
                    ChannelEntryRepository.OrderCount::payoutId,
                    ChannelEntryRepository.OrderCount::orders));
    var names =
        staff.displayNames(
            Stream.concat(found.stream(), reversals.values().stream())
                .map(ChannelPayout::createdBy)
                .distinct()
                .toList());
    var carriers = names(found.stream().map(ChannelPayout::courierId));
    return found.stream()
        .map(p -> {
          var back = reversals.get(p.id());
          return new PayoutView(
              p.id(),
              p.channel(),
              p.courierId() == null ? null : carriers.get(p.courierId()),
              p.paidOn(),
              counts.getOrDefault(p.id(), 0L),
              p.owed(),
              p.received(),
              p.owed() - p.received(),
              p.note(),
              names.getOrDefault(p.createdBy(), ""),
              p.createdAt(),
              back == null ? null : names.getOrDefault(back.createdBy(), ""),
              back == null ? null : back.note());
        })
        .toList();
  }

  private Map<UUID, String> names(Stream<@Nullable UUID> courierIds) {
    return couriers.findAllById(courierIds.filter(Objects::nonNull).distinct().toList()).stream()
        .collect(Collectors.toMap(Courier::id, Courier::name));
  }

  private void requireManager(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PAYOUT);
    stores.requireAccess(user, storeId);
  }
}
