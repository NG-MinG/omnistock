package vn.omnistock.webshop.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.catalog.Measure;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.payment.Couriers;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.webshop.internal.MapProvider.Suggestion;
import vn.omnistock.webshop.internal.WebOrder.Carrier;
import vn.omnistock.webshop.internal.WebOrder.Contact;
import vn.omnistock.webshop.internal.WebShop.DistanceFee;
import vn.omnistock.webshop.internal.WebShop.FeeBy;
import vn.omnistock.webshop.internal.WebShop.Place;
import vn.omnistock.webshop.internal.WebShop.Settings;
import vn.omnistock.webshop.internal.WebShop.Zone;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class WebShopController {
  private static final long MAX_MONEY = 1_000_000_000L;
  private static final int DAY = 24 * 60;

  private final WebShopService shops;
  private final StorePlaceService places;
  private final WebOrderService orders;
  private final ChatOrderService chats;

  record ZoneRequest(
      @NotNull UUID id,
      @NotBlank @Size(max = 60) String name,
      @NotNull @Min(0) @Max(10_000_000) Long fee) {}

  record DistanceFeeRequest(
      @NotNull @Min(1) @Max(50) Integer km, @NotNull @Min(0) @Max(1_000_000) Long fee) {}

  /** Tọa độ là phần triệu độ, giới hạn quanh Việt Nam để bắt lỗi đảo vĩ độ, kinh độ. */
  record PlaceRequest(
      @NotBlank @Size(max = 200) String label,
      @NotNull @Size(max = 60) String region,
      @NotNull @Min(6_000_000) @Max(24_000_000) Integer latitude,
      @NotNull @Min(102_000_000) @Max(118_000_000) Integer longitude) {
    Place place() {
      return new Place(label.strip(), region.strip(), latitude, longitude);
    }
  }

  /** {@code region}: đang tìm quanh cửa hàng nào; trống khi tìm chính cửa hàng. */
  record StorePlaceSearchRequest(
      @NotBlank @Size(min = 3, max = 200) String text, @Size(max = 60) @Nullable String region) {}

  record StorePlaceRequest(@NotBlank @Size(max = 200) String placeId) {}

  record DistanceCheckRequest(
      @NotNull @Valid PlaceRequest from, @NotBlank @Size(max = 200) String placeId) {}

  /** {@code version} trống khi lưu lần đầu. */
  record WebShopRequest(
      @NotNull Boolean accepting,
      @NotNull @Min(0) @Max(DAY - 1) Integer opensAt,
      @NotNull @Min(1) @Max(DAY) Integer closesAt,
      @NotNull Boolean pickup,
      @NotNull Boolean delivery,
      @NotNull @Min(0) @Max(DAY) Integer leadMinutes,
      @NotNull @Min(0) @Max(MAX_MONEY) Long minTotal,
      @Min(1) @Max(MAX_MONEY) @Nullable Long freeShipFrom,
      @NotNull Boolean checkStock,
      @NotNull @Size(max = 20) List<@NotNull @Valid ZoneRequest> zones,
      @NotNull FeeBy feeBy,
      @Valid @Nullable PlaceRequest place,
      @NotNull @Size(max = 10) List<@NotNull @Valid DistanceFeeRequest> distanceFees,
      @Min(1) @Max(50) @Nullable Integer freeShipWithinKm,
      @Nullable Integer version) {
    @AssertTrue(message = "giờ đóng phải sau giờ mở")
    boolean isHoursOrdered() {
      return opensAt == null || closesAt == null || closesAt > opensAt;
    }

    @AssertTrue(message = "phải có ít nhất một cách nhận hàng thì mới nhận đơn")
    boolean isWayOffered() {
      return !Boolean.TRUE.equals(accepting)
          || Boolean.TRUE.equals(pickup)
          || Boolean.TRUE.equals(delivery);
    }

    @AssertTrue(message = "giao tận nơi phải có ít nhất một khu vực")
    boolean isZonePresent() {
      return !Boolean.TRUE.equals(delivery)
          || feeBy != FeeBy.ZONE
          || zones == null
          || !zones.isEmpty();
    }

    @AssertTrue(message = "phí theo km phải có vị trí chi nhánh và ít nhất một bậc")
    boolean isDistanceReady() {
      return feeBy != FeeBy.DISTANCE
          || (place != null && distanceFees != null && !distanceFees.isEmpty());
    }

    @AssertTrue(message = "bậc sau phải xa hơn bậc trước")
    boolean isDistanceRising() {
      return distanceFees == null
          || distanceFees.stream().anyMatch(f -> f == null || f.km() == null)
          || IntStream.range(1, distanceFees.size())
              .allMatch(i -> distanceFees.get(i - 1).km() < distanceFees.get(i).km());
    }

    @AssertTrue(message = "khu vực không được trùng")
    boolean isZonesDistinct() {
      return zones == null
          || zones.stream().map(z -> z == null ? null : z.id()).distinct().count() == zones.size();
    }

    Settings settings() {
      return new Settings(
          accepting,
          opensAt,
          closesAt,
          pickup,
          delivery,
          leadMinutes,
          minTotal,
          freeShipFrom,
          checkStock,
          zones.stream().map(z -> new Zone(z.id(), z.name().strip(), z.fee())).toList(),
          feeBy,
          place == null ? null : place.place(),
          distanceFees.stream().map(f -> new DistanceFee(f.km(), f.fee())).toList(),
          freeShipWithinKm);
    }
  }

  record WebShopCodeRequest(@NotBlank @Size(max = 100) String replaces) {}

  /** Không có giá: máy chủ lấy theo kênh. {@code measured}: số cân. */
  record ChatOrderItem(
      @NotNull UUID itemId,
      @NotNull @Size(max = 50) List<@NotNull UUID> optionIds,
      @NotNull @Min(1) @Max(999) Integer quantity,
      @Min(1) @Max(Measure.MOST) @Nullable Integer measured,
      @Size(max = 200) @Nullable String note) {
    @AssertTrue(message = "mỗi lần cân là một dòng riêng")
    boolean isWeighedOnce() {
      return measured == null || quantity == null || quantity == 1;
    }

    RoundLine toLine() {
      return new RoundLine(itemId, optionIds, quantity, measured, clean(note));
    }
  }

  /** {@code address} trống là khách tới lấy; {@code dueAt} trống là làm ngay. */
  record ChatOrderRequest(
      @NotNull ShopChannel channel,
      @NotBlank @Size(max = 60) String name,
      @NotBlank @Size(max = 20) String phone,
      @Size(max = 200) @Nullable String address,
      @NotNull @Min(0) @Max(10_000_000) Long deliveryFee,
      @Size(max = 200) @Nullable String note,
      @Nullable Instant dueAt,
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid ChatOrderItem> lines) {
    @AssertTrue(message = "chỉ nhập đơn khách chốt trên Facebook hoặc Zalo")
    boolean isChatted() {
      return channel != ShopChannel.WEB;
    }

    @AssertTrue(message = "khách tới lấy thì không có phí giao")
    boolean isFeeFitting() {
      return deliveryFee == null || deliveryFee == 0 || clean(address) != null;
    }

    ChatOrderService.Typed typed() {
      return new ChatOrderService.Typed(
          channel,
          new Contact(
              name.strip(),
              Objects.requireNonNull(PhoneNumber.of(phone)),
              clean(address),
              null,
              clean(note)),
          deliveryFee,
          dueAt == null ? null : dueAt.truncatedTo(ChronoUnit.MINUTES),
          lines.stream().map(ChatOrderItem::toLine).toList());
    }
  }

  private static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }

  record RejectWebOrderRequest(@NotBlank @Size(max = 200) String reason) {}

  record ReturnWebOrderRequest(@NotBlank @Size(max = 200) String reason) {}

  record DispatchRequest(
      @Nullable UUID driverId,
      @Nullable UUID courierId,
      @Pattern(regexp = Couriers.CODE) @Nullable String courierCode) {
    @AssertTrue(message = "chọn người của chi nhánh hoặc một đơn vị giao hàng")
    boolean isCarrierGiven() {
      return (driverId == null) != (courierId == null);
    }

    @AssertTrue(message = "mã vận đơn chỉ dùng cho đơn vị giao hàng")
    boolean isCodeAllowed() {
      return courierCode == null || courierId != null;
    }

    Carrier carrier() {
      return new Carrier(driverId, courierId, Couriers.clean(courierCode));
    }
  }

  @GetMapping("/web-shop")
  WebShopView getWebShop(CurrentUser user, @PathVariable UUID storeId) {
    return shops.find(user, storeId);
  }

  @PutMapping("/web-shop")
  WebShopView putWebShop(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody WebShopRequest body) {
    return shops.save(user, storeId, body.settings(), body.version());
  }

  @PutMapping("/web-shop/code")
  WebShopView putWebShopCode(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody WebShopCodeRequest body) {
    return shops.replaceCode(user, storeId, body.replaces());
  }

  @PostMapping("/web-shop/places")
  List<Suggestion> postStorePlaces(
      CurrentUser user,
      @PathVariable UUID storeId,
      @Valid @RequestBody StorePlaceSearchRequest body) {
    return places.search(
        user, storeId, body.text().strip(), body.region() == null ? "" : body.region());
  }

  @PostMapping("/web-shop/place")
  Place postStorePlace(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody StorePlaceRequest body) {
    return places.locate(user, storeId, body.placeId());
  }

  @PostMapping("/web-shop/distance-checks")
  DistanceCheck postDistanceCheck(
      CurrentUser user, @PathVariable UUID storeId, @Valid @RequestBody DistanceCheckRequest body) {
    return places.check(user, storeId, body.from().place(), body.placeId());
  }

  @GetMapping("/web-orders")
  List<WebOrderView> listWebOrders(CurrentUser user, @PathVariable UUID storeId) {
    return orders.current(user, storeId);
  }

  @GetMapping("/web-orders/deliverers")
  List<Deliverer> listDeliverers(CurrentUser user, @PathVariable UUID storeId) {
    return orders.deliverers(user, storeId);
  }

  /** Đơn khách chốt trong tin nhắn, nhân viên nhập. */
  @PutMapping("/web-orders/{id}")
  WebOrderView putChatOrder(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody ChatOrderRequest body) {
    return chats.enter(user, storeId, id, body.typed());
  }

  @PutMapping("/web-orders/{id}/accepted")
  WebOrderView putWebOrderAccepted(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return orders.accept(user, storeId, id);
  }

  @PutMapping("/web-orders/{id}/started")
  WebOrderView putWebOrderStarted(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return orders.start(user, storeId, id);
  }

  @PutMapping("/web-orders/{id}/rejected")
  WebOrderView putWebOrderRejected(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody RejectWebOrderRequest body) {
    return orders.reject(user, storeId, id, body.reason().strip());
  }

  @PutMapping("/web-orders/{id}/dispatched")
  WebOrderView putWebOrderDispatched(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody DispatchRequest body) {
    return orders.dispatch(user, storeId, id, body.carrier());
  }

  @PutMapping("/web-orders/{id}/delivered")
  WebOrderView putWebOrderDelivered(
      CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return orders.deliver(user, storeId, id);
  }

  @PutMapping("/web-orders/{id}/returned")
  WebOrderView putWebOrderReturned(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody ReturnWebOrderRequest body) {
    return orders.bringBack(user, storeId, id, body.reason().strip());
  }
}
