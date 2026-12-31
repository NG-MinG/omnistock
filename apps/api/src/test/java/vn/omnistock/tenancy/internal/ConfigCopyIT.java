package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;

/** docs/specs/TEN-17-chep-cau-hinh. */
class ConfigCopyIT extends ConfigIT {
  private static final List<ConfigKey> ALL =
      Stream.of(ConfigKey.values()).filter(ConfigKey::ofStore).toList();

  @Autowired private ConfigHistory recorder;

  private static String order(UUID from, List<UUID> stores, List<ConfigKey> parts) {
    return "{\"fromStoreId\": \"%s\", \"storeIds\": %s, \"parts\": %s}"
        .formatted(from, list(stores), list(parts));
  }

  private static String list(List<?> values) {
    return values.stream().map(v -> "\"" + v + "\"").collect(Collectors.joining(",", "[", "]"));
  }

  private String order(ConfigKey... parts) {
    return order(shop.store1(), List.of(shop.store2()), List.of(parts));
  }

  private String preview(String order) throws Exception {
    return ok(post("/api/v1/config-copies/preview"), shop.owner(), order);
  }

  private String seen(String order) throws Exception {
    return "{\"order\": %s, \"stamp\": \"%s\"}"
        .formatted(order, JsonPath.<String>read(preview(order), "$.stamp"));
  }

  private static String copy(UUID id) {
    return "/api/v1/config-copies/" + id;
  }

  private static String copy() {
    return copy(UUID.randomUUID());
  }

  private void setUpModel() throws Exception {
    for (var edit : edits(shop.store1()).values()) {
      edit(edit);
    }
    addTable(shop.store1(), "Bàn 1");
    addTable(shop.store1(), "Bàn 2");
  }

  /** Mọi thứ đọc được ở một cửa hàng, bỏ mã riêng của nó. */
  private String everything(UUID store) throws Exception {
    var all = new StringBuilder();
    for (var path : List.of("/service-charge", "/discount-policy", "/cash-rounding", "/rules")) {
      all.append(at(store, path));
    }
    all.append(
        JsonPath.<Object>read(at(store, "/print-templates"), "$[*]['paper','hidden','layout']"));
    all.append(
        JsonPath.<Object>read(
            at(store, "/tables"),
            "$[*]['area','name','position','surcharge','hourlyRate','minuteStep']"));
    all.append(
        JsonPath.<Object>read(
            at(store, "/web-shop"),
            "$.settings['opensAt','closesAt','pickup','delivery','leadMinutes','minTotal',"
                + "'freeShipFrom','zones','feeBy']"));
    return all.toString();
  }

  /** AC1, AC4, AC10. */
  @Test
  void bothStoresEndUpTheSame() throws Exception {
    setUpModel();
    assertThat(everything(shop.store2())).isNotEqualTo(everything(shop.store1()));
    var before = versions();
    ok(put(copy()), shop.owner(), seen(order(shop.store1(), List.of(shop.store2()), ALL)));
    assertThat(everything(shop.store2())).isEqualTo(everything(shop.store1()));
    var web = at(shop.store2(), "/web-shop");
    assertThat(JsonPath.<Boolean>read(web, "$.settings.accepting"))
        .as("tạo mới thì đang tắt")
        .isFalse();
    assertThat(JsonPath.<String>read(web, "$.code"))
        .isNotEqualTo(JsonPath.<String>read(at(shop.store1(), "/web-shop"), "$.code"));

    assertThat(audited("CONFIG_COPIED")).isEqualTo(1);
    assertThat(audited("SERVICE_CHARGE_CHANGED")).isEqualTo(2);
    assertThat(audited("TABLE_CREATED")).isEqualTo(4);
    assertThat(versions() - before).as("mỗi phần một bản, trừ bàn").isEqualTo(ALL.size() - 1);
    assertThat(strings(history("storeId=" + shop.store2()), "$.versions[*].cause"))
        .containsOnly("COPY");

    // Đã giống hết: chép nữa không thêm dòng nào.
    ok(put(copy()), shop.owner(), seen(order(shop.store1(), List.of(shop.store2()), ALL)));
    assertThat(audited("CONFIG_COPIED")).isEqualTo(1);
    assertThat(versions() - before).isEqualTo(ALL.size() - 1);
  }

  /** AC2. */
  @Test
  void levelsTheModelLeavesAloneAreLeftAloneThereToo() throws Exception {
    ok(put(SETTINGS), shop.owner(), level(shop.store2(), "EXPIRY_SOON", 14));
    ok(put(SETTINGS), shop.owner(), level(shop.store1(), "KITCHEN_UNDO", 9));
    ok(put(copy()), shop.owner(), seen(order(ConfigKey.LEVELS)));
    var stores = "$[?(@.stores.length() > 0)]";
    assertThat(strings(read(SETTINGS, shop.owner()), stores + ".name"))
        .containsExactly("KITCHEN_UNDO");
    assertThat(strings(read(SETTINGS, shop.owner()), stores + ".stores[*].storeId")).hasSize(2);
  }

  /** AC3. */
  @Test
  void tablesOnlyGoWhereThereAreNone() throws Exception {
    addTable(shop.store1(), "Bàn 1");
    var table = JsonPath.<String>read(at(shop.store1(), "/tables"), "$[0].id");
    ok(put(inStore("/tables/" + table + "/qr-code")), shop.owner(), "{}");
    ok(put(copy()), shop.owner(), seen(order(ConfigKey.TABLES)));
    var copied = at(shop.store2(), "/tables");
    assertThat(JsonPath.<String>read(copied, "$[0].id")).isNotEqualTo(table);
    assertThat(inTenant(shop.id(), () -> count("dining_table where qr_secret is not null")))
        .isEqualTo(1);

    var only = JsonPath.<String>read(copied, "$[0].id");
    ok(
        put("/api/v1/stores/" + shop.store2() + "/tables/" + only),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"Bàn cũ\", \"position\": 0, \"active\": false, \"version\": 0}");
    var order = order(ConfigKey.TABLES, ConfigKey.SERVICE_CHARGE);
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    assertThat(strings(preview(order), "$.stores[0].parts[?(@.part == 'TABLES')].problem"))
        .containsExactly("TABLES_EXIST");
    assertThat(refusal(put(copy()), shop.owner(), seen(order))).isEqualTo("409 TABLES_EXIST");
    assertThat(at(shop.store2(), "/service-charge")).contains("0");
  }

  /** AC4, AC5. */
  @Test
  void theWebShopKeepsItsOwnDoorAndPlace() throws Exception {
    ok(put(inStore("/web-shop")), shop.owner(), webShop(false, 45, null));
    var there = "/api/v1/stores/" + shop.store2() + "/web-shop";
    var before = ok(put(there), shop.owner(), webShop(true, 20, null));
    ok(put(copy()), shop.owner(), seen(order(ConfigKey.WEB_SHOP)));
    var after = read(there, shop.owner());
    assertThat(number(after, "$.settings.leadMinutes")).isEqualTo(45);
    assertThat(JsonPath.<Boolean>read(after, "$.settings.accepting")).isTrue();
    assertThat(JsonPath.<String>read(after, "$.code")).isEqualTo(JsonPath.read(before, "$.code"));

    chargeByDistance(shop.store1());
    assertThat(refusal(put(copy()), shop.owner(), seen(order(ConfigKey.WEB_SHOP))))
        .isEqualTo("409 STORE_PLACE_MISSING");
    sameAsBefore(after, read(there, shop.owner()));
  }

  /** AC6. */
  @Test
  void oneStoreThatCannotTakeItStopsThemAll() throws Exception {
    setUpModel();
    var third = UUID.randomUUID();
    var fourth = UUID.randomUUID();
    for (var store : List.of(third, fourth)) {
      ok(put("/api/v1/stores/" + store), shop.owner(), "{\"name\": \"CH " + store + "\"}");
    }
    addTable(fourth, "Bàn riêng");
    var before = versions();
    var charges = audited("SERVICE_CHARGE_CHANGED");
    var order = order(shop.store1(), List.of(shop.store2(), third, fourth), ALL);
    assertThat(refusal(put(copy()), shop.owner(), seen(order))).isEqualTo("409 TABLES_EXIST");
    assertThat(versions()).isEqualTo(before);
    assertThat(audited("SERVICE_CHARGE_CHANGED")).isEqualTo(charges);
    assertThat(audited("CONFIG_COPIED")).isZero();
    for (var store : List.of(shop.store2(), third)) {
      assertThat(at(store, "/tables")).isEqualTo("[]");
    }
  }

  /** AC7. */
  @Test
  void resendingNeverCopiesTwice() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    var id = UUID.randomUUID();
    var body = seen(order(ConfigKey.SERVICE_CHARGE));
    ok(put(copy(id)), shop.owner(), body);
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 9}");
    ok(put(copy(id)), shop.owner(), body);
    assertThat(at(shop.store2(), "/service-charge")).contains("5");
    assertThat(audited("CONFIG_COPIED")).isEqualTo(1);
    var other = seen(order(ConfigKey.SERVICE_CHARGE, ConfigKey.LEVELS));
    assertThat(refusal(put(copy(id)), shop.owner(), other)).isEqualTo("409 COPY_REUSED");
  }

  /** AC8. */
  @Test
  void aChangeOnEitherSideMeansLookingAgain() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    var order = order(ConfigKey.SERVICE_CHARGE);
    for (var store : List.of(shop.store1(), shop.store2())) {
      var body = seen(order);
      ok(put("/api/v1/stores/" + store + "/service-charge"), shop.owner(), "{\"percent\": 8}");
      assertThat(refusal(put(copy()), shop.owner(), body)).isEqualTo("409 CONFIG_CHANGED");
      ok(put("/api/v1/stores/" + store + "/service-charge"), shop.owner(), "{\"percent\": 3}");
    }
  }

  @Test
  void onlyOneOfTwoCopiesAtTheSameTimeWins() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    addTable(shop.store1(), "Bàn 1");
    var body = seen(order(ConfigKey.SERVICE_CHARGE, ConfigKey.TABLES));
    var sent = new ArrayList<Future<Integer>>();
    try (var pool = Executors.newFixedThreadPool(2)) {
      inTenant(
          shop.id(),
          () -> {
            recorder.lock(ConfigKey.TABLES, shop.store2());
            for (int i = 0; i < 2; i++) {
              sent.add(pool.submit(() -> status(put(copy()), shop.owner(), body)));
            }
            awaitBlockedSessions(2);
            return null;
          });
      assertThat(List.of(sent.get(0).get(), sent.get(1).get())).containsExactlyInAnyOrder(204, 409);
    }
    assertThat(audited("CONFIG_COPIED")).isEqualTo(1);
    assertThat(strings(at(shop.store2(), "/tables"), "$[*].name")).containsExactly("Bàn 1");
  }

  /** AC9. */
  @Test
  void onlyTheOwnerAndOnlyWithinTheShop() throws Exception {
    var order = order(ConfigKey.SERVICE_CHARGE);
    var body = seen(order);
    for (var role : List.of("MANAGER", "CASHIER")) {
      var person = member(role, shop.store1(), shop.store2());
      assertThat(status(post("/api/v1/config-copies/preview"), person, order)).isEqualTo(403);
      assertThat(status(put(copy()), person, body)).isEqualTo(403);
    }
    var mine = shop;
    var parts = List.of(ConfigKey.SERVICE_CHARGE);
    var theirs = openShop();
    for (var foreign :
        List.of(
            order(theirs.store1(), List.of(mine.store2()), parts),
            order(mine.store1(), List.of(mine.store2(), theirs.store1()), parts))) {
      assertThat(status(post("/api/v1/config-copies/preview"), shop.owner(), foreign))
          .isEqualTo(404);
      var sent = "{\"order\": %s, \"stamp\": \"x\"}".formatted(foreign);
      assertThat(status(put(copy()), shop.owner(), sent)).isEqualTo(404);
    }
    var many = IntStream.range(0, 11).mapToObj(i -> UUID.randomUUID()).toList();
    for (var wrong :
        List.of(
            order(mine.store1(), many, parts),
            order(mine.store1(), List.of(mine.store2(), mine.store1()), parts),
            order(mine.store1(), List.of(), parts),
            order(mine.store1(), List.of(mine.store2()), List.of()),
            order(mine.store1(), List.of(mine.store2()), List.of(ConfigKey.DAY_CLOSE)))) {
      assertThat(status(post("/api/v1/config-copies/preview"), shop.owner(), wrong))
          .as(wrong)
          .isEqualTo(400);
    }
  }

  /** AC11, AC12. */
  @Test
  void aCopiedPartGoesBackAloneAndTheRestOfTheStoreIsUntouched() throws Exception {
    setUpModel();
    addItem("Phở", 50_000);
    var there = "/api/v1/stores/" + shop.store2();
    ok(
        put(there + "/drawers/" + UUID.randomUUID()),
        shop.owner(),
        "{\"name\": \"Q2\", \"active\": true}");
    ok(put(there + "/service-charge"), shop.owner(), "{\"percent\": 3}");
    var menu = at(shop.store2(), "/menu");
    var drawers = at(shop.store2(), "/drawers");
    ok(put(copy()), shop.owner(), seen(order(shop.store1(), List.of(shop.store2()), ALL)));
    sameAsBefore(menu, at(shop.store2(), "/menu"));
    sameAsBefore(drawers, at(shop.store2(), "/drawers"));

    var copied = everything(shop.store2());
    var version =
        JsonPath.<String>read(
            history("part=SERVICE_CHARGE&storeId=" + shop.store2()), "$.versions[0].id");
    var stamp =
        JsonPath.<String>read(
            read("/api/v1/config-versions/" + version + "/difference", shop.owner()), "$.stamp");
    ok(
        put("/api/v1/config-restores/" + UUID.randomUUID()),
        shop.owner(),
        "{\"versionId\": \"%s\", \"stamp\": \"%s\", \"keep\": []}".formatted(version, stamp));
    assertThat(everything(shop.store2()))
        .isEqualTo(copied.replaceFirst("\"percent\":5", "\"percent\":3"));
  }

  /** AC13. */
  @Test
  void anOpenBillThereKeepsItsCharge() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    addTable(shop.store2(), "Bàn 1");
    var there = "/api/v1/stores/" + shop.store2();
    var table = JsonPath.<String>read(at(shop.store2(), "/tables"), "$[0].id");
    var opened =
        ok(
            put(there + "/sessions/" + UUID.randomUUID()),
            shop.owner(),
            "{\"tableId\": \"%s\"}".formatted(table));
    ok(put(copy()), shop.owner(), seen(order(ConfigKey.SERVICE_CHARGE)));
    var bill = read(there + "/orders/" + JsonPath.read(opened, "$.orderId"), shop.owner());
    assertThat(number(bill, "$.servicePercent")).isZero();
  }
}
