package vn.omnistock.webshop.internal;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.webshop.internal.DeliveryQuotes.Quote;
import vn.omnistock.webshop.internal.WebShop.FeeBy;
import vn.omnistock.webshop.internal.WebShop.Place;
import vn.omnistock.webshop.internal.WebShop.Settings;

/**
 * Khách tìm địa chỉ và hỏi phí giao theo km. Không có {@code @Transactional}: ở giữa là lượt gọi ra
 * mạng. Địa chỉ và tọa độ của khách chỉ ở trong bộ nhớ, không ghi vào đâu.
 */
@Service
@RequiredArgsConstructor
class GuestDeliveryService {
  private record Origin(UUID storeId, Place place, Settings settings) {}

  private final WebShopRepository shops;
  private final MapService maps;
  private final DeliveryQuotes quotes;
  private final TransactionTemplate transaction;

  GuestPlaces places(Guest guest, String text) {
    var origin = origin(guest);
    try {
      return new GuestPlaces(maps.search(origin.storeId(), text, origin.place().region()), null);
    } catch (MapUnavailableException e) {
      return new GuestPlaces(List.of(), unmeasured(guest, origin));
    }
  }

  DeliveryQuote quote(Guest guest, String placeId) {
    var origin = origin(guest);
    var from = origin.place();
    var settings = origin.settings();
    try {
      var to =
          maps.locate(origin.storeId(), placeId)
              .orElseThrow(() ->
                  BusinessException.conflict(
                      "PLACE_GONE", "Không tìm thấy địa chỉ này, hãy chọn lại"));
      // Xa hoặc không có đường tới không phải là bản đồ hỏng: không được chuyển sang khu vực.
      if (from.straightTo(to) > settings.furthestMetres()) {
        throw tooFar(settings);
      }
      int metres = maps.distance(origin.storeId(), from, to).orElseThrow(() -> tooFar(settings));
      long fee = settings.feeAt(metres).orElseThrow(() -> tooFar(settings));
      return view(
          guest,
          origin,
          new Quote(to.label(), metres, Instant.now().plus(DeliveryQuotes.KEPT)),
          fee,
          settings.freeShipFromAt(metres));
    } catch (MapUnavailableException e) {
      return unmeasured(guest, origin);
    }
  }

  static BusinessException tooFar(Settings settings) {
    return BusinessException.conflict(
        "TOO_FAR",
        "Cửa hàng chỉ giao trong %d km. Bạn chọn địa chỉ khác hoặc đến lấy nhé"
            .formatted(settings.furthestMetres() / WebShop.METRES));
  }

  /** Chỉ hỏi bản đồ cho trang đang thật sự nhận đơn giao theo km, vì mỗi lượt đều tốn tiền. */
  private Origin origin(Guest guest) {
    return Objects.requireNonNull(
        transaction.execute(s -> {
          var shop =
              shops.findBySecret(guest.secret()).orElseThrow(BusinessException::unknownShopCode);
          var place = shop.place();
          if (!shop.accepting()) {
            throw BusinessException.conflict("SHOP_PAUSED", "Cửa hàng đang tạm nghỉ nhận đơn");
          }
          if (!shop.delivery() || shop.feeBy() != FeeBy.DISTANCE || place == null) {
            throw BusinessException.conflict(
                "WAY_NOT_OFFERED", "Cửa hàng vừa đổi cách nhận hàng, hãy tải lại trang");
          }
          return new Origin(shop.storeId(), place, shop.settings());
        }));
  }

  private DeliveryQuote unmeasured(Guest guest, Origin origin) {
    if (origin.settings().zones().isEmpty()) {
      throw BusinessException.conflict(
          "DELIVERY_UNAVAILABLE",
          "Lúc này chưa tính được phí giao. Bạn đến lấy hoặc gọi cửa hàng giúp nhé");
    }
    return view(
        guest,
        origin,
        new Quote(null, null, Instant.now().plus(DeliveryQuotes.KEPT)),
        null,
        origin.settings().freeShipFromAt(null));
  }

  private DeliveryQuote view(
      Guest guest, Origin origin, Quote quote, @Nullable Long fee, @Nullable Long freeShipFrom) {
    return new DeliveryQuote(
        quote.label(),
        quote.metres(),
        fee,
        freeShipFrom,
        quotes.sign(quote, origin.storeId(), guest.deviceHash(), origin.place()),
        quote.expiresAt());
  }
}
