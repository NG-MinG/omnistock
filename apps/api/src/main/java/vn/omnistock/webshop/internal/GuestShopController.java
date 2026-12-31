package vn.omnistock.webshop.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.dining.GuestBookings.GuestBooking;
import vn.omnistock.dining.GuestBookings.Wish;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.webshop.internal.GuestShopService.Wanted;
import vn.omnistock.webshop.internal.WebOrder.Contact;

/** Đường công khai: chỉ thấy cửa hàng của mã trong header {@code X-Shop-Code}. */
@RestController
@RequestMapping("/api/v1/public/shop")
@RequiredArgsConstructor
class GuestShopController {
  private final GuestShopService service;
  private final GuestDeliveryService deliveries;

  /** Địa chỉ đi trong nội dung, không nằm ở URL, vì URL hay bị ghi vào log. */
  record PlaceSearchRequest(@NotBlank @Size(min = 3, max = 200) String text) {}

  record DeliveryQuoteRequest(@NotBlank @Size(max = 200) String placeId) {}

  record WebOrderItem(
      @NotNull UUID itemId,
      @NotNull @Size(max = 50) List<@NotNull UUID> optionIds,
      @NotNull @Min(1) @Max(99) Integer quantity,
      @Size(max = 200) @Nullable String note) {
    RoundLine toLine() {
      return new RoundLine(itemId, optionIds, quantity, clean(note));
    }
  }

  /**
   * Phí theo khu vực: {@code address} kèm {@code zoneId}. Phí theo km: {@code quote}, và địa chỉ
   * nằm trong phiếu; phiếu "chưa đo được" thì vẫn kèm {@code address}, {@code zoneId}.
   *
   * @param addressDetail số nhà, hẻm, tầng khách gõ thêm vào địa chỉ đã đo
   */
  record WebOrderRequest(
      @NotBlank @Size(max = 60) String name,
      @NotBlank @Size(max = 20) String phone,
      @Size(max = 200) @Nullable String address,
      @Nullable UUID zoneId,
      @Size(max = 2000) @Nullable String quote,
      @Size(max = 100) @Nullable String addressDetail,
      @Size(max = 200) @Nullable String note,
      @Nullable Instant dueAt,
      @NotNull @Min(0) @Max(1_000_000_000_000L) Long total,
      @NotNull @Size(min = 1, max = 50) List<@NotNull @Valid WebOrderItem> lines) {
    @AssertTrue(message = "giao tận nơi phải có địa chỉ và khu vực")
    boolean isPlaceComplete() {
      return (clean(address) == null) == (zoneId == null);
    }

    @AssertTrue(message = "phần ghi thêm chỉ đi cùng địa chỉ đã đo")
    boolean isDetailAttached() {
      return clean(addressDetail) == null || (quote != null && clean(address) == null);
    }
  }

  record GuestBookingRequest(
      @NotBlank @Size(max = 60) String name,
      @NotBlank @Size(max = 20) String phone,
      @NotNull @Min(1) @Max(30) Integer guests,
      @NotNull Instant startsAt,
      @Size(max = 200) @Nullable String note) {}

  @GetMapping
  ShopFront getShopFront(Guest guest) {
    return service.front(guest);
  }

  @GetMapping("/menu")
  GuestMenu getShopMenu(Guest guest) {
    return service.menu(guest);
  }

  @PostMapping("/places")
  GuestPlaces postShopPlaces(Guest guest, @Valid @RequestBody PlaceSearchRequest body) {
    return deliveries.places(guest, body.text().strip());
  }

  @PostMapping("/delivery-quotes")
  DeliveryQuote postDeliveryQuote(Guest guest, @Valid @RequestBody DeliveryQuoteRequest body) {
    return deliveries.quote(guest, body.placeId());
  }

  @GetMapping("/orders")
  List<GuestWebOrder> listMyWebOrders(Guest guest) {
    return service.mine(guest);
  }

  @PutMapping("/orders/{id}")
  GuestWebOrder putMyWebOrder(
      Guest guest, @PathVariable UUID id, @Valid @RequestBody WebOrderRequest body) {
    var due = body.dueAt() == null ? null : body.dueAt().truncatedTo(ChronoUnit.MINUTES);
    return service.place(
        guest,
        id,
        new Wanted(
            new Contact(
                body.name().strip(),
                Objects.requireNonNull(PhoneNumber.of(body.phone())),
                clean(body.address()),
                clean(body.addressDetail()),
                clean(body.note())),
            body.zoneId(),
            clean(body.quote()),
            due,
            body.total(),
            body.lines().stream().map(WebOrderItem::toLine).toList()));
  }

  @PutMapping("/orders/{id}/cancelled")
  GuestWebOrder putMyWebOrderCancelled(Guest guest, @PathVariable UUID id) {
    return service.withdraw(guest, id);
  }

  @GetMapping("/bookings")
  List<GuestBooking> listMyBookings(Guest guest) {
    return service.myBookings(guest);
  }

  @PutMapping("/bookings/{id}")
  GuestBooking putMyBooking(
      Guest guest, @PathVariable UUID id, @Valid @RequestBody GuestBookingRequest body) {
    return service.book(
        guest,
        id,
        new Wish(
            body.name().strip(),
            Objects.requireNonNull(PhoneNumber.of(body.phone())),
            body.guests(),
            body.startsAt().truncatedTo(ChronoUnit.MINUTES),
            clean(body.note())));
  }

  @PutMapping("/bookings/{id}/cancelled")
  GuestBooking putMyBookingCancelled(Guest guest, @PathVariable UUID id) {
    return service.withdrawBooking(guest, id);
  }

  private static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
