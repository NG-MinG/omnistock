package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC11 của docs/specs/CAT-1. */
class GoodsIT extends ShopIT {
  record Variant(UUID id, List<String> values, long price, List<String> codes, boolean active) {
    static Variant of(String color, String size, long price, String... codes) {
      return new Variant(UUID.randomUUID(), List.of(color, size), price, List.of(codes), true);
    }

    Variant with(String... newCodes) {
      return new Variant(id, values, price, List.of(newCodes), active);
    }

    Variant at(long newPrice) {
      return new Variant(id, values, newPrice, codes, active);
    }

    Variant off() {
      return new Variant(id, values, price, codes, false);
    }

    String json() {
      return """
      {"id": "%s", "values": %s, "price": %d, "barcodes": %s, "active": %s}\
      """
          .formatted(id, texts(values), price, texts(codes), active);
    }
  }

  UUID cashier;
  UUID waiter;
  UUID kitchen;
  UUID manager;
  UUID keeper;
  UUID category;
  UUID shirt;
  Variant redM;
  Variant redL;
  Variant blueM;
  Variant blueL;

  @BeforeEach
  void shirts() throws Exception {
    cashier = member("CASHIER", shop.store1());
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    manager = member("MANAGER", shop.store1());
    keeper = member("WAREHOUSE", shop.store1());
    category = addCategory();
    shirt = UUID.randomUUID();
    redM = Variant.of("Đỏ", "M", 150_000, "8931");
    redL = Variant.of("Đỏ", "L", 160_000, "8932", "SKU-L");
    blueM = Variant.of("Xanh", "M", 150_000);
    blueL = Variant.of("Xanh", "L", 160_000);
    assertThat(status(put(product(shirt)), shop.owner(), shirts(null, redM, redL, blueM, blueL)))
        .isEqualTo(201);
  }

  @Test
  void aProductBecomesOneSellableItemAndOneStockItemPerVariant() throws Exception {
    var menu = read("/api/v1/menu", shop.owner());
    assertThat(JsonPath.<List<String>>read(menu, "$.items[*].name"))
        .containsExactlyInAnyOrder(
            "Áo thun (Đỏ, M)", "Áo thun (Đỏ, L)", "Áo thun (Xanh, M)", "Áo thun (Xanh, L)");
    assertThat(JsonPath.<List<String>>read(menu, "$.products[0].variants[*].id"))
        .containsExactly(ids(redM, redL, blueM, blueL));
    assertThat(JsonPath.<List<String>>read(menu, "$.products[0].variants[1].barcodes"))
        .containsExactly("8932", "SKU-L");
    var store = read(inStore("/menu"), waiter);
    assertThat(JsonPath.<List<String>>read(store, "$.products[0].variants[*].itemId"))
        .containsExactly(ids(redM, redL, blueM, blueL));
    assertThat(JsonPath.<List<String>>read(read(inStore("/stock"), manager), "$[*].name"))
        .contains("Áo thun (Đỏ, M)", "Áo thun (Xanh, L)")
        .hasSize(4);

    long audits = rows("audit_log");
    assertThat(status(put(product(shirt)), shop.owner(), shirts(null, redM, redL, blueM, blueL)))
        .isEqualTo(200);
    assertThat(rows("audit_log")).isEqualTo(audits);
    assertThat(rows("menu_price_change")).isEqualTo(4);
  }

  /** AC17 của docs/specs/CHN-0. */
  @Test
  void aNewVariantIsNotSoldWhereNoneOfTheOthersAre() throws Exception {
    var all = Stream.of(redM, redL, blueM, blueL).map(v -> v.id().toString()).toList();
    var off = "{\"itemIds\": %s, \"channels\": [\"%s\"], \"listed\": false}";
    ok(put("/api/v1/menu/channel-listings"), shop.owner(), off.formatted(texts(all), "SHOPEE"));
    ok(
        put("/api/v1/menu/channel-listings"),
        shop.owner(),
        off.formatted(texts(all.subList(0, 3)), "LAZADA"));
    var redS = Variant.of("Đỏ", "S", 150_000);
    ok(put(product(shirt)), shop.owner(), shirts(0, redM, redL, blueM, blueL, redS));
    assertThat(
            JsonPath.<List<String>>read(
                read(inStore("/menu"), manager),
                "$.categories[*].items[?(@.id == '" + redS.id() + "')].notSoldOn[*]"))
        .containsExactly("SHOPEE");
  }

  @Test
  void aBarcodeBelongsToOneThing() throws Exception {
    var beer = UUID.randomUUID();
    var refused =
        call(put(item(beer)), shop.owner(), goods("Bia", "lon", 20_000, null, null, "8931"));
    assertThat(refused.getStatus()).isEqualTo(409);
    assertThat(refused.getContentAsString(StandardCharsets.UTF_8))
        .contains("BARCODE_TAKEN", "Áo thun (Đỏ, M)");
    assertThat(status(get(item(beer) + "/prices"), shop.owner(), null)).isEqualTo(404);

    // Đổi chéo trong một lần lưu.
    ok(
        put(product(shirt)),
        shop.owner(),
        shirts(0, redM.with("8932"), redL.with("8931"), blueM, blueL));
    assertThat(codes(redM)).containsExactly("8932");
    // Ngừng bán vẫn giữ mã.
    ok(
        put(product(shirt)),
        shop.owner(),
        shirts(1, redM.with("8932").off(), redL.with("8931"), blueM, blueL));
    assertThat(
            refusal(put(item(beer)), shop.owner(), goods("Bia", "lon", 20_000, null, null, "8932")))
        .isEqualTo("409 BARCODE_TAKEN");
  }

  @Test
  void twoPeopleClaimingOneBarcodeAtOnceLeaveOneWinner() throws Exception {
    assertThat(
            overlap(
                "menu_category",
                category,
                () ->
                    status(
                        put(item(UUID.randomUUID())),
                        shop.owner(),
                        goods("Bia", "lon", 20_000, null, null, "7777")),
                () ->
                    status(
                        put(item(UUID.randomUUID())),
                        shop.owner(),
                        goods("Nước", "chai", 10_000, null, null, "7777"))))
        .containsExactlyInAnyOrder(201, 409);
    assertThat(rows("menu_barcode where code = '7777'")).isEqualTo(1);
    // Cả hai đã ghi xong rồi mới chờ nhau: phải ra câu trả lời rõ, không phải khóa chéo.
    assertThat(
            overlapAtAudit(
                () ->
                    saved(
                        put(item(UUID.randomUUID())),
                        shop.owner(),
                        goods("Khăn", "cái", 20_000, null, null, "8888")),
                () ->
                    saved(
                        put(product(shirt)),
                        shop.owner(),
                        shirts(0, redM.with("8888"), redL, blueM, blueL))))
        .containsExactlyInAnyOrder("saved", "BARCODE_TAKEN");
  }

  private String saved(MockHttpServletRequestBuilder request, UUID person, String json)
      throws Exception {
    var response = call(request, person, json);
    return response.getStatus() < 300
        ? "saved"
        : JsonPath.read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }

  @Test
  void malformedProductsAreRefused() throws Exception {
    for (var bad :
        List.of(
            shirts(0, redM, Variant.of("đỏ ", "m", 1)),
            shirts(0, redM, Variant.of("Đen", "M", 1, "8931")),
            shirts(0, redM, Variant.of("Đen", "M", 1, "có dấu")),
            shirts(0, redM, Variant.of("Đen", "M", 1, "12")),
            shirts(0, new Variant(UUID.randomUUID(), List.of("Đỏ"), 1, List.of(), true)),
            shirts(0),
            shirts(0, redM, redM.with()))) {
      assertThat(status(put(product(shirt)), shop.owner(), bad)).as(bad).isEqualTo(400);
    }
    assertThat(refusal(put(product(shirt)), shop.owner(), shirts(0, redM, redL, blueM)))
        .isEqualTo("409 VARIANT_MISSING");
    assertThat(refusal(put(product(UUID.randomUUID())), shop.owner(), shirts(null, redM)))
        .isEqualTo("409 VARIANT_REUSED");
  }

  @Test
  void variantsAreEditedOnlyThroughTheirProduct() throws Exception {
    assertThat(
            refusal(
                put("/api/v1/menu/items/" + redM.id()),
                shop.owner(),
                goods("Áo thun (Đỏ, M)", "cái", 1_000, null, 0, "8931")))
        .isEqualTo("409 PART_OF_PRODUCT");
    ok(put(product(shirt)), shop.owner(), shirts(0, redM.at(170_000), redL, blueM, blueL));
    assertThat(
            refusal(put(product(shirt)), shop.owner(), shirts(0, redM.at(1), redL, blueM, blueL)))
        .isEqualTo("409 EDIT_CONFLICT");
    var history = read("/api/v1/menu/items/" + redM.id() + "/prices", shop.owner());
    assertThat(JsonPath.<List<Integer>>read(history, "$[*].price"))
        .containsExactly(170_000, 150_000);
    assertThat(rows("menu_price_change")).isEqualTo(5);
    assertThat(
            refusal(
                put(product(shirt)),
                shop.owner(),
                shirts(1, redM.at(170_000), redL, blueM, blueL).replace("\"cái\"", "\"chiếc\"")))
        .isEqualTo("409 UNIT_LOCKED");
  }

  @Test
  void switchedOffVariantsAndProductsStopSelling() throws Exception {
    ok(put(product(shirt)), shop.owner(), shirts(0, redM, redL.off(), blueM, blueL));
    var store = read(inStore("/menu"), waiter);
    assertThat(JsonPath.<List<String>>read(store, "$.products[0].variants[*].itemId"))
        .containsExactly(ids(redM, blueM, blueL));
    assertThat(JsonPath.<List<String>>read(store, "$..items[*].id")).hasSize(3);

    var hidden = shirts(1, redM, redL.off(), blueM, blueL).replaceFirst("true", "false");
    ok(put(product(shirt)), shop.owner(), hidden);
    store = read(inStore("/menu"), waiter);
    assertThat(JsonPath.<List<String>>read(store, "$..items[*].id")).isEmpty();
    assertThat(JsonPath.<List<Object>>read(store, "$.products")).isEmpty();
    // Từng biến thể vẫn nhớ đang bán hay không, để bật lại là như cũ.
    assertThat(
            JsonPath.<List<Boolean>>read(
                read("/api/v1/menu", shop.owner()), "$.products[0].variants[*].active"))
        .containsExactly(true, false, true, true);
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, lines(redM.id(), 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  @Test
  void aCaseTakesItsCansFromStock() throws Exception {
    var can = addGoods("Bia", "lon", 20_000, null, "111");
    var box = addGoods("Bia thùng", "thùng", 450_000, pack(can, 24), "222");
    openShift();
    ok(
        put(sale(UUID.randomUUID())),
        cashier,
        "{\"lines\": [%s, %s]}".formatted(line(box, 1), line(can, 2)));
    assertThat(onHand(can)).isEqualTo(-26);

    assertThat(
            refusal(
                put(item(UUID.randomUUID())),
                shop.owner(),
                goods("Kiện", "kiện", 1, pack(box, 10), null)))
        .isEqualTo("409 NOT_PACKABLE");
    var pho = addItem("Phở", 50_000);
    assertThat(
            refusal(
                put(item(UUID.randomUUID())),
                shop.owner(),
                goods("Kiện", "kiện", 1, pack(pho, 10), null)))
        .isEqualTo("409 NOT_PACKABLE");
    assertThat(
            refusal(
                put(item(box)),
                shop.owner(),
                goods("Bia thùng", "thùng", 450_000, pack(can, 12), 0, "222")))
        .isEqualTo("409 PACK_LOCKED");

    var codes = read(inStore("/stock-barcodes"), keeper);
    assertThat(JsonPath.<List<Integer>>read(codes, "$[?(@.code=='222')].quantity"))
        .containsExactly(24);
    assertThat(JsonPath.<List<String>>read(codes, "$[?(@.code=='222')].stockItemId"))
        .containsExactly(can.toString());
    assertThat(codes).doesNotContain("rice");
  }

  @Test
  void goodsAtATableSkipTheKitchenAndGoBackWhenCancelled() throws Exception {
    var can = addGoods("Bia", "lon", 20_000, null);
    var order = openTable();
    var sent = ok(put(round(order)), waiter, lines(can, 3));
    assertThat(JsonPath.<String>read(sent, "$.lines[0].status")).isEqualTo("READY");
    assertThat(JsonPath.<Boolean>read(sent, "$.lines[0].goods")).isTrue();
    assertThat(JsonPath.<List<Object>>read(read(inStore("/kitchen"), kitchen), "$")).isEmpty();

    var line = JsonPath.<String>read(sent, "$.lines[0].id");
    var request = askToCancel(line, 1);
    var pending = read(inStore("/cancel-requests"), kitchen);
    assertThat(JsonPath.<Boolean>read(pending, "$[0].canDecide")).isFalse();
    assertThat(refusal(put(decision(request)), kitchen, "{\"approve\": true}"))
        .isEqualTo("409 NEEDS_MANAGER");
    ok(put(decision(request)), manager, "{\"approve\": true}");
    assertThat(onHand(can)).isEqualTo(-2);
    assertThat(rows("stock_entry where kind = 'WRITTEN_OFF'")).isZero();
    assertThat(rows("order_line where wasted")).isZero();

    // Đã đưa cho khách rồi mới hủy thì coi như đã dùng.
    var rest =
        JsonPath.<List<String>>read(
                read(inStore("/orders/" + order), waiter), "$.lines[?(@.status=='READY')].id")
            .getFirst();
    ok(put(inStore("/order-lines/" + rest + "/status")), waiter, "{\"status\": \"SERVED\"}");
    ok(put(decision(askToCancel(rest, 2))), manager, "{\"approve\": true}");
    assertThat(onHand(can)).isEqualTo(-2);
    assertThat(rows("stock_entry where kind = 'WRITTEN_OFF'")).isEqualTo(1);
  }

  @Test
  void aCounterSaleIsMadePaidAndHandedOverOnce() throws Exception {
    openShift();
    var id = UUID.randomUUID();
    var made = ok(put(sale(id)), cashier, lines(redM.id(), 2));
    assertThat(JsonPath.<String>read(made, "$.label")).isEqualTo("Quầy 1");
    assertThat(JsonPath.<String>read(made, "$.kind")).isEqualTo("COUNTER");
    ok(put(sale(id)), cashier, lines(redM.id(), 2));
    assertThat(refusal(put(sale(id)), cashier, lines(redM.id(), 3))).isEqualTo("409 ROUND_REUSED");
    assertThat(refusal(put(sale(id) + "/handed-over"), cashier, null))
        .isEqualTo("409 NOT_FULLY_PAID");
    var payment = inStore("/orders/" + id + "/payments/" + UUID.randomUUID());
    for (int i = 0; i < 2; i++) {
      ok(put(payment), cashier, "{\"amount\": 300000, \"tendered\": 500000}");
    }
    for (int i = 0; i < 2; i++) {
      assertThat(
              JsonPath.<String>read(ok(put(sale(id) + "/handed-over"), cashier, null), "$.status"))
          .isEqualTo("COMPLETED");
    }
    assertThat(onHand(redM.id())).isEqualTo(-2);
    assertThat(rows("payment")).isEqualTo(1);
    assertThat(status(put(inStore("/takeaways/" + id + "/handed-over")), waiter, null))
        .isEqualTo(404);
  }

  @Test
  void cookedDishesAreNotSoldAtTheCounter() throws Exception {
    var pho = addItem("Phở", 50_000);
    var both = "{\"lines\": [%s, %s]}".formatted(line(redM.id(), 1), line(pho, 1));
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, both)).isEqualTo("409 NEEDS_KITCHEN");
    assertThat(rows("sales_order")).isZero();
    assertThat(rows("stock_entry")).isZero();

    var id = UUID.randomUUID();
    ok(put(sale(id)), cashier, lines(redM.id(), 1));
    assertThat(refusal(put(round(id)), cashier, lines(pho, 1))).isEqualTo("409 NEEDS_KITCHEN");
  }

  @Test
  void stockNamesFollowTheProductAndNeverCollide() throws Exception {
    ok(
        put(product(shirt)),
        shop.owner(),
        shirts(0, redM, redL, blueM, blueL).replace("Áo thun", "Áo polo"));
    assertThat(JsonPath.<List<String>>read(read(inStore("/stock"), manager), "$[*].name"))
        .contains("Áo polo (Đỏ, M)")
        .doesNotContain("Áo thun (Đỏ, M)");

    ok(
        put("/api/v1/stock-items/" + UUID.randomUUID()),
        shop.owner(),
        "{\"name\": \"Đường\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    assertThat(
            refusal(
                put(item(UUID.randomUUID())),
                shop.owner(),
                goods("đường", "gói", 15_000, null, null, "333")))
        .isEqualTo("409 NAME_TAKEN");
    assertThat(rows("menu_item")).isEqualTo(4);
    assertThat(rows("menu_barcode where code = '333'")).isZero();
  }

  @Test
  void aDishThatAlreadyHasARecipeKeepsItWhenItBecomesGoods() throws Exception {
    var stock = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + stock),
        shop.owner(),
        "{\"name\": \"Bia lon\", \"unit\": \"lon\", \"lowAt\": 0, \"active\": true}");
    var beer = addItem("Bia", 20_000);
    ok(
        put("/api/v1/recipes/" + beer),
        shop.owner(),
        "{\"target\": \"ITEM\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 1}]}"
            .formatted(stock));
    ok(put(item(beer)), shop.owner(), goods("Bia", "lon", 20_000, null, 0, "444"));
    ok(put(sale(UUID.randomUUID())), cashier, lines(beer, 3));
    assertThat(onHand(stock)).isEqualTo(-3);
    assertThat(rows("stock_item where name = 'Bia'")).isZero();

    var asDish = goods("Bia", "lon", 20_000, null, 1).replaceFirst("\"goods\": .*}, \"v", "\"v");
    assertThat(refusal(put(item(beer)), shop.owner(), asDish)).isEqualTo("409 GOODS_LOCKED");
  }

  @Test
  void onlyTheRightPeopleGetIn() throws Exception {
    var edited = shirts(0, redM.at(1), redL, blueM, blueL);
    for (var person : List.of(cashier, waiter, kitchen, keeper, manager)) {
      assertThat(status(put(product(shirt)), person, edited)).isEqualTo(403);
    }
    for (var person : List.of(cashier, waiter)) {
      assertThat(status(get(inStore("/stock-barcodes")), person, null)).isEqualTo(403);
    }
    for (var person : List.of(waiter, kitchen, keeper)) {
      assertThat(status(put(sale(UUID.randomUUID())), person, lines(redM.id(), 1))).isEqualTo(403);
    }
    var allStores = member("MANAGER", shop.store1(), shop.store2());
    setting("MANAGER_PRICES", 0);
    assertThat(refusal(put(product(shirt)), allStores, edited)).isEqualTo("409 PRICE_BY_OWNER");
    setting("MANAGER_PRICES", 1);
    ok(put(product(shirt)), allStores, edited);
  }

  @Test
  void otherShopsMayUseTheSameBarcodeAndSeeNothing() throws Exception {
    var first = shop;
    shop = openShop();
    category = addCategory();
    var own = Variant.of("Đỏ", "M", 1_000, "8931");
    // Cùng cả mã sản phẩm: khóa chính ghép theo quán nên đây là hàng khác, quán đầu không đổi gì.
    ok(put(product(shirt)), shop.owner(), shirts(null, own));
    assertThat(JsonPath.<List<Object>>read(read("/api/v1/menu", shop.owner()), "$.products"))
        .hasSize(1);
    assertThat(JsonPath.<List<Object>>read(read(inStore("/stock-barcodes"), shop.owner()), "$"))
        .hasSize(1);
    assertThat(
            status(get("/api/v1/stores/" + first.store1() + "/stock-barcodes"), shop.owner(), null))
        .isEqualTo(404);

    shop = first;
    assertThat(
            JsonPath.<List<Integer>>read(
                read("/api/v1/menu", shop.owner()), "$.products[0].variants[*].price"))
        .containsExactly(150_000, 160_000, 150_000, 160_000);
  }

  @Test
  void readingAndSavingDoNotQueryPerItem() throws Exception {
    long menu = statementsFor(() -> read("/api/v1/menu", shop.owner()));
    long store = statementsFor(() -> read(inStore("/menu"), waiter));
    long codes = statementsFor(() -> read(inStore("/stock-barcodes"), keeper));
    for (int p = 0; p < 3; p++) {
      var prefix = "P" + p + "-";
      var many =
          IntStream.range(0, 20)
              .mapToObj(i -> Variant.of("M" + i, "S", 1_000, prefix + i))
              .toArray(Variant[]::new);
      ok(
          put(product(UUID.randomUUID())),
          shop.owner(),
          shirts(null, many).replace("Áo thun", "Áo " + p));
    }
    assertThat(statementsFor(() -> read("/api/v1/menu", shop.owner()))).isEqualTo(menu);
    assertThat(statementsFor(() -> read(inStore("/menu"), waiter))).isEqualTo(store);
    assertThat(statementsFor(() -> read(inStore("/stock-barcodes"), keeper))).isEqualTo(codes);
  }

  private void openShift() throws Exception {
    var drawer = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        shop.owner(),
        "{\"name\": \"Quầy\", \"active\": true, \"version\": null}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private UUID openTable() throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"name\": \"Bàn 1\", \"area\": \"Trệt\", \"position\": 0, \"active\": true}");
    var opened =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            waiter,
            "{\"tableId\": \"%s\"}".formatted(table));
    return UUID.fromString(JsonPath.read(opened, "$.orderId"));
  }

  private UUID askToCancel(String line, int quantity) throws Exception {
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        waiter,
        "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity));
    return request;
  }

  private String decision(UUID request) {
    return inStore("/cancel-requests/" + request + "/decision");
  }

  private UUID addCategory() throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + id),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    return id;
  }

  private UUID addGoods(String name, String unit, long price, String pack, String... codes)
      throws Exception {
    var id = UUID.randomUUID();
    ok(put(item(id)), shop.owner(), goods(name, unit, price, pack, null, codes));
    return id;
  }

  private String goods(
      String name, String unit, long price, String pack, Integer version, String... codes) {
    return """
    {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "%s", "barcodes": %s, "pack": %s}, "version": %s}\
    """
        .formatted(category, name, price, unit, texts(List.of(codes)), pack, version);
  }

  private static String pack(UUID single, int size) {
    return "{\"itemId\": \"%s\", \"size\": %d}".formatted(single, size);
  }

  private String shirts(Integer version, Variant... variants) {
    return """
    {"categoryId": "%s", "name": "Áo thun", "position": 0, "active": true, "unit": "cái",
     "axes": ["Màu", "Cỡ"], "variants": [%s], "version": %s}\
    """
        .formatted(
            category,
            Stream.of(variants).map(Variant::json).collect(Collectors.joining(",")),
            version);
  }

  private static String texts(List<String> values) {
    return values.stream().map(v -> "\"" + v + "\"").collect(Collectors.joining(",", "[", "]"));
  }

  private static String[] ids(Variant... variants) {
    return Stream.of(variants).map(v -> v.id().toString()).toArray(String[]::new);
  }

  private List<String> codes(Variant variant) throws Exception {
    return JsonPath.<List<List<String>>>read(
            read("/api/v1/menu", shop.owner()),
            "$.products[0].variants[?(@.id=='%s')].barcodes".formatted(variant.id()))
        .getFirst();
  }

  private long onHand(UUID stockItem) throws Exception {
    return JsonPath.<List<Integer>>read(
            read(inStore("/stock"), manager), "$[?(@.id=='%s')].onHand".formatted(stockItem))
        .getFirst();
  }

  private long rows(String from) {
    return inTenant(shop.id(), () -> count(from));
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [" + line(item, quantity) + "]}";
  }

  private String round(UUID order) {
    return inStore("/orders/" + order + "/rounds/" + UUID.randomUUID());
  }

  private String sale(UUID id) {
    return inStore("/counter-sales/" + id);
  }

  private static String product(UUID id) {
    return "/api/v1/menu/products/" + id;
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }
}
