package vn.omnistock.webshop.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.webshop.internal.MapProvider.Suggestion;
import vn.omnistock.webshop.internal.WebShop.Place;

/** Cửa duy nhất ra bản đồ: xét trần, ngưng khi hỏng, bỏ kết quả vô lý (docs/specs/ORD-5). */
@Slf4j
@Service
class MapService {
  /** Khách đã tự ghi tỉnh, thành thì không ghép thêm. */
  private static final Pattern NAMES_REGION =
      Pattern.compile("(?iuU)\\b(tỉnh|thành phố|tp|tphcm|hcm)\\b");

  private static final Pattern REGION_KIND = Pattern.compile("(?iu)^(tỉnh|thành phố) ");

  /** Bản đồ kéo điểm về mặt đường gần nhất nên đường đi có thể ngắn hơn đường chim bay một ít. */
  private static final int SNAP_METRES = 200;

  private final MapProvider provider;
  private final MapProperties properties;
  private final WebShopRepository shops;
  private final Settings settings;
  private final TransactionTemplate transaction;
  private final MapGuard guard;

  MapService(
      MapProvider provider,
      MapProperties properties,
      WebShopRepository shops,
      Settings settings,
      TransactionTemplate transaction) {
    this.provider = provider;
    this.properties = properties;
    this.shops = shops;
    this.settings = settings;
    this.transaction = transaction;
    guard = new MapGuard(System::currentTimeMillis, properties.callsPerDay());
  }

  /** Trống: máy chủ chưa có khóa bản đồ. */
  Optional<String> providerName() {
    return properties.ready() ? Optional.of(provider.name()) : Optional.empty();
  }

  List<Suggestion> search(UUID storeId, String text, String region) {
    return call(storeId, () -> provider.search(within(region, text)));
  }

  Optional<Place> locate(UUID storeId, String placeId) {
    return call(storeId, () -> provider.locate(placeId));
  }

  /** Trống: không có đường tới. */
  Optional<Integer> distance(UUID storeId, Place from, Place to) {
    return call(
        storeId,
        () -> {
          var metres = provider.distance(from, to);
          if (metres.isPresent()
              && (metres.get() < 0 || metres.get() + SNAP_METRES < from.straightTo(to))) {
            throw new MapUnavailableException("quãng đường vô lý");
          }
          return metres;
        });
  }

  /** Bản đồ không ưu tiên nơi gần cửa hàng, nên phải nói rõ đang tìm ở tỉnh, thành nào. */
  static String within(String region, String text) {
    var name = REGION_KIND.matcher(region).replaceFirst("").toLowerCase(Locale.ROOT);
    boolean named =
        name.isBlank()
            || NAMES_REGION.matcher(text).find()
            || text.toLowerCase(Locale.ROOT).contains(name);
    return named ? text : text + ", " + region;
  }

  private <T> T call(UUID storeId, Supplier<T> question) {
    if (TransactionSynchronizationManager.isActualTransactionActive()) {
      throw new IllegalStateException("Không được gọi bản đồ khi transaction đang mở");
    }
    if (!properties.ready() || guard.paused()) {
      throw new MapUnavailableException("chưa có khóa hoặc đang ngưng");
    }
    if (!reserve(storeId) || !guard.take()) {
      log.warn("Hết lượt hỏi bản đồ hôm nay: cửa hàng {}", storeId);
      throw new MapUnavailableException("hết lượt");
    }
    try {
      var answer = question.get();
      guard.answered();
      return answer;
    } catch (MapUnavailableException e) {
      guard.failed();
      log.warn("Bản đồ không trả lời được: {}", e.getMessage());
      throw e;
    }
  }

  private boolean reserve(UUID storeId) {
    return Boolean.TRUE.equals(
        transaction.execute(s ->
            shops.addMapCall(
                    storeId,
                    LocalDate.ofInstant(Instant.now(), WebShop.ZONE),
                    settings.at(storeId).count(Setting.WEB_MAP_CALLS))
                > 0));
  }
}
