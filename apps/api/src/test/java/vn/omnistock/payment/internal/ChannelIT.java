package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** docs/specs/CHN-0. Áo bán tại quán 200.000, trên Shopee 250.000. */
class ChannelIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  UUID cashier;
  UUID manager;
  UUID item;
  UUID shift;

  @BeforeEach
  void openCounter() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    var category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    item = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + item),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Áo", "price": 200000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}}\
        """
            .formatted(category));
    price("SHOPEE", 250_000L);
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  @Test
  void theChannelSetsNameCodeAndPrice() throws Exception {
    var id = UUID.randomUUID();
    var made = ok(put(sale(id)), cashier, order("SHOPEE", "2412abc", null));
    ok(put(sale(id)), cashier, order("SHOPEE", "2412ABC", null));
    assertThat(JsonPath.<String>read(made, "$.label")).isEqualTo("Shopee 1 – 2412ABC");
    assertThat(JsonPath.<String>read(made, "$.channel")).isEqualTo("SHOPEE");
    assertThat(number(made, "$.total")).isEqualTo(250_000);
    assertThat(refusal(put(sale(id)), cashier, order("LAZADA", "2412ABC", null)))
        .isEqualTo("409 ORDER_REUSED");
    assertThat(refusal(put(sale(id)), cashier, order("SHOPEE", "2412ABD", null)))
        .isEqualTo("409 ORDER_REUSED");

    var chat = ok(put(sale(UUID.randomUUID())), cashier, order("ZALO", null, "Lan"));
    assertThat(JsonPath.<String>read(chat, "$.label")).isEqualTo("Zalo 2 – Lan");
    assertThat(number(chat, "$.total")).isEqualTo(200_000);
    var here = ok(put(sale(UUID.randomUUID())), cashier, order(null, null, null));
    assertThat(JsonPath.<String>read(here, "$.channel")).isEqualTo("DIRECT");
    assertThat(JsonPath.<String>read(here, "$.label")).isEqualTo("Quầy 3");
  }

  @Test
  void aCodeBelongsToOneLiveOrder() throws Exception {
    var first = shopee("AAA1", 1);
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, order("SHOPEE", "aaa1", null)))
        .isEqualTo("409 CHANNEL_CODE_USED");
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/counter-sales/" + UUID.randomUUID();
    assertThat(refusal(put(elsewhere), shop.owner(), order("SHOPEE", "AAA1", null)))
        .isEqualTo("409 CHANNEL_CODE_USED");
    ok(put(sale(UUID.randomUUID())), cashier, order("LAZADA", "AAA1", null));
    // App giao đồ ăn quay vòng mã ngắn, nên hai cửa hàng có thể trùng.
    ok(put(sale(UUID.randomUUID())), cashier, order("GRABFOOD", "GF-1", null));
    ok(
        put(elsewhere.replaceAll("[^/]+$", UUID.randomUUID().toString())),
        shop.owner(),
        order("GRABFOOD", "GF-1", null));
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, order("GRABFOOD", "GF-1", null)))
        .isEqualTo("409 CHANNEL_CODE_USED");

    var line = JsonPath.<String>read(view(first), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
    ok(put(sale(first) + "/handed-over"), cashier, null);
    assertThat(JsonPath.<String>read(view(first), "$.status")).isEqualTo("CANCELLED");
    shopee("AAA1", 1);
  }

  @Test
  void twoPeopleTypingOneCodeMakeOneOrder() throws Exception {
    shopee("SEED", 1);
    assertThat(
            overlap(
                "(select store_id as id from order_number) n",
                shop.store1(),
                () -> status(put(sale(UUID.randomUUID())), cashier, order("SHOPEE", "DUP1", null)),
                () -> status(put(sale(UUID.randomUUID())), manager, order("SHOPEE", "DUP1", null))))
        .containsExactlyInAnyOrder(200, 409);
  }

  @Test
  void onlyMarketplacesHaveCodes() throws Exception {
    for (var bad :
        List.of(
            order("SHOPEE", null, null),
            order("ZALO", "A123", null),
            order(null, "A123", null),
            order("SHOPEE", "a b c", null),
            order("AMAZON", "A123", null))) {
      assertThat(status(put(sale(UUID.randomUUID())), cashier, bad)).isEqualTo(400);
    }
  }

  @Test
  void theMarketplaceHoldsTheMoneyNotTheDrawer() throws Exception {
    var order = shopee("AAA1", 1);
    var id = UUID.randomUUID();
    ok(put(byChannel(order, id)), cashier, amount(250_000));
    ok(put(byChannel(order, id)), cashier, amount(250_000));
    assertThat(refusal(put(byChannel(order, id)), cashier, amount(1)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(refusal(put(byChannel(order, UUID.randomUUID())), cashier, amount(1)))
        .isEqualTo("409 OVERPAID");
    assertThat(refusal(put(byChannel(order, UUID.randomUUID())), manager, amount(1)))
        .isEqualTo("409 OVERPAID");
    ok(put(sale(order) + "/handed-over"), cashier, null);

    var direct = UUID.randomUUID();
    ok(put(sale(direct)), cashier, order(null, null, null));
    assertThat(refusal(put(byChannel(direct, UUID.randomUUID())), cashier, amount(200_000)))
        .isEqualTo("409 NOT_MARKETPLACE");
    var second = shopee("AAA2", 1);
    assertThat(refusal(put(byChannel(second, UUID.randomUUID())), manager, amount(250_000)))
        .isEqualTo("409 NO_OPEN_SHIFT");
    assertThat(
            refusal(
                put(inStore("/orders/" + second + "/credits/" + UUID.randomUUID())),
                cashier,
                "{\"customerId\": \"%s\", \"amount\": 1000}".formatted(UUID.randomUUID())))
        .isEqualTo("409 MARKETPLACE_NO_CREDIT");

    var result = ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 0}");
    assertThat(number(result, "$.result.byChannel")).isEqualTo(250_000);
    assertThat(number(result, "$.result.sales")).isZero();
    assertThat(number(result, "$.result.difference")).isZero();
    assertThat(owed()).isEqualTo(250_000);
  }

  @Test
  void aPayoutClosesItsOrdersAndTheRestIsTheFee() throws Exception {
    var first = sold("AAA1", 1);
    var second = sold("AAA2", 1);
    var third = sold("AAA3", 1);
    var id = UUID.randomUUID();
    assertThat(refusal(put(payout(id)), manager, paid(500_001, 450_000, first, second)))
        .isEqualTo("409 PAYOUT_CHANGED");
    var made = ok(put(payout(id)), manager, paid(500_000, 450_000, first, second));
    ok(put(payout(id)), manager, paid(500_000, 450_000, second, first));
    assertThat(number(made, "$.fee")).isEqualTo(50_000);
    assertThat(number(made, "$.orders")).isEqualTo(2);
    assertThat(refusal(put(payout(id)), manager, paid(500_000, 440_000, first, second)))
        .isEqualTo("409 PAYOUT_REUSED");
    assertThat(refusal(put(payout(id)), manager, paid(500_000, 450_000, first, third)))
        .isEqualTo("409 PAYOUT_REUSED");
    assertThat(
            refusal(put(payout(UUID.randomUUID())), manager, paid(500_000, 500_000, first, third)))
        .isEqualTo("409 PAYOUT_CHANGED");
    assertThat(owedOrders()).containsExactly(third.toString());
    assertThat(owed()).isEqualTo(250_000);
  }

  /** AC13. */
  @Test
  void ordersUnpaidLongerThanTheShopAllowsAreMarked() throws Exception {
    var old = sold("AAA1", 1);
    sold("AAA2", 1);
    recordedDaysAgo(old, 9);
    assertThat(late("/channel-accounts", "$[*].late")).containsExactly(false);
    setting("COURIER_LATE", 5); // mức của đơn vị giao hàng, không phải của sàn
    assertThat(late("/channel-accounts", "$[*].late")).containsExactly(false);
    setting("CHANNEL_LATE", 9);
    assertThat(late("/channel-accounts", "$[*].late")).containsExactly(true);
    assertThat(late("/channel-accounts/SHOPEE", "$.orders[*].late")).containsExactly(true, false);
    setting("CHANNEL_LATE", 10);
    assertThat(late("/channel-accounts/SHOPEE", "$.orders[*].late")).containsExactly(false, false);
  }

  private List<Boolean> late(String path, String where) throws Exception {
    return JsonPath.read(read(inStore(path), manager), where);
  }

  private void recordedDaysAgo(UUID order, int days) {
    asAdmin()
        .sql("update channel_entry set at = at - make_interval(days => ?) where order_id = ?")
        .params(days, order)
        .update();
  }

  @Test
  void twoManagersCannotSettleOneOrderTwice() throws Exception {
    var order = sold("AAA1", 1);
    assertThat(
            overlapAtAudit(
                () ->
                    status(put(payout(UUID.randomUUID())), manager, paid(250_000, 200_000, order)),
                () ->
                    status(
                        put(payout(UUID.randomUUID())),
                        shop.owner(),
                        paid(250_000, 200_000, order))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(accounts()).isEmpty();
  }

  @Test
  void aWrongPayoutIsReversedNotEdited() throws Exception {
    var order = sold("AAA1", 1);
    var id = UUID.randomUUID();
    ok(put(payout(id)), manager, paid(250_000, 240_000, order));
    var reason = "{\"reason\": \"Nhầm số\"}";
    ok(put(payout(id) + "/reversal"), manager, reason);
    ok(put(payout(id) + "/reversal"), manager, reason);
    assertThat(owed()).isEqualTo(250_000);
    var list = payouts();
    assertThat(JsonPath.<List<Object>>read(list, "$")).hasSize(1);
    assertThat(JsonPath.<String>read(list, "$[0].reversedFor")).isEqualTo("Nhầm số");
    var back =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select id from channel_payout where reverses is not null")
                    .query(UUID.class)
                    .single());
    assertThat(refusal(put(payout(back) + "/reversal"), manager, reason))
        .isEqualTo("409 IS_REVERSAL");
    ok(put(payout(UUID.randomUUID())), manager, paid(250_000, 200_000, order));
    assertThat(accounts()).isEmpty();
  }

  @Test
  void aReturnComesOffWhatTheMarketplaceOwes() throws Exception {
    var order = sold("AAA1", 2);
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    assertThat(
            refusal(
                put(inStore("/orders/" + order + "/returns/" + UUID.randomUUID())),
                cashier,
                giveBack(line, "[{\"itemId\": \"%s\", \"quantity\": 1}]".formatted(item))))
        .isEqualTo("409 CHANNEL_NO_EXCHANGE");

    returnOne(order, line);
    assertThat(owed()).isEqualTo(250_000);
    // Đối soát rồi mới hoàn: sàn sẽ trừ vào lần sau.
    ok(put(payout(UUID.randomUUID())), manager, paid(250_000, 230_000, order));
    returnOne(order, line);
    assertThat(owed()).isEqualTo(-250_000);
    ok(put(payout(UUID.randomUUID())), manager, paid(-250_000, -250_000, order));
    assertThat(accounts()).isEmpty();
    var result = ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 0}");
    assertThat(number(result, "$.result.expected")).isZero();
  }

  @Test
  void channelsAddUpToAllSales() throws Exception {
    sold("AAA1", 1);
    var direct = UUID.randomUUID();
    ok(put(sale(direct)), cashier, order(null, null, null));
    ok(
        put(inStore("/orders/" + direct + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": 200000, \"tendered\": 200000}");
    ok(put(sale(direct) + "/handed-over"), cashier, null);
    var report = read(inStore("/sales-report?" + today()), manager);
    assertThat(JsonPath.<List<String>>read(report, "$.channels[*].channel"))
        .containsExactly("SHOPEE", "DIRECT");
    assertThat(JsonPath.<List<Integer>>read(report, "$.channels[*].sales"))
        .containsExactly(250_000, 200_000);
    assertThat(number(report, "$.totals.sales")).isEqualTo(450_000);
  }

  @Test
  void onlyManagersOfTheStoreSeeTheBook() throws Exception {
    var order = sold("AAA1", 1);
    var paths =
        List.of("/channel-accounts", "/channel-accounts/SHOPEE", "/channel-payouts?" + today());
    for (var role : List.of("CASHIER", "WAITER", "KITCHEN", "WAREHOUSE")) {
      var person = member(role, shop.store1());
      for (var path : paths) {
        assertThat(status(get(inStore(path)), person, null)).as(role + path).isEqualTo(403);
      }
      assertThat(status(put(payout(UUID.randomUUID())), person, paid(250_000, 1, order)))
          .isEqualTo(403);
    }
    var other = member("MANAGER", shop.store2());
    for (var path : paths) {
      assertThat(status(get(inStore(path)), other, null)).isEqualTo(404);
    }
    var mine = inStore("");
    shop = openShop();
    for (var path : paths) {
      assertThat(status(get(mine + path), shop.owner(), null)).isEqualTo(404);
    }
  }

  @Test
  void channelPricesAreSharedAndKeptInHistory() throws Exception {
    var path = "/api/v1/menu/items/" + item + "/channel-prices/";
    assertThat(status(put(path + "SHOPEE"), manager, "{\"price\": 1}")).isEqualTo(403);
    assertThat(refusal(put(path + "DIRECT"), shop.owner(), "{\"price\": 1}"))
        .isEqualTo("400 NOT_A_CHANNEL");
    assertThat(status(put(path + "SHOPEE"), shop.owner(), "{\"price\": -1}")).isEqualTo(400);
    price("SHOPEE", 250_000L);
    price("SHOPEE", null);
    price("SHOPEE", null);
    assertThat(JsonPath.<List<Object>>read(read("/api/v1/menu/channel-prices", shop.owner()), "$"))
        .isEmpty();
    var history = read("/api/v1/menu/items/" + item + "/prices", shop.owner());
    assertThat(JsonPath.<List<String>>read(history, "$[*].channel"))
        .containsExactly("SHOPEE", "SHOPEE", null);
    var made = ok(put(sale(UUID.randomUUID())), cashier, order("SHOPEE", "AAA9", null));
    assertThat(number(made, "$.total")).isEqualTo(200_000);
  }

  /** AC12 của docs/specs/CHN-0. {@code manager} chỉ phụ trách cửa hàng 1. */
  @Test
  void aStoreMaySellAtItsOwnPriceOnAChannel() throws Exception {
    var here = inStore("/menu/items/" + item + "/channel-prices/");
    var there =
        "/api/v1/stores/" + shop.store2() + "/menu/items/" + item + "/channel-prices/SHOPEE";
    price("SHOPEE", 250_000L);
    ok(put(here + "SHOPEE"), manager, "{\"price\": 270000}");
    ok(put(here + "SHOPEE"), manager, "{\"price\": 270000}");
    assertThat(sellsAt(shop.store1())).containsExactly(270_000);
    assertThat(sellsAt(shop.store2())).containsExactly(250_000);
    var made = ok(put(sale(UUID.randomUUID())), cashier, order("SHOPEE", "AAA9", null));
    assertThat(number(made, "$.total")).isEqualTo(270_000);

    var rows = read(inStore("/menu/channel-prices"), manager);
    assertThat(number(rows, "$.length()")).isEqualTo(1);
    assertThat(number(rows, "$[0].price")).isEqualTo(270_000);
    assertThat(number(rows, "$[0].sharedPrice")).isEqualTo(250_000);

    // Bỏ giá riêng thì theo giá kênh chung, bỏ nốt thì theo giá cửa hàng.
    ok(put(here + "SHOPEE"), manager, "{\"price\": null}");
    assertThat(sellsAt(shop.store1())).containsExactly(250_000);
    price("SHOPEE", null);
    assertThat(sellsAt(shop.store1())).isEmpty();
    assertThat(read(inStore("/menu/channel-prices"), manager)).isEqualTo("[]");

    var history = read("/api/v1/menu/items/" + item + "/prices", shop.owner());
    assertThat(JsonPath.<List<Object>>read(history, "$[*].price"))
        .as("mới nhất trước, gửi lại không thêm dòng")
        .containsExactly(null, null, 270_000, 250_000, 200_000);
    assertThat(JsonPath.<List<String>>read(history, "$[*].storeId"))
        .containsExactly(null, shop.store1().toString(), shop.store1().toString(), null, null);

    assertThat(status(put(there), manager, "{\"price\": 1}")).isEqualTo(404);
    assertThat(status(put(here + "SHOPEE"), cashier, "{\"price\": 1}")).isEqualTo(403);
    assertThat(status(get(inStore("/menu/channel-prices")), cashier, null)).isEqualTo(403);
    assertThat(refusal(put(here + "DIRECT"), manager, "{\"price\": 1}"))
        .isEqualTo("400 NOT_A_CHANNEL");
    setting("MANAGER_PRICES", 0);
    assertThat(refusal(put(here + "SHOPEE"), manager, "{\"price\": 1}"))
        .isEqualTo("409 PRICE_BY_OWNER");
  }

  /** AC14, AC19. */
  @Test
  void anItemNotListedOnAChannelIsRefusedOnlyThere() throws Exception {
    list(shop.owner(), "SHOPEE", false);
    list(shop.owner(), "SHOPEE", false);
    var sale = sale(UUID.randomUUID());
    var refused = call(put(sale), cashier, order("SHOPEE", "AAA9", null));
    assertThat(refused.getStatus()).isEqualTo(409);
    assertThat(refused.getContentAsString(StandardCharsets.UTF_8))
        .contains("ITEMS_UNAVAILABLE", "Áo chưa bật bán trên Shopee");
    ok(put(sale(UUID.randomUUID())), cashier, order("LAZADA", "AAA9", null));
    ok(put(sale(UUID.randomUUID())), cashier, order(null, null, null));
    assertThat(listingChanges()).as("gửi lại không thêm dòng").isEqualTo(1);

    price("SHOPEE", 260_000L);
    assertThat(notSoldOn(shop.store1())).containsExactly("SHOPEE");
    list(shop.owner(), "SHOPEE", true);
    assertThat(notSoldOn(shop.store1())).isEmpty();
    var made = ok(put(sale), cashier, order("SHOPEE", "AAA9", null));
    assertThat(number(made, "$.total")).isEqualTo(260_000);
  }

  /** AC15, AC16. {@code manager} chỉ phụ trách cửa hàng 1. */
  @Test
  void aStoreMayListWhatOthersDoNot() throws Exception {
    list(shop.owner(), "SHOPEE", false);
    ok(put(inStore("/menu/channel-listings")), manager, listing("SHOPEE", true));
    assertThat(notSoldOn(shop.store1())).isEmpty();
    assertThat(notSoldOn(shop.store2())).containsExactly("SHOPEE");
    var shown = read("/api/v1/menu/channel-listings", shop.owner());
    assertThat(number(shown, "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<Boolean>read(shown, "$[0].listed")).isFalse();
    assertThat(number(shown, "$[0].differing")).isEqualTo(1);

    // Trùng mức chung là bỏ mức riêng: từ đó theo mức chung.
    ok(put(inStore("/menu/channel-listings")), manager, listing("SHOPEE", false));
    assertThat(number(read("/api/v1/menu/channel-listings", shop.owner()), "$[0].differing"))
        .isZero();
    list(shop.owner(), "SHOPEE", true);
    assertThat(notSoldOn(shop.store1())).isEmpty();
    assertThat(read("/api/v1/menu/channel-listings", shop.owner())).isEqualTo("[]");

    ok(put(inStore("/menu/channel-listings")), manager, listing("DIRECT", false));
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, order(null, null, null)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    assertThat(notSoldOn(shop.store2())).isEmpty();
  }

  /** AC18. */
  @Test
  void onlyManagersChooseWhatAChannelSells() throws Exception {
    var all = "/api/v1/menu/channel-listings";
    var there = "/api/v1/stores/" + shop.store2() + "/menu/channel-listings";
    var off = listing("SHOPEE", false);
    assertThat(status(put(all), manager, off)).isEqualTo(403);
    assertThat(status(get(all), cashier, null)).isEqualTo(403);
    assertThat(status(put(there), manager, off)).isEqualTo(404);
    assertThat(status(put(inStore("/menu/channel-listings")), cashier, off)).isEqualTo(403);
    var mixed =
        "{\"itemIds\": [\"%s\", \"%s\"], \"channels\": [\"SHOPEE\"], \"listed\": false}"
            .formatted(item, UUID.randomUUID());
    assertThat(status(put(all), shop.owner(), mixed)).isEqualTo(404);
    assertThat(status(put(all), shop.owner(), "{\"itemIds\": [], \"channels\": []}"))
        .isEqualTo(400);
    assertThat(notSoldOn(shop.store1())).isEmpty();
    var first = shop;
    shop = openShop();
    assertThat(status(put(all), shop.owner(), off)).as("món của quán khác").isEqualTo(404);
    shop = first;

    setting("MANAGER_PRICES", 0);
    ok(put(inStore("/menu/channel-listings")), manager, off);
    assertThat(notSoldOn(shop.store1())).containsExactly("SHOPEE");
  }

  /** AC21. */
  @Test
  void anOptionNotSoldOnAChannelIsRefusedOnlyThere() throws Exception {
    var small = UUID.randomUUID();
    var large = UUID.randomUUID();
    var group = UUID.randomUUID();
    sizes(group, 0, small, "[]", large, "[\"SHOPEE\", \"SHOPEE\"]");
    var tea = addItem("Trà sữa", 30_000, group);

    var refused = call(put(sale(UUID.randomUUID())), cashier, tea(tea, "SHOPEE", "AAA1", large));
    assertThat(refused.getStatus()).isEqualTo(409);
    assertThat(refused.getContentAsString(StandardCharsets.UTF_8))
        .contains("Trà sữa: Lớn chưa bật bán trên Shopee");
    ok(put(takeaway()), cashier, tea(tea, "SHOPEE", "AAA2", small));
    ok(put(takeaway()), cashier, tea(tea, "LAZADA", "AAA3", large));
    ok(put(takeaway()), cashier, tea(tea, null, null, large));

    // Nhóm bắt buộc không còn tùy chọn nào ở kênh: món cũng không bán được ở đó.
    sizes(group, 0, small, "[\"SHOPEE\", \"WEB\"]", large, "[\"SHOPEE\"]");
    var item = "$.categories[*].items[?(@.id == '" + tea + "')]";
    var menu = read(inStore("/menu"), cashier);
    assertThat(JsonPath.<List<String>>read(menu, item + ".lacksOptionsOn[*]"))
        .containsExactly("SHOPEE");
    assertThat(JsonPath.<List<String>>read(menu, item + ".notSoldOn[*]")).isEmpty();
    assertThat(refusal(put(takeaway()), cashier, tea(tea, "SHOPEE", "AAA4", small)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    ok(put(takeaway()), cashier, tea(tea, "LAZADA", "AAA5", small));
  }

  /** AC22. */
  @Test
  void anOptionCanBeWithheldAtOneStoreOnly() throws Exception {
    var group = UUID.randomUUID();
    var small = UUID.randomUUID();
    var large = UUID.randomUUID();
    sizes(group, 0, small, "[]", large, "[]");
    var tea = addItem("Trà sữa", 30_000, group);
    var path = "/menu/options/" + large + "/withheld";
    assertThat(status(put(inStore(path)), cashier, "{\"withheld\": true}")).isEqualTo(403);
    var branchManager = member("MANAGER", shop.store1());
    assertThat(
            status(
                put("/api/v1/stores/" + shop.store2() + path),
                branchManager,
                "{\"withheld\": true}"))
        .isEqualTo(404);
    ok(put(inStore(path)), branchManager, "{\"withheld\": true}");
    ok(put(inStore(path)), branchManager, "{\"withheld\": true}");

    assertThat(refusal(put(takeaway()), cashier, tea(tea, null, null, large)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    ok(put(takeaway()), cashier, tea(tea, null, null, small));
    var there = "/api/v1/stores/" + shop.store2();
    ok(put(there + "/takeaways/" + UUID.randomUUID()), shop.owner(), tea(tea, null, null, large));

    ok(
        put(inStore(path.replace(large.toString(), small.toString()))),
        shop.owner(),
        "{\"withheld\": true}");
    var lacks = "$.categories[*].items[?(@.id == '" + tea + "')].lacksOptionsOn[*]";
    assertThat(JsonPath.<List<String>>read(read(inStore("/menu"), cashier), lacks))
        .contains("DIRECT", "SHOPEE");
    assertThat(JsonPath.<List<String>>read(read(there + "/menu", shop.owner()), lacks)).isEmpty();

    ok(put(inStore(path)), branchManager, "{\"withheld\": false}");
    ok(put(takeaway()), cashier, tea(tea, null, null, large));
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            "select action from audit_log where action in ('OPTION_WITHHELD', 'OPTION_OFFERED') order by seq")
                        .query(String.class)
                        .list()))
        .containsExactly("OPTION_WITHHELD", "OPTION_WITHHELD", "OPTION_OFFERED");
  }

  private String takeaway() {
    return inStore("/takeaways/" + UUID.randomUUID());
  }

  private static String tea(UUID tea, String channel, String code, UUID option) {
    return """
    {"channel": %s, "channelCode": %s,
     "lines": [{"itemId": "%s", "optionIds": ["%s"], "quantity": 1}]}\
    """
        .formatted(quoted(channel), quoted(code), tea, option);
  }

  /** Nhóm phải chọn đúng một cỡ. */
  private void sizes(
      UUID group, int version, UUID small, String smallOff, UUID large, String largeOff)
      throws Exception {
    ok(
        put("/api/v1/menu/option-groups/" + group),
        shop.owner(),
        """
        {"name": "Cỡ ly", "minSelect": 1, "maxSelect": 1, "version": %d,
         "options": [{"id": "%s", "name": "Nhỏ", "price": 0, "notSoldOn": %s},
                     {"id": "%s", "name": "Lớn", "price": 5000, "notSoldOn": %s}]}\
        """
            .formatted(version, small, smallOff, large, largeOff));
  }

  private void list(UUID person, String channel, boolean listed) throws Exception {
    ok(put("/api/v1/menu/channel-listings"), person, listing(channel, listed));
  }

  private String listing(String channel, boolean listed) {
    return "{\"itemIds\": [\"%s\"], \"channels\": [\"%s\"], \"listed\": %b}"
        .formatted(item, channel, listed);
  }

  private List<String> notSoldOn(UUID store) throws Exception {
    return JsonPath.read(
        read("/api/v1/stores/" + store + "/menu", shop.owner()),
        "$.categories[*].items[?(@.id == '" + item + "')].notSoldOn[*]");
  }

  private long listingChanges() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = 'CHANNEL_LISTING_CHANGED'")
                .query(Long.class)
                .single());
  }

  private List<Integer> sellsAt(UUID store) throws Exception {
    return JsonPath.read(
        read("/api/v1/stores/" + store + "/menu", shop.owner()),
        "$.categories[*].items[?(@.id == '"
            + item
            + "')].channelPrices[?(@.channel == 'SHOPEE')]"
            + ".price");
  }

  @Test
  void queriesDoNotGrowWithTheNumberOfOrders() throws Exception {
    sold("AAA0", 1);
    var path = inStore("/channel-accounts/SHOPEE");
    long one = statementsFor(() -> read(path, manager));
    for (int i = 1; i < 5; i++) {
      sold("AAA" + i, 1);
    }
    assertThat(statementsFor(() -> read(path, manager))).isEqualTo(one);
  }

  // ---

  private void price(String channel, Long price) throws Exception {
    ok(
        put("/api/v1/menu/items/" + item + "/channel-prices/" + channel),
        shop.owner(),
        "{\"price\": %d}".formatted(price));
  }

  private String order(String channel, String code, String guest) {
    return order(channel, code, guest, 1);
  }

  private String order(String channel, String code, String guest, int quantity) {
    return """
    {"channel": %s, "channelCode": %s, "guest": %s,
     "lines": [{"itemId": "%s", "optionIds": [], "quantity": %d}]}\
    """
        .formatted(quoted(channel), quoted(code), quoted(guest), item, quantity);
  }

  private static String quoted(String value) {
    return value == null ? null : "\"" + value + "\"";
  }

  private UUID shopee(String code, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(sale(id)), cashier, order("SHOPEE", code, null, quantity));
    return id;
  }

  /** Đã giao, sàn đang giữ tiền. */
  private UUID sold(String code, int quantity) throws Exception {
    var id = shopee(code, quantity);
    ok(put(byChannel(id, UUID.randomUUID())), cashier, amount(250_000L * quantity));
    ok(put(sale(id) + "/handed-over"), cashier, null);
    return id;
  }

  private void returnOne(UUID order, String line) throws Exception {
    var ticket = UUID.randomUUID();
    ok(put(inStore("/orders/" + order + "/returns/" + ticket)), cashier, giveBack(line, "[]"));
    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(JsonPath.<String>read(waiting, "$[0].channel")).isEqualTo("SHOPEE");
    assertThat(number(waiting, "$[0].returned.toCustomer")).isZero();
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
  }

  private static String giveBack(String line, String exchange) {
    return """
    {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
     "reason": "CHANGED_MIND", "amount": 250000, "exchange": %s}\
    """
        .formatted(line, exchange);
  }

  private String sale(UUID id) {
    return inStore("/counter-sales/" + id);
  }

  private String byChannel(UUID order, UUID id) {
    return inStore("/orders/" + order + "/channel-payments/" + id);
  }

  private static String amount(long value) {
    return "{\"amount\": %d}".formatted(value);
  }

  private String payout(UUID id) {
    return inStore("/channel-payouts/" + id);
  }

  private static String paid(long owed, long received, UUID... orders) {
    return """
    {"channel": "SHOPEE", "orderIds": %s, "owed": %d, "received": %d, "paidOn": "%s"}\
    """
        .formatted(
            Stream.of(orders).map(o -> "\"" + o + "\"").collect(Collectors.joining(",", "[", "]")),
            owed,
            received,
            BusinessDay.of(Instant.now()));
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), manager);
  }

  private List<Object> accounts() throws Exception {
    return JsonPath.read(read(inStore("/channel-accounts"), manager), "$");
  }

  private long owed() throws Exception {
    return number(read(inStore("/channel-accounts"), manager), "$[0].owed");
  }

  private List<String> owedOrders() throws Exception {
    return JsonPath.read(read(inStore("/channel-accounts/SHOPEE"), manager), "$.orders[*].orderId");
  }

  private String payouts() throws Exception {
    return read(inStore("/channel-payouts?" + today()), manager);
  }

  private static String today() {
    return "from=%1$s&to=%1$s".formatted(BusinessDay.of(Instant.now()));
  }
}
