package vn.omnistock.dining.internal;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.dining.internal.BookingViews.BookingRequest;
import vn.omnistock.dining.internal.BookingViews.BookingView;
import vn.omnistock.dining.internal.BookingViews.EndBookingRequest;
import vn.omnistock.dining.internal.BookingViews.SeatBookingRequest;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}/bookings")
@RequiredArgsConstructor
class BookingController {
  private final BookingService service;

  @GetMapping
  List<BookingView> listBookings(
      CurrentUser user, @PathVariable UUID storeId, @RequestParam LocalDate date) {
    return service.day(user, storeId, date);
  }

  /** Khách gửi từ web, quán chưa trả lời, của mọi ngày. */
  @GetMapping("/requested")
  List<BookingView> listRequestedBookings(CurrentUser user, @PathVariable UUID storeId) {
    return service.requested(user, storeId);
  }

  @PutMapping("/{id}")
  BookingView putBooking(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody BookingRequest body) {
    return service.save(user, storeId, id, body);
  }

  @PutMapping("/{id}/seated")
  BookingView putBookingSeated(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody SeatBookingRequest body) {
    return service.seat(
        user, storeId, id, body.tableId(), Boolean.TRUE.equals(body.alreadySeated()));
  }

  @PutMapping("/{id}/ended")
  BookingView putBookingEnded(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody EndBookingRequest body) {
    return service.end(user, storeId, id, body.reason());
  }
}
