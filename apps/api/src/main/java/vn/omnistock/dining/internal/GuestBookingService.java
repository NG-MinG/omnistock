package vn.omnistock.dining.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.dining.GuestBookings;
import vn.omnistock.dining.internal.TableBooking.CancelReason;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

/** Mọi thứ khách gửi lên đều có thể giả, nên yêu cầu chưa giữ bàn nào. */
@Service
@RequiredArgsConstructor
class GuestBookingService implements GuestBookings {
  private static final int SHOWN = 10;
  private static final int FORGET_AT_ONCE = 100;

  private final TableBookingRepository bookings;
  private final Settings settings;

  @Override
  @Transactional
  public GuestBooking request(UUID storeId, String guestHash, UUID id, Wish wish) {
    var known = bookings.findById(id).orElse(null);
    if (known != null) {
      if (known.storeId().equals(storeId)
          && guestHash.equals(known.guestHash())
          && same(known, wish)) {
        return view(known);
      }
      throw BusinessException.conflict("BOOKING_REUSED", "Lần đặt này đã gửi với nội dung khác");
    }
    var now = Instant.now();
    var rules = settings.at(storeId);
    int most = rules.count(Setting.GUEST_BOOKING_OPEN);
    if (bookings.countOpenFrom(storeId, guestHash, wish.phone(), now) >= most) {
      throw BusinessException.conflict(
          "TOO_MANY_WAITING",
          "Bạn đang có " + most + " lần đặt bàn chưa tới, hãy gọi cửa hàng để đặt thêm");
    }
    if (bookings.countRequested(storeId, now) >= rules.count(Setting.GUEST_BOOKING_WAITING)) {
      throw BusinessException.conflict(
          "SHOP_BUSY", "Cửa hàng đang quá nhiều yêu cầu chờ, bạn gọi điện giúp nhé");
    }
    bookings
        .findToForget(
            storeId,
            now.minus(rules.time(Setting.GUEST_DETAILS_KEPT)),
            TableBooking.FORGOTTEN,
            Limit.of(FORGET_AT_ONCE))
        .forEach(TableBooking::forgetGuest);
    var content =
        new TableBooking.Content(
            wish.guestName(),
            wish.phone(),
            wish.guests(),
            wish.startsAt(),
            rules.count(Setting.GUEST_BOOKING_LENGTH),
            null,
            wish.note());
    return view(bookings.saveAndFlush(TableBooking.requested(id, storeId, content, guestHash)));
  }

  @Override
  @Transactional(readOnly = true)
  public List<GuestBooking> mine(UUID storeId, String guestHash) {
    return bookings
        .findAllByGuestHashAndStoreIdOrderByCreatedAtDescIdDesc(guestHash, storeId, Limit.of(SHOWN))
        .stream()
        .map(GuestBookingService::view)
        .toList();
  }

  @Override
  @Transactional
  public GuestBooking withdraw(UUID storeId, String guestHash, UUID id) {
    var booking =
        bookings
            .lock(id, storeId)
            .filter(b -> guestHash.equals(b.guestHash()))
            .orElseThrow(BusinessException::notFound);
    if (booking.reason() == CancelReason.GUEST_CANCELLED) {
      return view(booking);
    }
    if (booking.endedAt() != null || !booking.startsAt().isAfter(Instant.now())) {
      throw BusinessException.conflict(
          "BOOKING_ENDED", "Lần đặt này không hủy ở đây được nữa, bạn gọi cửa hàng giúp nhé");
    }
    booking.withdraw();
    return view(booking);
  }

  /** So với điều khách gửi; quán xác nhận xong có thể đã đổi, khi đó tên và giờ vẫn là của họ. */
  private static boolean same(TableBooking b, Wish wish) {
    return b.guestName().equals(wish.guestName())
        && b.guests() == wish.guests()
        && b.startsAt().equals(wish.startsAt());
  }

  private static GuestBooking view(TableBooking b) {
    return new GuestBooking(b.id(), state(b), b.guests(), b.startsAt(), b.note(), b.createdAt());
  }

  private static GuestBookingState state(TableBooking b) {
    return switch (b.status()) {
      case REQUESTED ->
          b.startsAt().isAfter(Instant.now())
              ? GuestBookingState.WAITING
              : GuestBookingState.EXPIRED;
      case BOOKED -> GuestBookingState.CONFIRMED;
      case SEATED -> GuestBookingState.ARRIVED;
      case NO_SHOW -> GuestBookingState.NO_SHOW;
      case CANCELLED ->
          b.reason() == CancelReason.GUEST_CANCELLED
              ? GuestBookingState.CANCELLED
              : GuestBookingState.REJECTED;
    };
  }
}
