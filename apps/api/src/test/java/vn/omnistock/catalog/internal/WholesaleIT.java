package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** docs/specs/CAT-10 và phần loại hàng của docs/specs/CAT-9. */
class WholesaleIT extends ShopIT {
  private static final String FROM_10 = "[{\"from\": 10, \"price\": 45000}]";

  UUID cashier;
  UUID category;
  UUID soap;

  @BeforeEach
  void soap() throws Exception {
    cashier = member("CASHIER", shop.store1());
    category = UUID.randomUUID();
    soap = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    ok(put(item(soap)), shop.owner(), goods("\"tiers\": " + FROM_10, null));
  }

  /** AC1. */
  @Test
  void theWholeLineTakesThePriceOfItsTier() throws Exception {
    assertThat(sell("DIRECT", line(soap, 9))).isEqualTo(450_000);
    assertThat(sell("DIRECT", line(soap, 10))).isEqualTo(450_000);
    assertThat(sell("ZALO", line(soap, 12))).isEqualTo(540_000);

    ok(
        put(item(soap)),
        shop.owner(),
        goods(
            "\"tiers\": [{\"from\": 10, \"price\": 45000}, {\"from\": 50, \"price\": 40000}]", 0));
    assertThat(sell("DIRECT", line(soap, 49))).isEqualTo(49 * 45_000);
    assertThat(sell("DIRECT", line(soap, 50))).isEqualTo(2_000_000);
    ok(put(item(soap)), shop.owner(), goods("\"tiers\": []", 1));
    assertThat(sell("DIRECT", line(soap, 50))).isEqualTo(2_500_000);
  }

  /** AC2. */
  @Test
  void sizesAndColoursOfOneProductCountTogether() throws Exception {
    var red = UUID.randomUUID();
    var blue = UUID.randomUUID();
    var product = "/api/v1/menu/products/" + UUID.randomUUID();
    var shirts =
        """
        {"categoryId": "%s", "name": "Áo", "position": 0, "active": true, "unit": "cái",
         "axes": ["Màu"], "tiers": [{"from": 6, "price": 90000}], "variants": [
           {"id": "%s", "values": ["Đỏ"], "price": 100000, "barcodes": [], "active": true},
           {"id": "%s", "values": ["Xanh"], "price": 80000, "barcodes": [], "active": true}]}\
        """
            .formatted(category, red, blue);
    ok(put(product), shop.owner(), shirts);
    ok(put(product), shop.owner(), shirts);
    assertThat(
            JsonPath.<Integer>read(
                read("/api/v1/menu", shop.owner()), "$.products[0].tiers[0].price"))
        .isEqualTo(90_000);
    // Xanh đang rẻ hơn giá sỉ thì giữ giá của nó.
    assertThat(sell("DIRECT", line(red, 3), line(blue, 3))).isEqualTo(3 * 90_000 + 3 * 80_000);
    assertThat(sell("DIRECT", line(red, 3), line(blue, 2))).isEqualTo(3 * 100_000 + 2 * 80_000);
  }

  /** AC3. */
  @Test
  void aCheaperPriceAlreadyRunningStays() throws Exception {
    ok(put(inStore("/menu/items/" + soap + "/price")), shop.owner(), "{\"price\": 44000}");
    assertThat(sell("DIRECT", line(soap, 10))).isEqualTo(440_000);
  }

  /** AC4. */
  @Test
  void marketplacesKeepTheirOwnPrice() throws Exception {
    assertThat(sell("SHOPEE", line(soap, 10))).isEqualTo(500_000);
  }

  /** AC5. */
  @Test
  void tiersThatMakeNoSenseAreRefused() throws Exception {
    for (var tiers :
        List.of(
            "[{\"from\": 10, \"price\": 50000}]",
            "[{\"from\": 1, \"price\": 45000}]",
            "[{\"from\": 100000, \"price\": 45000}]",
            "[{\"from\": 10, \"price\": 45000}, {\"from\": 10, \"price\": 44000}]",
            "[{\"from\": 10, \"price\": 45000}, {\"from\": 20, \"price\": 45000}]",
            "[{\"from\": 10}]",
            "[null]",
            Stream.iterate(2, n -> n < 8, n -> n + 1)
                .map(n -> "{\"from\": %d, \"price\": %d}".formatted(n, 40_000 - n))
                .collect(Collectors.joining(",", "[", "]")))) {
      assertThat(status(put(item(soap)), shop.owner(), goods("\"tiers\": " + tiers, 0)))
          .as(tiers)
          .isEqualTo(400);
    }
  }

  /** AC6. */
  @Test
  void changingTiersIsChangingAPrice() throws Exception {
    var manager = member("MANAGER", shop.store1(), shop.store2());
    setting("MANAGER_PRICES", 0);
    var other = goods("\"tiers\": [{\"from\": 10, \"price\": 1000}]", 0);
    assertThat(refusal(put(item(soap)), manager, other)).isEqualTo("409 PRICE_BY_OWNER");
    assertThat(sell("DIRECT", line(soap, 10))).isEqualTo(450_000);
  }

  /** CAT-9, AC2. */
  @Test
  void servicesHaveNoStockAndStayServices() throws Exception {
    var haircut = UUID.randomUUID();
    var service = "\"service\": true";
    assertThat(refusal(put(item(soap)), shop.owner(), goods(service, 0)))
        .isEqualTo("409 KIND_LOCKED");
    ok(put(item(haircut)), shop.owner(), goods(service, null));
    ok(put(item(haircut)), shop.owner(), goods(service, null));
    assertThat(refusal(put(item(haircut)), shop.owner(), goods("\"tiers\": []", 0)))
        .isEqualTo("409 KIND_LOCKED");
    assertThat(inTenant(shop.id(), () -> count("stock_item"))).isEqualTo(1);
    var ofService = "\"pack\": {\"itemId\": \"%s\", \"size\": 10}".formatted(haircut);
    assertThat(refusal(put(item(UUID.randomUUID())), shop.owner(), goods(ofService, null)))
        .isEqualTo("409 NOT_PACKABLE");
    var pack = "\"pack\": {\"itemId\": \"%s\", \"size\": 10}, %s".formatted(soap, service);
    assertThat(status(put(item(UUID.randomUUID())), shop.owner(), goods(pack, null)))
        .isEqualTo(400);
  }

  private long sell(String channel, String... lines) throws Exception {
    var id = UUID.randomUUID();
    var code = channel.equals("SHOPEE") ? ", \"channelCode\": \"SP-1\"" : "";
    var body =
        "{\"channel\": \"%s\"%s, \"lines\": [%s]}"
            .formatted(channel, code, String.join(",", lines));
    return number(ok(put(inStore("/counter-sales/" + id)), cashier, body), "$.total");
  }

  private String goods(String more, Integer version) {
    return """
    {"categoryId": "%s", "name": "Hàng %s", "price": 50000, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": [], %s}, "version": %s}\
    """
        .formatted(category, more.contains("service") ? "dịch vụ" : "xà phòng", more, version);
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }
}
