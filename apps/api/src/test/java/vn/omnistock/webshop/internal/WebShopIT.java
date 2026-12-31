package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC13 của docs/specs/ORD-3. */
class WebShopIT extends ShopIT {
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final String APPROVE = "{\"approve\": true}";
  private static final UUID NEAR = UUID.randomUUID();

  UUID cashier;
  UUID manager;
  UUID driver;
  UUID category;
  UUID shirt;
  UUID pho;
  String code;
  final String phone = newPhone();

  @BeforeEach
  void openShopFront() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    driver = member("DRIVER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    shirt = UUID.randomUUID();
    ok(put("/api/v1/menu/items/" + shirt), shop.owner(), shirtAt(200_000, null));
    pho = addItem("Phở", 50_000);
    code = JsonPath.read(ok(put(settingsPath()), manager, settings(true, true, null)), "$.code");
    receive(1);
  }

  @Test
  void onlyTheRightCodeOpensThePage() throws Exception {
    var front = ok(shopGet("", phone));
    assertThat(JsonPath.<Boolean>read(front, "$.openNow")).isTrue();
    assertThat(JsonPath.<String>read(front, "$.zones[0].name")).isEqualTo("Dưới 3 km");

    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"T1\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var tableCode =
        JsonPath.<String>read(
            ok(put(inStore("/tables/" + table + "/qr-code")), shop.owner(), "{}"), "$.code");
    assertThat(refusal(guest(get("/api/v1/public/shop"), tableCode, phone)))
        .isEqualTo("404 SHOP_CODE_INVALID");
    assertThat(
            mvc.perform(
                    get("/api/v1/public/table")
                        .header("X-Table-Code", code)
                        .header("X-Guest-Key", phone))
                .andReturn()
                .getResponse()
                .getStatus())
        .isEqualTo(404);

    var changed = ok(put(settingsPath() + "/code"), manager, "{\"replaces\": \"" + code + "\"}");
    var again = ok(put(settingsPath() + "/code"), manager, "{\"replaces\": \"" + code + "\"}");
    assertThat(again).isEqualTo(changed);
    assertThat(refusal(shopGet("", phone))).isEqualTo("404 SHOP_CODE_INVALID");
    code = JsonPath.read(changed, "$.code");

    ok(put(settingsPath()), manager, settings(false, true, version(changed)));
    assertThat(JsonPath.<Boolean>read(ok(shopGet("", phone)), "$.openNow")).isFalse();
    assertThat(refusal(send(UUID.randomUUID(), phone, pickup(50_000, line(pho, 1)))))
        .isEqualTo("409 SHOP_PAUSED");
  }

  @Test
  void theGuestPaysExactlyWhatTheySaw() throws Exception {
    var id = UUID.randomUUID();
    var made = ok(send(id, phone, delivery(65_000, line(pho, 1))));
    assertThat(number(made, "$.deliveryFee")).isEqualTo(15_000);
    assertThat(ok(send(id, phone, delivery(65_000, line(pho, 1))))).isEqualTo(made);
    assertThat(refusal(send(id, phone, delivery(115_000, line(pho, 2)))))
        .isEqualTo("409 ORDER_REUSED");
    assertThat(refusal(send(id, newPhone(), delivery(65_000, line(pho, 1)))))
        .isEqualTo("409 ORDER_REUSED");
    assertThat(refusal(send(UUID.randomUUID(), phone, delivery(50_000, line(pho, 1)))))
        .isEqualTo("409 TOTAL_CHANGED");
    // Đủ 300.000 tiền món thì miễn phí giao.
    var free = ok(send(UUID.randomUUID(), phone, delivery(300_000, line(pho, 6))));
    assertThat(number(free, "$.deliveryFee")).isZero();
  }

  /** AC16 của docs/specs/CHN-0. */
  @Test
  void theWebShowsOnlyWhatTheShopSellsThere() throws Exception {
    var web = "{\"itemIds\": [\"%s\"], \"channels\": [\"WEB\"], \"listed\": %b}";
    ok(put(inStore("/menu/channel-listings")), manager, web.formatted(pho, false));
    var names = "$.categories[*].items[*].name";
    assertThat(JsonPath.<List<String>>read(ok(shopGet("/menu", phone)), names))
        .doesNotContain("Phở")
        .isNotEmpty();
    var wanted = pickup(50_000, line(pho, 1));
    assertThat(refusal(send(UUID.randomUUID(), phone, wanted))).isEqualTo("409 ITEMS_UNAVAILABLE");
    ok(put(inStore("/menu/channel-listings")), manager, web.formatted(pho, true));
    ok(send(UUID.randomUUID(), phone, wanted));
  }

  @Test
  void timeMinimumAndZoneAreChecked() throws Exception {
    assertThat(
            refusal(
                send(UUID.randomUUID(), phone, pickup(20_000, line(addItem("Trà", 20_000), 1)))))
        .isEqualTo("409 BELOW_MINIMUM");
    assertThat(
            refusal(
                send(
                    UUID.randomUUID(),
                    phone,
                    order(65_000, "12 Lê Lợi", UUID.randomUUID(), null, line(pho, 1)))))
        .isEqualTo("409 ZONE_GONE");
    for (var due :
        List.of(
            Instant.now().plus(Duration.ofMinutes(10)), Instant.now().plus(Duration.ofDays(8)))) {
      assertThat(
              refusal(send(UUID.randomUUID(), phone, order(50_000, null, null, due, line(pho, 1)))))
          .isEqualTo("409 TIME_NOT_AVAILABLE");
    }
    var closed = LocalTime.now(VIETNAM).isBefore(LocalTime.NOON) ? 20 * 60 : 0;
    var view = read(settingsPath(), manager);
    ok(
        put(settingsPath()),
        manager,
        settings(true, true, version(view))
            .replace("\"opensAt\": 0", "\"opensAt\": " + closed)
            .replace("\"closesAt\": 1440", "\"closesAt\": " + (closed + 60)));
    assertThat(refusal(send(UUID.randomUUID(), phone, pickup(50_000, line(pho, 1)))))
        .isEqualTo("409 TIME_NOT_AVAILABLE");
  }

  @Test
  void twoGuestsCannotBuyTheLastShirt() throws Exception {
    var other = newPhone();
    var first = UUID.randomUUID();
    var second = UUID.randomUUID();
    assertThat(
            overlap(
                "store",
                shop.store1(),
                () -> send(first, phone, pickup(200_000, line(shirt, 1))).getStatus(),
                () -> send(second, other, pickup(200_000, line(shirt, 1))).getStatus()))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(JsonPath.<List<Boolean>>read(ok(shopGet("/menu", phone)), shirtSoldOut()))
        .containsExactly(true);
    var third = newPhone();
    assertThat(refusal(send(UUID.randomUUID(), third, pickup(200_000, line(shirt, 1)))))
        .isEqualTo("409 OUT_OF_STOCK");

    var winner = ok(shopGet("/orders", phone)).equals("[]") ? second : first;
    var winnerPhone = winner.equals(first) ? phone : other;
    ok(withdraw(winner, winnerPhone));
    ok(withdraw(winner, winnerPhone));
    var next = UUID.randomUUID();
    ok(send(next, third, pickup(200_000, line(shirt, 1))));

    expire(next);
    assertThat(refusal(put(webOrder(next) + "/accepted"), cashier, null))
        .isEqualTo("409 WEB_ORDER_EXPIRED");
    ok(send(UUID.randomUUID(), newPhone(), pickup(200_000, line(shirt, 1))));
  }

  @Test
  void acceptingMakesOneSaleAtTheAgreedPrice() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, delivery(215_000, line(shirt, 1))));
    ok(put("/api/v1/menu/items/" + shirt), shop.owner(), shirtAt(230_000, 0));
    assertThat(
            overlap(
                "web_order",
                id,
                () -> status(put(webOrder(id) + "/accepted"), cashier, null),
                () -> status(put(webOrder(id) + "/accepted"), manager, null)))
        .containsExactly(200, 200);

    var sale = read(inStore("/orders/" + id), cashier);
    assertThat(JsonPath.<String>read(sale, "$.kind")).isEqualTo("DELIVERY");
    assertThat(JsonPath.<String>read(sale, "$.channel")).isEqualTo("WEB");
    assertThat(JsonPath.<String>read(sale, "$.label")).isEqualTo("Giao 1 – Chị Lan");
    assertThat(number(sale, "$.total")).isEqualTo(215_000);
    assertThat(number(sale, "$.surcharge")).isEqualTo(15_000);
    assertThat(onHand()).isZero();
    receive(1);
    // Hết giữ ngay khi soạn: hàng mới về bán được liền.
    ok(send(UUID.randomUUID(), newPhone(), pickup(230_000, line(shirt, 1))));
  }

  @Test
  void aScheduledOrderReachesTheKitchenOnlyWhenStarted() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, order(50_000, null, null, tomorrowNoon(), line(pho, 1))));
    var accepted = ok(put(webOrder(id) + "/accepted"), cashier, null);
    assertThat(JsonPath.<String>read(accepted, "$.state")).isEqualTo("ACCEPTED");
    assertThat(read(inStore("/kitchen"), manager)).isEqualTo("[]");
    assertThat(refusal(withdraw(id, phone))).isEqualTo("409 WEB_ORDER_CHANGED");
    ok(put(webOrder(id) + "/started"), cashier, null);
    ok(put(webOrder(id) + "/started"), cashier, null);
    assertThat(number(read(inStore("/kitchen"), manager), "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<String>read(read(inStore("/orders/" + id), cashier), "$.label"))
        .isEqualTo("Web 1 – Chị Lan");
    assertThat(refusal(put(webOrder(id) + "/dispatched"), cashier, to(driver)))
        .isEqualTo("409 PICKUP_ORDER");
  }

  @Test
  void theDriverSeesOnlyTheirOwnDeliveriesAndNoMoney() throws Exception {
    var id = accepted(delivery(65_000, line(pho, 1)));
    assertThat(refusal(put(webOrder(id) + "/dispatched"), cashier, to(driver)))
        .isEqualTo("409 NOT_READY");
    cook(id);
    var elsewhere = member("DRIVER", shop.store2());
    var kitchen = member("KITCHEN", shop.store1());
    for (var wrong : List.of(elsewhere, kitchen, UUID.randomUUID())) {
      assertThat(status(put(webOrder(id) + "/dispatched"), cashier, to(wrong))).isEqualTo(404);
    }
    assertThat(read(inStore("/web-orders"), driver)).isEqualTo("[]");
    ok(put(webOrder(id) + "/dispatched"), cashier, to(driver));

    var mine = read(inStore("/web-orders"), driver);
    assertThat(JsonPath.<String>read(mine, "$[0].phone")).isEqualTo("0901234567");
    assertThat(number(mine, "$[0].due")).isEqualTo(65_000);
    var another = member("DRIVER", shop.store1());
    assertThat(read(inStore("/web-orders"), another)).isEqualTo("[]");
    assertThat(status(put(webOrder(id) + "/delivered"), another, null)).isEqualTo(404);
    for (var path :
        List.of(
            "/orders/open",
            "/orders/" + id,
            "/stock",
            "/shifts/mine",
            "/web-shop",
            "/web-orders/deliverers",
            "/channel-accounts",
            "/kitchen",
            "/floor")) {
      assertThat(status(get(inStore(path)), driver, null)).as(path).isEqualTo(403);
    }
    for (var step : List.of("/accepted", "/started", "/handed-over")) {
      var path = step.equals("/handed-over") ? inStore("/deliveries/" + id) : webOrder(id);
      assertThat(status(put(path + step), driver, null)).as(step).isEqualTo(403);
    }
  }

  @Test
  void deliveredIsNotPaidUntilTheCashierTakesTheMoney() throws Exception {
    var id = onTheWay();
    ok(put(webOrder(id) + "/delivered"), driver, null);
    ok(put(webOrder(id) + "/delivered"), driver, null);
    assertThat(JsonPath.<String>read(read(inStore("/orders/" + id), cashier), "$.status"))
        .isEqualTo("OPEN");
    assertThat(number(read(inStore("/web-orders"), manager), "$[0].due")).isEqualTo(65_000);
    assertThat(refusal(put(inStore("/deliveries/" + id + "/handed-over")), cashier, null))
        .isEqualTo("409 NOT_FULLY_PAID");

    openShift();
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": 65000, \"tendered\": 65000}");
    ok(put(inStore("/deliveries/" + id + "/handed-over")), cashier, null);
    var done = read(inStore("/web-orders"), manager);
    assertThat(JsonPath.<String>read(done, "$[0].state")).isEqualTo("DONE");
    assertThat(JsonPath.<String>read(done, "$[0].phone")).isEqualTo("•••567");
    assertThat(JsonPath.<String>read(ok(shopGet("/orders", phone)), "$[0].state"))
        .isEqualTo("DONE");
    assertThat(read(inStore("/web-orders"), driver)).isEqualTo("[]");
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'WEB_ORDER_DELIVERED'")))
        .isEqualTo(1);
  }

  @Test
  void aFailedDeliveryComesBackAndCanBeCancelledWithApproval() throws Exception {
    var id = onTheWay();
    ok(put(webOrder(id) + "/returned"), driver, "{\"reason\": \"Khách không nghe máy\"}");
    assertThat(refusal(put(webOrder(id) + "/delivered"), driver, null))
        .isEqualTo("409 WEB_ORDER_CHANGED");
    assertThat(JsonPath.<String>read(ok(shopGet("/orders", phone)), "$[0].reason"))
        .isEqualTo("Khách không nghe máy");
    ok(put(webOrder(id) + "/dispatched"), cashier, to(driver));
    ok(put(webOrder(id) + "/returned"), driver, "{\"reason\": \"Khách không nhận\"}");

    var line = JsonPath.<String>read(read(inStore("/orders/" + id), cashier), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
    ok(put(inStore("/deliveries/" + id + "/handed-over")), cashier, null);
    var sale = read(inStore("/orders/" + id), cashier);
    assertThat(JsonPath.<String>read(sale, "$.status")).isEqualTo("CANCELLED");
    assertThat(number(sale, "$.surcharge")).isZero();
    assertThat(JsonPath.<String>read(read(inStore("/web-orders"), manager), "$[0].state"))
        .isEqualTo("CANCELLED");
  }

  @Test
  void onePhoneCannotFloodTheShop() throws Exception {
    for (int i = 0; i < 3; i++) {
      ok(send(UUID.randomUUID(), phone, pickup(50_000, line(pho, 1))));
    }
    assertThat(refusal(send(UUID.randomUUID(), phone, pickup(50_000, line(pho, 1)))))
        .isEqualTo("409 TOO_MANY_WAITING");
    // Đổi trình duyệt nhưng cùng số điện thoại.
    assertThat(refusal(send(UUID.randomUUID(), newPhone(), pickup(50_000, line(pho, 1)))))
        .isEqualTo("409 TOO_MANY_WAITING");
  }

  @Test
  void guestsSeeOnlyTheirOwnOrdersAndAreForgottenLater() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, delivery(65_000, line(pho, 1))));
    assertThat(number(ok(shopGet("/orders", phone)), "$.length()")).isEqualTo(1);
    var stranger = newPhone();
    assertThat(ok(shopGet("/orders", stranger))).isEqualTo("[]");
    assertThat(withdraw(id, stranger).getStatus()).isEqualTo(404);

    ok(put(webOrder(id) + "/rejected"), cashier, "{\"reason\": \"Ngoài khu vực giao\"}");
    ok(put(webOrder(id) + "/rejected"), cashier, "{\"reason\": \"Ngoài khu vực giao\"}");
    asOwner(
        "update web_order set ended_at = ended_at - interval '31 days' where id = '" + id + "'");
    ok(send(UUID.randomUUID(), stranger, pickup(50_000, line(pho, 1))));
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            "select phone || coalesce(guest_name, '-') || coalesce(address, '-')"
                                + " from web_order where id = ?")
                        .param(id)
                        .query(String.class)
                        .single()))
        .isEqualTo("•••567--");
  }

  @Test
  void otherShopsStoresAndRolesStayOut() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, pickup(50_000, line(pho, 1))));
    var branch = "/api/v1/stores/" + shop.store2();
    assertThat(status(put(branch + "/web-orders/" + id + "/accepted"), shop.owner(), null))
        .isEqualTo(404);
    assertThat(status(get(branch + "/web-orders"), cashier, null)).isEqualTo(404);
    for (var person : List.of(cashier, driver, member("WAREHOUSE", shop.store1()))) {
      assertThat(status(get(settingsPath()), person, null)).isEqualTo(403);
      assertThat(status(put(settingsPath()), person, settings(true, true, 0))).isEqualTo(403);
    }
    assertThat(status(get(inStore("/web-orders")), member("KITCHEN", shop.store1()), null))
        .isEqualTo(403);
    var path = webOrder(id);
    var mine = shop;
    shop = openShop();
    assertThat(status(put(path + "/accepted"), shop.owner(), null)).isEqualTo(404);
    shop = mine;
    // Đơn kênh Web chỉ có khi khách đặt thật.
    assertThat(
            refusal(
                put(inStore("/takeaways/" + UUID.randomUUID())),
                cashier,
                "{\"channel\": \"WEB\", \"lines\": [" + line(pho, 1) + "]}"))
        .isEqualTo("400 WEB_ONLY");
  }

  @Test
  void theListCostsTheSameHoweverManyOrders() throws Exception {
    accepted(delivery(65_000, line(pho, 1)));
    long one = statementsFor(() -> read(inStore("/web-orders"), manager));
    for (int i = 0; i < 5; i++) {
      accepted(delivery(65_000, line(pho, 1)));
    }
    assertThat(statementsFor(() -> read(inStore("/web-orders"), manager))).isEqualTo(one);
  }

  // Trợ giúp ----------------------------------------------------------------

  @Test
  void anOutsideCourierOwesTheMoneyOnceTheGuestHasTheGoods() throws Exception {
    var courier = courier();
    var id = accepted(delivery(65_000, line(pho, 1)));
    cook(id);
    for (var bad :
        List.of(
            "{}",
            "{\"driverId\": \"%s\", \"courierId\": \"%s\"}".formatted(driver, courier),
            "{\"driverId\": \"%s\", \"courierCode\": \"VD1\"}".formatted(driver))) {
      assertThat(status(put(webOrder(id) + "/dispatched"), cashier, bad)).isEqualTo(400);
    }
    assertThat(status(put(webOrder(id) + "/dispatched"), cashier, by(UUID.randomUUID(), "VD1")))
        .isEqualTo(404);
    ok(put(webOrder(id) + "/dispatched"), cashier, to(driver));
    var sent = ok(put(webOrder(id) + "/dispatched"), cashier, by(courier, "vd1"));
    assertThat(JsonPath.<String>read(sent, "$.courier")).isEqualTo("Giao Nhanh");
    assertThat(JsonPath.<String>read(sent, "$.courierCode")).isEqualTo("VD1");
    assertThat(JsonPath.<Object>read(sent, "$.driverId")).isNull();
    assertThat(read(inStore("/web-orders"), driver)).isEqualTo("[]");
    assertThat(status(put(webOrder(id) + "/delivered"), driver, null)).isEqualTo(404);
    var waiter = member("WAITER", shop.store1());
    assertThat(status(put(webOrder(id) + "/delivered"), waiter, null)).isEqualTo(403);
    assertThat(ok(shopGet("/orders", phone))).doesNotContain("Giao Nhanh", "VD1");

    assertThat(refusal(put(webOrder(id) + "/delivered"), cashier, null))
        .isEqualTo("409 NO_OPEN_SHIFT");
    assertThat(JsonPath.<String>read(read(inStore("/web-orders"), manager), "$[0].state"))
        .isEqualTo("DELIVERING");
    openShift();
    assertThat(
            overlap(
                "sales_order",
                id,
                () -> status(put(webOrder(id) + "/delivered"), cashier, null),
                () -> status(put(webOrder(id) + "/delivered"), cashier, null)))
        .containsExactly(200, 200);
    assertThat(JsonPath.<String>read(read(inStore("/web-orders"), manager), "$[0].state"))
        .isEqualTo("DONE");
    assertThat(JsonPath.<String>read(read(inStore("/orders/" + id), cashier), "$.status"))
        .isEqualTo("COMPLETED");
    var owed = read(inStore("/channel-accounts/" + courier), manager);
    assertThat(number(owed, "$.orders[0].owed")).isEqualTo(65_000);
    assertThat(JsonPath.<String>read(owed, "$.orders[0].code")).isEqualTo("VD1");
    assertThat(inTenant(shop.id(), () -> count("channel_entry"))).isEqualTo(1);

    var next = accepted(delivery(65_000, line(pho, 1)));
    cook(next);
    assertThat(refusal(put(webOrder(next) + "/dispatched"), cashier, by(courier, "VD1")))
        .isEqualTo("409 COURIER_CODE_USED");
  }

  @Test
  void aParcelTheCourierBringsBackOwesNothing() throws Exception {
    var courier = courier();
    var id = accepted(delivery(65_000, line(pho, 1)));
    cook(id);
    ok(put(webOrder(id) + "/dispatched"), cashier, by(courier, null));
    ok(put(webOrder(id) + "/returned"), cashier, "{\"reason\": \"Khách không nhận\"}");
    ok(put(webOrder(id) + "/dispatched"), cashier, to(driver));
    ok(put(webOrder(id) + "/delivered"), driver, null);
    assertThat(JsonPath.<String>read(read(inStore("/web-orders"), manager), "$[0].state"))
        .isEqualTo("DELIVERED");
    assertThat(read(inStore("/channel-accounts"), manager)).isEqualTo("[]");
  }

  private UUID courier() throws Exception {
    var id = UUID.randomUUID();
    ok(put("/api/v1/couriers/" + id), manager, "{\"name\": \"Giao Nhanh\", \"active\": true}");
    return id;
  }

  private static String by(UUID courier, String code) {
    return "{\"courierId\": \"%s\", \"courierCode\": %s}".formatted(courier, quoted(code));
  }

  private UUID accepted(String order) throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, order));
    ok(put(webOrder(id) + "/accepted"), cashier, null);
    return id;
  }

  private UUID onTheWay() throws Exception {
    var id = accepted(delivery(65_000, line(pho, 1)));
    cook(id);
    ok(put(webOrder(id) + "/dispatched"), cashier, to(driver));
    return id;
  }

  private void cook(UUID order) throws Exception {
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), cashier), "$.lines[0].id");
    for (var step : List.of("PREPARING", "READY")) {
      ok(
          put(inStore("/order-lines/" + line + "/status")),
          manager,
          "{\"status\": \"" + step + "\"}");
    }
  }

  private void openShift() throws Exception {
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private void receive(int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + id)),
        shop.owner(),
        """
        {"kind": "RECEIPT", "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(shirt, quantity));
  }

  private long onHand() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select on_hand from stock_level where stock_item_id = ?")
                .param(shirt)
                .query(Long.class)
                .single());
  }

  private String shirtSoldOut() {
    return "$.categories[*].items[?(@.id=='" + shirt + "')].soldOut";
  }

  private String shirtAt(long price, Integer version) {
    return """
    {"categoryId": "%s", "name": "Áo", "price": %d, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}, "version": %s}\
    """
        .formatted(category, price, version);
  }

  private String settingsPath() {
    return inStore("/web-shop");
  }

  private String webOrder(UUID id) {
    return inStore("/web-orders/" + id);
  }

  private static Integer version(String view) {
    return JsonPath.read(view, "$.version");
  }

  private static String settings(boolean accepting, boolean checkStock, Integer version) {
    return """
    {"accepting": %s, "opensAt": 0, "closesAt": 1440, "pickup": true, "delivery": true,
     "leadMinutes": 30, "minTotal": 30000, "freeShipFrom": 300000, "checkStock": %s, "booking": false,
     "zones": [{"id": "%s", "name": "Dưới 3 km", "fee": 15000}],
     "feeBy": "ZONE", "distanceFees": [], "version": %s}\
    """
        .formatted(accepting, checkStock, NEAR, version);
  }

  private static String to(UUID person) {
    return "{\"driverId\": \"" + person + "\"}";
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  private static String pickup(long total, String line) {
    return order(total, null, null, null, line);
  }

  private static String delivery(long total, String line) {
    return order(total, "12 Lê Lợi", NEAR, null, line);
  }

  private static String order(long total, String address, UUID zone, Instant due, String line) {
    return """
    {"name": "Chị Lan", "phone": "090 123 4567", "address": %s, "zoneId": %s, "dueAt": %s,
     "total": %d, "lines": [%s]}\
    """
        .formatted(quoted(address), quoted(zone), quoted(due), total, line);
  }

  private static String quoted(Object value) {
    return value == null ? null : "\"" + value + "\"";
  }

  private static Instant tomorrowNoon() {
    return ZonedDateTime.now(VIETNAM).plusDays(1).with(LocalTime.NOON).toInstant();
  }

  private void expire(UUID id) throws Exception {
    asOwner(
        "update web_order set expires_at = now() - interval '1 minute' where id = '" + id + "'");
    asOwner(
        "update stock_hold set until = now() - interval '1 minute' where order_id = '" + id + "'");
  }

  /** Dời giờ bằng quyền quản trị database; role ứng dụng đi qua API. */
  private void asOwner(String sql) throws Exception {
    DB.execInContainer("psql", "-U", DB.getUsername(), "-d", "omnistock", "-c", sql);
  }

  private static String newPhone() {
    return UUID.randomUUID().toString();
  }

  private MockHttpServletResponse shopGet(String path, String who) throws Exception {
    return guest(get("/api/v1/public/shop" + path), code, who);
  }

  private MockHttpServletResponse send(UUID id, String who, String json) throws Exception {
    return guest(
        put("/api/v1/public/shop/orders/" + id)
            .contentType(MediaType.APPLICATION_JSON)
            .content(json),
        code,
        who);
  }

  private MockHttpServletResponse withdraw(UUID id, String who) throws Exception {
    return guest(put("/api/v1/public/shop/orders/" + id + "/cancelled"), code, who);
  }

  private MockHttpServletResponse guest(
      MockHttpServletRequestBuilder request, String shopCode, String who) throws Exception {
    return mvc.perform(request.header("X-Shop-Code", shopCode).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private static String ok(MockHttpServletResponse response) throws Exception {
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private static String refusal(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }
}
