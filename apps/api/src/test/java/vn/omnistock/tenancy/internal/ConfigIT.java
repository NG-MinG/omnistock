package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.ShopIT;
import vn.omnistock.tenancy.ConfigKey;

/** Đổi từng phần cấu hình qua đúng đường lưu của nó. */
abstract class ConfigIT extends ShopIT {
  static final String SETTINGS = "/api/v1/settings";

  /** Đường lưu, và nội dung làm phần đó khác mặc định. */
  record Edit(String path, String body) {}

  Map<ConfigKey, Edit> edits(UUID store) {
    var at = "/api/v1/stores/" + store;
    var edits = new LinkedHashMap<ConfigKey, Edit>();
    edits.put(ConfigKey.LEVELS, new Edit(SETTINGS, level(store, "EXPIRY_SOON", 14)));
    edits.put(ConfigKey.DAY_CLOSE, new Edit("/api/v1/day-close", "{\"hour\": 6}"));
    edits.put(ConfigKey.REASONS, new Edit("/api/v1/reasons/CANCEL", reasons("Khách về sớm")));
    edits.put(ConfigKey.SERVICE_CHARGE, new Edit(at + "/service-charge", "{\"percent\": 5}"));
    edits.put(ConfigKey.DISCOUNT_LIMITS, new Edit(at + "/discount-policy", limits(10, 30)));
    edits.put(ConfigKey.CASH_ROUNDING, new Edit(at + "/cash-rounding", "{\"unit\": 500}"));
    for (var key : ConfigKey.values()) {
      if (key.name().startsWith("PRINT_")) {
        var kind = key.name().substring("PRINT_".length());
        edits.put(key, new Edit(at + "/print-templates/" + kind, paper("A5", 0)));
      }
    }
    edits.put(ConfigKey.WEB_SHOP, new Edit(at + "/web-shop", webShop(true, 45, null)));
    return edits;
  }

  static String level(@Nullable UUID store, String name, @Nullable Object value) {
    return "{\"storeId\": %s, \"changes\": [{\"name\": \"%s\", \"value\": %s}]}"
        .formatted(store == null ? null : "\"" + store + "\"", name, value);
  }

  static String reasons(String label) {
    return "{\"labels\": [\"%s\"]}".formatted(label);
  }

  static String limits(int cashier, int manager) {
    return "{\"cashierPercent\": %d, \"managerPercent\": %d}".formatted(cashier, manager);
  }

  static String paper(String paper, int version) {
    return "{\"paper\": \"%s\", \"hidden\": [], \"version\": %d}".formatted(paper, version);
  }

  static String webShop(boolean accepting, int leadMinutes, @Nullable Integer version) {
    return """
    {"accepting": %b, "opensAt": 420, "closesAt": 1320, "pickup": true, "delivery": true,
     "leadMinutes": %d, "minTotal": 50000, "freeShipFrom": 300000, "checkStock": false,
     "booking": false, "feeBy": "ZONE", "place": null, "distanceFees": [],
     "zones": [{"id": "%s", "name": "Quận 1", "fee": 15000}],
     "freeShipWithinKm": null, "version": %d}\
    """
        .formatted(accepting, leadMinutes, new UUID(1, 1), version);
  }

  void edit(Edit edit) throws Exception {
    ok(put(edit.path()), shop.owner(), edit.body());
  }

  String at(UUID store, String path) throws Exception {
    return read("/api/v1/stores/" + store + path, shop.owner());
  }

  void addTable(UUID store, String name) throws Exception {
    ok(
        put("/api/v1/stores/" + store + "/tables/" + UUID.randomUUID()),
        shop.owner(),
        """
        {"area": "Tầng 1", "name": "%s", "position": 0, "active": true, "surcharge": 20000,
         "hourlyRate": 60000, "minuteStep": 15}\
        """
            .formatted(name));
  }

  /** Trang tính phí theo km từ trước, trên máy chủ nay không nối bản đồ. */
  void chargeByDistance(UUID store) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    update web_shop set fee_by = 'DISTANCE',
                      distance_fees = '[{"km": 3, "fee": 15000}]',
                      place = '{"label": "1 Lê Lợi", "region": "TP.HCM",
                        "latitude": 10776900, "longitude": 106700900}'
                    where store_id = ?\
                    """)
                .param(store)
                .update());
  }

  /** Mới nhất trước. */
  String history(String query) throws Exception {
    return read("/api/v1/config-versions?" + query, shop.owner());
  }

  UUID latest(ConfigKey part) throws Exception {
    return UUID.fromString(JsonPath.read(history("part=" + part), "$.versions[0].id"));
  }

  long versions() {
    return inTenant(shop.id(), () -> count("config_version"));
  }

  long audited(String action) {
    return inTenant(shop.id(), () -> count("audit_log where action = '" + action + "'"));
  }

  static List<String> strings(String json, String path) {
    return JsonPath.read(json, path);
  }

  void sameAsBefore(String before, String after) {
    assertThat(after).isEqualTo(before);
  }
}
