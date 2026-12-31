package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC11 của docs/specs/CAT-2. */
class MenuIT extends ShopIT {
  UUID category;
  UUID size;
  UUID small;
  UUID large;
  UUID tea;
  UUID leaf;
  UUID milk;

  @BeforeEach
  void menu() throws Exception {
    category = UUID.randomUUID();
    size = UUID.randomUUID();
    small = UUID.randomUUID();
    large = UUID.randomUUID();
    tea = UUID.randomUUID();
    assertThat(owner(put("/api/v1/menu/categories/" + category), categoryJson("Trà", 0)))
        .isEqualTo(201);
    assertThat(owner(put(group()), sizeJson(0))).isEqualTo(201);
    leaf = addItem("Gói trà", 1_000);
    milk = addItem("Hộp sữa", 1_000);
    // Hai thứ bên trong nằm ở nhóm khác; nhóm đó đứng sau để nhóm đang thử luôn ở đầu.
    var parts = UUID.nameUUIDFromBytes(shop.id().toString().getBytes(StandardCharsets.UTF_8));
    assertThat(
            owner(
                put("/api/v1/menu/categories/" + parts),
                categoryJson("Hàng lẻ", 0).replace("\"position\": 0", "\"position\": 9")))
        .isEqualTo(200);
    assertThat(owner(put(item()), teaJson(30_000, 0))).isEqualTo(201);
  }

  @Test
  void storeMenuShowsWhatIsForSaleInOrder() throws Exception {
    var hidden = UUID.randomUUID();
    var first = UUID.randomUUID();
    owner(put("/api/v1/menu/items/" + first), itemJson("Trà đá", "0", -1, true, "[]", 0));
    owner(put("/api/v1/menu/items/" + hidden), itemJson("Món cũ", "9000", 0, false, "[]", 0));

    var menu = storeMenu(shop.store1());
    assertThat(JsonPath.<List<String>>read(menu, "$.categories[?(@.name == 'Trà')].items[*].name"))
        .containsExactly("Trà đá", "Trà sữa");
    assertThat(JsonPath.<List<String>>read(menu, "$.optionGroups[0].options[*].name"))
        .containsExactly("Nhỏ", "Lớn");
    assertThat(JsonPath.<Integer>read(menu, "$.optionGroups[0].options[1].price")).isEqualTo(5000);
    var full = body(get("/api/v1/menu"), shop.owner());
    assertThat(JsonPath.<List<String>>read(full, "$.items[*].name")).contains("Món cũ");
  }

  @Test
  void repeatingTheSameRequestChangesNothing() throws Exception {
    long audits = inTenant(shop.id(), () -> count("audit_log"));
    assertThat(owner(put(item()), teaJson(30_000, 0))).isEqualTo(200);
    assertThat(owner(put(group()), sizeJson(0))).isEqualTo(200);
    assertThat(owner(put("/api/v1/menu/categories/" + category), categoryJson("Trà", 0)))
        .isEqualTo(200);
    assertThat(inTenant(shop.id(), () -> count("audit_log"))).isEqualTo(audits);
    assertThat(inTenant(shop.id(), () -> count("menu_price_change where item_id = '" + tea + "'")))
        .isEqualTo(1);
  }

  @Test
  void staleEditsAreRejected() throws Exception {
    assertThat(owner(put(item()), teaJson(35_000, 0))).isEqualTo(200);
    assertThat(owner(put(item()), teaJson(20_000, 0))).isEqualTo(409);
    assertThat(owner(put(group()), sizeJson(9).replace("5000", "1"))).isEqualTo(409);
    assertThat(owner(put("/api/v1/menu/categories/" + category), categoryJson("X", 9)))
        .isEqualTo(409);
    assertThat(price(shop.store1())).isEqualTo(35_000);
  }

  @Test
  void onlyOneOfTwoOverlappingEditsWins() throws Exception {
    assertThat(
            overlap(
                "menu_item",
                tea,
                () -> owner(put(item()), teaJson(41_000, 0)),
                () -> owner(put(item()), teaJson(42_000, 0))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(inTenant(shop.id(), () -> count("menu_price_change where item_id = '" + tea + "'")))
        .isEqualTo(2);
  }

  @Test
  void storePriceOverridesSharedPriceAndHistoryIsKept() throws Exception {
    assertThat(owner(put(storePrice(shop.store1())), "{\"price\": 45000}")).isEqualTo(204);
    assertThat(owner(put(storePrice(shop.store1())), "{\"price\": 45000}")).isEqualTo(204);
    assertThat(price(shop.store1())).isEqualTo(45_000);
    assertThat(price(shop.store2())).isEqualTo(30_000);

    owner(put(item()), teaJson(32_000, 0));
    assertThat(price(shop.store1())).isEqualTo(45_000);
    assertThat(price(shop.store2())).isEqualTo(32_000);

    assertThat(owner(put(storePrice(shop.store1())), "{\"price\": null}")).isEqualTo(204);
    assertThat(price(shop.store1())).isEqualTo(32_000);

    var history = body(get(item() + "/prices"), shop.owner());
    assertThat(JsonPath.<List<Integer>>read(history, "$[*].price"))
        .containsExactly(null, 32_000, 45_000, 30_000);
    assertThat(JsonPath.<List<String>>read(history, "$[*].changedBy"))
        .containsOnly(shop.owner().toString());
    assertThat(owner(get("/api/v1/menu/items/" + UUID.randomUUID() + "/prices"), null))
        .isEqualTo(404);
  }

  @Test
  void soldOutIsPerStoreAndLoggedOnce() throws Exception {
    long audits = inTenant(shop.id(), () -> count("audit_log"));
    var keeper = member("CASHIER", shop.store1());
    var path = "/api/v1/stores/" + shop.store1() + "/menu/items/" + tea + "/sold-out";
    assertThat(status(put(path), keeper, "{\"soldOut\": true}")).isEqualTo(204);
    assertThat(status(put(path), keeper, "{\"soldOut\": true}")).isEqualTo(204);
    assertThat(soldOut(shop.store1())).isTrue();
    assertThat(soldOut(shop.store2())).isFalse();
    assertThat(inTenant(shop.id(), () -> count("audit_log"))).isEqualTo(audits + 1);
    assertThat(status(put(path), keeper, "{\"soldOut\": false}")).isEqualTo(204);
    assertThat(soldOut(shop.store1())).isFalse();
    assertThat(status(put(path), keeper, "{}")).isEqualTo(400);
  }

  @Test
  void itemIsSoldOutWhenARequiredGroupCannotBeFilled() throws Exception {
    setOptionSoldOut(small, true);
    assertThat(soldOut(shop.store1())).isFalse();
    setOptionSoldOut(large, true);
    assertThat(soldOut(shop.store1())).isTrue();
    assertThat(soldOut(shop.store2())).isFalse();
    setOptionSoldOut(small, false);
    assertThat(soldOut(shop.store1())).isFalse();
  }

  @Test
  void rolesAndStoresAreEnforced() throws Exception {
    var branchManager = member("MANAGER", shop.store1());
    var allManager = member("MANAGER", shop.store1(), shop.store2());
    var cashier = member("CASHIER", shop.store1());
    var waiter = member("SELLER", shop.store1());

    for (var person : List.of(branchManager, cashier, waiter)) {
      assertThat(status(put(item()), person, teaJson(1, 0))).isEqualTo(403);
      assertThat(status(put(group()), person, sizeJson(0))).isEqualTo(403);
      assertThat(status(put("/api/v1/menu/categories/" + category), person, categoryJson("X", 0)))
          .isEqualTo(403);
      assertThat(status(get("/api/v1/menu"), person, null)).isEqualTo(403);
      assertThat(status(get(item() + "/prices"), person, null)).isEqualTo(403);
    }
    assertThat(status(put(item()), allManager, teaJson(31_000, 0))).isEqualTo(200);

    assertThat(status(put(storePrice(shop.store1())), branchManager, "{\"price\": 1}"))
        .isEqualTo(204);
    assertThat(status(put(storePrice(shop.store2())), branchManager, "{\"price\": 1}"))
        .isEqualTo(404);
    assertThat(status(put(storePrice(shop.store1())), cashier, "{\"price\": 1}")).isEqualTo(403);

    var soldOut = "/api/v1/stores/%s/menu/items/" + tea + "/sold-out";
    assertThat(status(put(soldOut.formatted(shop.store1())), waiter, "{\"soldOut\": true}"))
        .isEqualTo(403);
    assertThat(status(put(soldOut.formatted(shop.store2())), cashier, "{\"soldOut\": true}"))
        .isEqualTo(404);
    assertThat(status(get("/api/v1/stores/" + shop.store1() + "/menu"), waiter, null))
        .isEqualTo(200);
    assertThat(status(get("/api/v1/stores/" + shop.store2() + "/menu"), waiter, null))
        .isEqualTo(404);
    // Chủ cửa hàng vào được mọi cửa hàng, nhưng cửa hàng không có thật vẫn là 404.
    assertThat(owner(get("/api/v1/stores/" + UUID.randomUUID() + "/menu"), null)).isEqualTo(404);
  }

  @Test
  void otherTenantsCannotSeeOrReferenceTheMenu() throws Exception {
    var victim = shop;
    shop = openShop();
    assertThat(body(get("/api/v1/menu"), shop.owner())).doesNotContain("Trà sữa");
    assertThat(owner(get(item() + "/prices"), null)).isEqualTo(404);
    assertThat(owner(get("/api/v1/stores/" + victim.store1() + "/menu"), null)).isEqualTo(404);
    assertThat(owner(put(storePrice(shop.store1())), "{\"price\": 1}")).isEqualTo(404);
    assertThat(
            owner(
                put("/api/v1/stores/" + shop.store1() + "/menu/options/" + small + "/sold-out"),
                "{\"soldOut\": true}"))
        .isEqualTo(404);
    // Mặt hàng mới của tenant này trỏ sang nhóm mặt hàng, rồi nhóm tùy chọn của tenant kia.
    var mine = "/api/v1/menu/items/" + UUID.randomUUID();
    assertThat(owner(put(mine), itemJson("X", "1", 0, true, "[]", 0))).isEqualTo(409);
    owner(put("/api/v1/menu/categories/" + category), categoryJson("Của tôi", 0));
    assertThat(owner(put(mine), itemJson("X", "1", 0, true, "[\"" + size + "\"]", 0)))
        .isEqualTo(409);
    assertThat(inTenant(shop.id(), () -> count("menu_item"))).isZero();
    shop = victim;
    assertThat(storeMenu(victim.store1())).contains("\"Trà\"").doesNotContain("Của tôi");
  }

  @Test
  void invalidMenusAreRejected() throws Exception {
    for (var price : List.of("-1", "45000.5", "null", "1000000001")) {
      assertThat(owner(put(item()), itemJson("Trà sữa", price, 0, true, "[]", 0)))
          .as(price)
          .isEqualTo(400);
      if (!price.equals("null")) {
        assertThat(owner(put(storePrice(shop.store1())), "{\"price\": " + price + "}"))
            .as(price)
            .isEqualTo(400);
      }
    }
    assertThat(owner(put(item()), teaJson(1, 0).replace("\"price\": 1,", ""))).isEqualTo(400);
    assertThat(owner(put(item()), itemJson(" ", "1", 0, true, "[]", 0))).isEqualTo(400);
    assertThat(
            owner(
                put(item()),
                itemJson("X", "1", 0, true, "[\"%s\", \"%s\"]".formatted(size, size), 0)))
        .isEqualTo(400);
    assertThat(owner(put(group()), groupJson(3, 3, 0))).isEqualTo(400);
    assertThat(owner(put(group()), groupJson(2, 1, 0))).isEqualTo(400);
    assertThat(owner(put(group()), sizeJson(0).replace(large.toString(), small.toString())))
        .isEqualTo(400);
    // Không được kéo tùy chọn của nhóm khác sang nhóm mới.
    assertThat(owner(put("/api/v1/menu/option-groups/" + UUID.randomUUID()), sizeJson(0)))
        .isEqualTo(409);
    assertThat(price(shop.store1())).isEqualTo(30_000);
  }

  @Test
  void priceHistoryCannotBeRewritten() {
    for (var sql :
        List.of("update menu_price_change set price = 1", "delete from menu_price_change")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void removedOptionStopsSellingButIsKept() throws Exception {
    var onlySmall =
        """
        {"name": "Cỡ", "minSelect": 1, "maxSelect": 1, "version": %d,
         "options": [{"id": "%s", "name": "Nhỏ", "price": 0}]}\
        """
            .formatted(0, small);
    assertThat(owner(put(group()), onlySmall)).isEqualTo(200);
    assertThat(storeMenu(shop.store1())).doesNotContain("Lớn");
    assertThat(inTenant(shop.id(), () -> count("menu_option"))).isEqualTo(2);
    assertThat(owner(put(group()), sizeJson(1))).isEqualTo(200);
    assertThat(storeMenu(shop.store1())).contains("Lớn");
  }

  @Test
  void optionGroupsCanBeReordered() throws Exception {
    var other = UUID.randomUUID();
    var topping =
        """
        {"name": "Topping", "minSelect": 0, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Trân châu", "price": 7000}]}\
        """
            .formatted(UUID.randomUUID());
    assertThat(owner(put("/api/v1/menu/option-groups/" + other), topping)).isEqualTo(201);
    var ids = "[\"%s\", \"%s\"]";
    owner(put(item()), itemJson("Trà sữa", "30000", 1, true, ids.formatted(size, other), 0));
    assertThat(
            owner(
                put(item()), itemJson("Trà sữa", "30000", 1, true, ids.formatted(other, size), 1)))
        .isEqualTo(200);
    assertThat(
            JsonPath.<List<String>>read(
                storeMenu(shop.store1()), "$.categories[0].items[0].optionGroupIds"))
        .containsExactly(other.toString(), size.toString());
  }

  /**
   * Chặn N+1: danh sách hàng 60 mặt hàng phải tốn đúng số câu lệnh của danh sách hàng 1 mặt hàng.
   */
  @Test
  void queriesDoNotGrowWithTheMenu() throws Exception {
    long before = statementsFor(() -> storeMenu(shop.store1()));
    for (int i = 0; i < 60; i++) {
      var group = UUID.randomUUID();
      var json =
          sizeJson(0)
              .replace(small.toString(), UUID.randomUUID().toString())
              .replace(large.toString(), UUID.randomUUID().toString());
      assertThat(owner(put("/api/v1/menu/option-groups/" + group), json)).isEqualTo(201);
      assertThat(
              owner(
                  put("/api/v1/menu/items/" + UUID.randomUUID()),
                  itemJson("Món " + i, "1000", 1, true, "[\"" + group + "\"]", 0)))
          .isEqualTo(201);
    }
    assertThat(statementsFor(() -> storeMenu(shop.store1()))).isEqualTo(before);
  }

  // Trợ giúp ----------------------------------------------------------------

  private String item() {
    return "/api/v1/menu/items/" + tea;
  }

  private String group() {
    return "/api/v1/menu/option-groups/" + size;
  }

  private String storePrice(UUID store) {
    return "/api/v1/stores/" + store + "/menu/items/" + tea + "/price";
  }

  private static String categoryJson(String name, int version) {
    return "{\"name\": \"%s\", \"position\": 0, \"active\": true, \"version\": %d}"
        .formatted(name, version);
  }

  private String sizeJson(int version) {
    return groupJson(1, 1, version);
  }

  private String groupJson(int min, int max, int version) {
    return """
    {"name": "Cỡ", "minSelect": %d, "maxSelect": %d, "version": %d, "options": [
      {"id": "%s", "name": "Nhỏ", "price": 0}, {"id": "%s", "name": "Lớn", "price": 5000}]}\
    """
        .formatted(min, max, version, small, large);
  }

  private String teaJson(long price, int version) {
    return itemJson("Trà sữa", "" + price, 1, true, "[\"" + size + "\"]", version);
  }

  private String itemJson(
      String name, String price, int position, boolean active, String groups, int version) {
    return """
    {"categoryId": "%s", "name": "%s", "price": %s, "position": %d, "active": %b,
     "optionGroupIds": %s, "version": %d, %s}\
    """
        .formatted(category, name, price, position, active, groups, version, soldAs(groups));
  }

  /** Hàng có tồn kho riêng thì không mang tùy chọn; tùy chọn chỉ gắn vào combo. */
  private String soldAs(String groups) {
    return groups.equals("[]")
        ? "\"goods\": {\"unit\": \"cái\", \"barcodes\": []}"
        : "\"parts\": [{\"itemId\": \"%s\", \"quantity\": 1}, {\"itemId\": \"%s\", \"quantity\": 1}]"
            .formatted(leaf, milk);
  }

  @Test
  void storeMenuTellsWhereThePriceAndTheSoldOutMarkComeFrom() throws Exception {
    var tea1 = "$.categories[0].items[0].";
    owner(
        put("/api/v1/stores/" + shop.store1() + "/menu/items/" + tea + "/price"),
        "{\"price\": 35000}");
    setOptionSoldOut(small, true);
    setOptionSoldOut(large, true);

    var menu = storeMenu(shop.store1());
    assertThat(JsonPath.<Integer>read(menu, tea1 + "price")).isEqualTo(35_000);
    assertThat(JsonPath.<Integer>read(menu, tea1 + "sharedPrice")).isEqualTo(30_000);
    assertThat(JsonPath.<Boolean>read(menu, tea1 + "hasStorePrice")).isTrue();
    assertThat(JsonPath.<Boolean>read(menu, tea1 + "soldOutByOptions")).isTrue();
    var other = storeMenu(shop.store2());
    assertThat(JsonPath.<Boolean>read(other, tea1 + "hasStorePrice")).isFalse();
    assertThat(JsonPath.<Boolean>read(other, tea1 + "soldOutByOptions")).isFalse();
  }

  /** docs/specs/TEN-9, AC12. Biến thể: GoodsIT. */
  @Test
  void theOwnerMayKeepPricesToThemselves() throws Exception {
    var manager = member("MANAGER", shop.store1(), shop.store2());
    setting("MANAGER_PRICES", 0);
    var refused = "409 PRICE_BY_OWNER";
    var channel = item() + "/channel-prices/SHOPEE";
    var newItem = "/api/v1/menu/items/" + UUID.randomUUID();
    assertThat(refusal(put(item()), manager, teaJson(1_000, 0))).isEqualTo(refused);
    assertThat(refusal(put(newItem), manager, teaJson(1_000, 0))).isEqualTo(refused);
    assertThat(refusal(put(storePrice(shop.store1())), manager, "{\"price\": 1000}"))
        .isEqualTo(refused);
    assertThat(refusal(put(channel), manager, "{\"price\": 1000}")).isEqualTo(refused);
    assertThat(refusal(put(group()), manager, sizeJson(0).replace("5000", "1"))).isEqualTo(refused);
    assertThat(price(shop.store1())).isEqualTo(30_000);

    var renamed = itemJson("Trà sữa mới", "30000", 1, true, "[\"" + size + "\"]", 0);
    ok(put(item()), manager, renamed);
    ok(put(group()), manager, sizeJson(0).replace("Nhỏ", "Bé"));
    assertThat(owner(put(storePrice(shop.store1())), "{\"price\": 40000}")).isEqualTo(204);
    assertThat(price(shop.store1())).isEqualTo(40_000);
  }

  @Test
  void fieldErrorsAreInVietnamese() throws Exception {
    var response = call(put(item()), shop.owner(), "{\"name\": \"\"}");
    assertThat(response.getStatus()).isEqualTo(400);
    var error = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(JsonPath.<List<String>>read(error, "$.errors[?(@.field == 'price')].message"))
        .containsExactly("Bắt buộc");
  }

  private void setOptionSoldOut(UUID option, boolean soldOut) throws Exception {
    var path = "/api/v1/stores/" + shop.store1() + "/menu/options/" + option + "/sold-out";
    assertThat(owner(put(path), "{\"soldOut\": " + soldOut + "}")).isEqualTo(204);
  }

  private long price(UUID store) throws Exception {
    return JsonPath.<Integer>read(storeMenu(store), "$.categories[0].items[0].price");
  }

  private boolean soldOut(UUID store) throws Exception {
    return JsonPath.<Boolean>read(storeMenu(store), "$.categories[0].items[0].soldOut");
  }

  private String storeMenu(UUID store) throws Exception {
    return body(get("/api/v1/stores/" + store + "/menu"), shop.owner());
  }

  private String body(MockHttpServletRequestBuilder request, UUID person) throws Exception {
    var response = call(request, person, null);
    assertThat(response.getStatus()).isEqualTo(200);
    return response.getContentAsString(StandardCharsets.UTF_8);
  }

  private int owner(MockHttpServletRequestBuilder request, String json) throws Exception {
    return status(request, shop.owner(), json);
  }
}
