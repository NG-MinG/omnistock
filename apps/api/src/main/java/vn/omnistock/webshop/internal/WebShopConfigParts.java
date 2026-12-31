package vn.omnistock.webshop.internal;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.ConfigProblem;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.webshop.internal.WebShop.FeeBy;
import vn.omnistock.webshop.internal.WebShop.Place;
import vn.omnistock.webshop.internal.WebShop.Settings;

@Component
@RequiredArgsConstructor
class WebShopConfigParts implements ConfigParts {
  private final WebShopRepository shops;
  private final WebShopService service;

  @Override
  public List<ConfigPart<?>> all() {
    return List.of(new ShopPart(shops, service));
  }

  /** Trả về hay chép đều không tự mở cửa nhận đơn, nhận đặt bàn (docs/specs/TEN-18, quy tắc 9). */
  private record ShopPart(WebShopRepository shops, WebShopService service)
      implements ConfigPart<Settings> {
    @Override
    public ConfigKey key() {
      return ConfigKey.WEB_SHOP;
    }

    @Override
    public Class<Settings> type() {
      return Settings.class;
    }

    @Override
    public Settings read(@Nullable UUID storeId) {
      return service.current(Objects.requireNonNull(storeId));
    }

    @Override
    public List<ConfigLine> lines(Settings from, Settings to) {
      return Stream.of(
              ConfigLine.of("ACCEPTING", from.accepting(), to.accepting()),
              ConfigLine.of("OPENS_AT", from.opensAt(), to.opensAt()),
              ConfigLine.of("CLOSES_AT", from.closesAt(), to.closesAt()),
              ConfigLine.of("PICKUP", from.pickup(), to.pickup()),
              ConfigLine.of("DELIVERY", from.delivery(), to.delivery()),
              ConfigLine.of("LEAD_MINUTES", from.leadMinutes(), to.leadMinutes()),
              ConfigLine.of("MIN_TOTAL", from.minTotal(), to.minTotal()),
              ConfigLine.of("FREE_SHIP_FROM", from.freeShipFrom(), to.freeShipFrom()),
              ConfigLine.of("FREE_SHIP_WITHIN", from.freeShipWithinKm(), to.freeShipWithinKm()),
              ConfigLine.of("CHECK_STOCK", from.checkStock(), to.checkStock()),
              ConfigLine.of("BOOKING", from.booking(), to.booking()),
              ConfigLine.of("FEE_BY", from.feeBy(), to.feeBy()),
              ConfigLine.of("PLACE", label(from.place()), label(to.place())),
              each("ZONE", zones(from), zones(to)),
              each("DISTANCE", distances(from), distances(to)))
          .flatMap(lines -> lines)
          .toList();
    }

    private static @Nullable String label(@Nullable Place place) {
      return place == null ? null : place.label();
    }

    private static Map<String, Long> zones(Settings settings) {
      var fees = new LinkedHashMap<String, Long>();
      settings.zones().forEach(z -> fees.put(z.name(), z.fee()));
      return fees;
    }

    private static Map<String, Long> distances(Settings settings) {
      var fees = new LinkedHashMap<String, Long>();
      settings.distanceFees().forEach(d -> fees.put(String.valueOf(d.km()), d.fee()));
      return fees;
    }

    private static Stream<ConfigLine> each(
        String field, Map<String, Long> from, Map<String, Long> to) {
      var names = new LinkedHashSet<>(from.keySet());
      names.addAll(to.keySet());
      return names.stream().flatMap(n -> ConfigLine.of(field, n, from.get(n), to.get(n)));
    }

    @Override
    public Usable<Settings> restored(
        @Nullable UUID storeId, Settings now, Settings old, List<String> keep) {
      return new Usable<>(like(old, now, old.place()), List.of());
    }

    @Override
    public Settings copied(Settings source, Settings target) {
      return like(source, target, target.place());
    }

    private static Settings like(Settings wanted, Settings doors, @Nullable Place place) {
      return new Settings(
          doors.accepting(),
          wanted.opensAt(),
          wanted.closesAt(),
          wanted.pickup(),
          wanted.delivery(),
          wanted.leadMinutes(),
          wanted.minTotal(),
          wanted.freeShipFrom(),
          wanted.checkStock(),
          doors.booking(),
          wanted.zones(),
          wanted.feeBy(),
          place,
          wanted.distanceFees(),
          wanted.freeShipWithinKm());
    }

    @Override
    public @Nullable ConfigProblem problem(Settings now, Settings wanted) {
      if (wanted.accepting() && !wanted.pickup() && !wanted.delivery()) {
        return ConfigProblem.WEB_SHOP_NO_WAY;
      }
      if (wanted.feeBy() == FeeBy.DISTANCE && wanted.place() == null) {
        return ConfigProblem.STORE_PLACE_MISSING;
      }
      return service.needsMaps(now, wanted) ? ConfigProblem.MAPS_NOT_READY : null;
    }

    @Override
    public void hold(UUID storeId) {
      shops.lock(storeId);
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Settings wanted) {
      service.replace(user, Objects.requireNonNull(storeId), wanted);
    }
  }
}
