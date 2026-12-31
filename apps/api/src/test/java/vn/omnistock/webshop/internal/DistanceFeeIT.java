package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.zaxxer.hikari.HikariDataSource;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC12 của docs/specs/ORD-5, với máy chủ bản đồ giả nói đúng kiểu TrackAsia. */
@ExtendWith(OutputCaptureExtension.class)
class DistanceFeeIT extends ShopIT {
  private static final String KEY = "khoa-ban-do-thu";
  private static final UUID NEAR = UUID.randomUUID();
  private static final String TIERS =
      "[{\"km\": 3, \"fee\": 15000}, {\"km\": 5, \"fee\": 25000}, {\"km\": 8, \"fee\": 40000}]";
  private static final String PLACE =
      "{\"label\": \"1 Lê Lợi\", \"region\": \"Thành phố Hồ Chí Minh\","
          + " \"latitude\": 10776900, \"longitude\": 106700900}";

  /** Đường dẫn và câu hỏi đã giải mã của từng lượt gọi. */
  private static final ConcurrentLinkedQueue<String> ASKED = new ConcurrentLinkedQueue<>();

  private static final ConcurrentLinkedQueue<Integer> OPEN_CONNECTIONS =
      new ConcurrentLinkedQueue<>();
  private static volatile HikariDataSource pool;
  private static final HttpServer MAP = startMap();

  UUID manager;
  UUID cashier;
  UUID pho;
  String code;
  final String phone = UUID.randomUUID().toString();
  @Autowired DataSource dataSource;

  @DynamicPropertySource
  static void map(DynamicPropertyRegistry registry) {
    registry.add("MAPS_ENDPOINT", () -> "http://localhost:" + MAP.getAddress().getPort());
    registry.add("MAPS_KEY", () -> KEY);
    registry.add("MAPS_QUOTE_SECRET", () -> "khoa-ky-phieu-chi-dung-trong-test-0123");
    registry.add("omnistock.limits.map-per-minute", () -> "1000");
    registry.add("omnistock.limits.map-address-per-minute", () -> "100000");
  }

  @BeforeEach
  void openShopFront() throws Exception {
    pool = dataSource.unwrap(HikariDataSource.class);
    manager = member("MANAGER", shop.store1());
    cashier = member("CASHIER", shop.store1());
    pho = addItem("Phở", 50_000);
    code = JsonPath.read(ok(put(settingsPath()), manager, settings(TIERS, null)), "$.code");
    ASKED.clear();
    OPEN_CONNECTIONS.clear();
  }

  @Test
  void theOwnerMustGiveAPlaceAndRisingTiers() throws Exception {
    assertThat(save(manager, body("DISTANCE", "null", TIERS, "null", 0))).isEqualTo(400);
    assertThat(save(manager, body("DISTANCE", PLACE, "[]", "null", 0))).isEqualTo(400);
    for (var tiers :
        List.of(
            "[{\"km\": 3, \"fee\": 1}, {\"km\": 3, \"fee\": 2}]",
            "[{\"km\": 5, \"fee\": 1}, {\"km\": 3, \"fee\": 2}]",
            "[{\"km\": 0, \"fee\": 1}]",
            "[{\"km\": 51, \"fee\": 1}]",
            "[{\"km\": 3, \"fee\": -1}]",
            "[{\"km\": 3, \"fee\": 1.5}]",
            IntStream.rangeClosed(1, 11)
                .mapToObj(km -> "{\"km\": " + km + ", \"fee\": 1}")
                .collect(Collectors.joining(",", "[", "]")))) {
      assertThat(save(manager, body("DISTANCE", PLACE, tiers, "null", 0))).as(tiers).isEqualTo(400);
    }
    var swapped = PLACE.replace("10776900", "106700900");
    assertThat(save(manager, body("DISTANCE", swapped, TIERS, "null", 0))).isEqualTo(400);
    assertThat(save(cashier, settings(TIERS, 0))).isEqualTo(403);
    assertThat(
            refusal(
                put(settingsPath()),
                manager,
                body("DISTANCE", PLACE, "[{\"km\": 9, \"fee\": 1}]", "null", 7)))
        .isEqualTo("409 EDIT_CONFLICT");
    // Tắt theo km thì bậc và vị trí vẫn còn đó.
    ok(put(settingsPath()), manager, body("ZONE", PLACE, TIERS, "null", 0));
    var kept = read(settingsPath(), manager);
    assertThat(number(kept, "$.settings.distanceFees[2].km")).isEqualTo(8);
    assertThat(JsonPath.<String>read(kept, "$.settings.place.label")).isEqualTo("1 Lê Lợi");
    assertThat(JsonPath.<String>read(kept, "$.mapProvider")).isEqualTo("TrackAsia");
  }

  @Test
  void theFeeFollowsTheMeasuredDistanceToTheMetre() throws Exception {
    for (var c : Map.of(0, 15_000, 3_000, 15_000, 3_001, 25_000, 8_000, 40_000).entrySet()) {
      var guest = UUID.randomUUID().toString();
      var quote = quote("at:" + c.getKey(), guest);
      assertThat(number(quote, "$.fee")).isEqualTo(c.getValue().longValue());
      var id = UUID.randomUUID();
      var sent =
          okGuest(
              send(
                  id,
                  guest,
                  measured(token(quote), 50_000 + c.getValue(), 1)
                      .replace("0901234567", "090123%04d".formatted(c.getKey()))));
      assertThat(number(sent, "$.deliveryFee")).isEqualTo(c.getValue().longValue());
      assertThat(
              inTenant(
                  shop.id(),
                  () ->
                      jdbc.sql("select distance_m from web_order where id = ?")
                          .param(id)
                          .query(Integer.class)
                          .single()))
          .isEqualTo(c.getKey());
    }
    assertThat(refused(askQuote("at:8001", phone))).isEqualTo("409 TOO_FAR");
    var seen = read(inStore("/web-orders"), manager);
    assertThat(JsonPath.<List<String>>read(seen, "$[*].addressDetail"))
        .containsOnly("Hẻm 5, tầng 2");
    assertThat(JsonPath.<List<String>>read(seen, "$[*].address")).containsOnly("12 Nguyễn Trãi");
  }

  @Test
  void freeDeliveryStopsAtItsOwnDistance() throws Exception {
    ok(put(settingsPath()), manager, body("DISTANCE", PLACE, TIERS, "5", 0));
    var near = quote("at:5000", phone);
    assertThat(number(near, "$.freeShipFrom")).isEqualTo(200_000);
    okGuest(send(UUID.randomUUID(), phone, measured(token(near), 200_000, 4)));
    var far = quote("at:5001", phone);
    assertThat(JsonPath.<Object>read(far, "$.freeShipFrom")).isNull();
    assertThat(refused(send(UUID.randomUUID(), phone, measured(token(far), 200_000, 4))))
        .isEqualTo("409 TOTAL_CHANGED");
    okGuest(send(UUID.randomUUID(), phone, measured(token(far), 240_000, 4)));
  }

  @Test
  void aQuoteOnlyWorksUnchangedAtTheSameShopForTheSamePhone() throws Exception {
    var token = token(quote("at:3000", phone));
    var payload = token.substring(0, token.indexOf('.'));
    var forged =
        java.util.Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString("99999999999\n1\n12 Nguyễn Trãi".getBytes(StandardCharsets.UTF_8));
    char last = token.charAt(token.length() - 2);
    for (var bad :
        List.of(
            forged + token.substring(token.indexOf('.')),
            token.substring(0, token.length() - 2)
                + (last == 'A' ? 'B' : 'A')
                + token.charAt(token.length() - 1),
            payload,
            payload + ".",
            ".",
            "không phải phiếu")) {
      assertThat(refused(send(UUID.randomUUID(), phone, measured(bad, 65_000, 1))))
          .as(bad)
          .isEqualTo("409 QUOTE_GONE");
    }
    assertThat(
            refused(
                send(UUID.randomUUID(), UUID.randomUUID().toString(), measured(token, 65_000, 1))))
        .isEqualTo("409 QUOTE_GONE");

    var here = code;
    var path = "/api/v1/stores/" + shop.store2() + "/web-shop";
    code = JsonPath.read(ok(put(path), shop.owner(), settings(TIERS, null)), "$.code");
    assertThat(refused(send(UUID.randomUUID(), phone, measured(token, 65_000, 1))))
        .isEqualTo("409 QUOTE_GONE");
    code = here;

    assertThat(count("sales_order")).isZero();
    assertThat(inTenant(shop.id(), () -> count("web_order"))).isZero();
    okGuest(send(UUID.randomUUID(), phone, measured(token, 65_000, 1)));
  }

  @Autowired DeliveryQuotes quotes;

  @Test
  void anExpiredQuoteIsRefusedButTheOrderItMadeCanBeSentAgain() throws Exception {
    var id = UUID.randomUUID();
    var order = measured(token(quote("at:3000", phone)), 65_000, 1);
    okGuest(send(id, phone, order));
    ASKED.clear();
    // Đổi vị trí làm mọi phiếu hết hiệu lực, y như quá hạn.
    ok(
        put(settingsPath()),
        manager,
        body("DISTANCE", PLACE.replace("10776900", "10776901"), TIERS, "null", 0));
    assertThat(refused(send(UUID.randomUUID(), phone, order))).isEqualTo("409 QUOTE_GONE");
    assertThat(number(okGuest(send(id, phone, order)), "$.total")).isEqualTo(65_000);
    assertThat(refused(send(id, phone, order.replace("Hẻm 5", "Hẻm 6"))))
        .isEqualTo("409 ORDER_REUSED");
    assertThat(inTenant(shop.id(), () -> count("web_order"))).isEqualTo(1);
    assertThat(ASKED).isEmpty();
  }

  @Test
  void theClockEndsAQuote() {
    var place = new WebShop.Place("A", "", 10_000_000, 106_000_000);
    var now = java.time.Instant.ofEpochSecond(1_800_000_000);
    inTenantOnly(() -> {
      var token =
          quotes.sign(
              new DeliveryQuotes.Quote("Nhà", 10, now.plus(DeliveryQuotes.KEPT)),
              shop.store1(),
              "máy",
              place);
      assertThat(quotes.read(token, shop.store1(), "máy", place, now.plusSeconds(1_799)))
          .isPresent();
      assertThat(quotes.read(token, shop.store1(), "máy", place, now.plusSeconds(1_800))).isEmpty();
      return token;
    });
    var token =
        inTenantOnly(() ->
            quotes.sign(
                new DeliveryQuotes.Quote("Nhà", 10, now.plusSeconds(60)),
                shop.store1(),
                "máy",
                place));
    // Cùng mã cửa hàng nhưng ở quán khác.
    var elsewhere =
        vn.omnistock.tenancy.TenantContext.<java.util.Optional<?>, RuntimeException>callAs(
            UUID.randomUUID(), () -> quotes.read(token, shop.store1(), "máy", place, now));
    assertThat(elsewhere).isEmpty();
  }

  @Test
  void newTiersApplyToQuotesAlreadyShown() throws Exception {
    var order = measured(token(quote("at:3000", phone)), 65_000, 1);
    var placed = UUID.randomUUID();
    okGuest(send(placed, phone, order));
    ok(
        put(settingsPath()),
        manager,
        body("DISTANCE", PLACE, "[{\"km\": 3, \"fee\": 20000}]", "null", 0));
    assertThat(refused(send(UUID.randomUUID(), phone, order))).isEqualTo("409 TOTAL_CHANGED");
    ok(
        put(settingsPath()),
        manager,
        body("DISTANCE", PLACE, "[{\"km\": 2, \"fee\": 20000}]", "null", 1));
    assertThat(refused(send(UUID.randomUUID(), phone, order))).isEqualTo("409 TOO_FAR");
    assertThat(number(okGuest(guest(get(PUBLIC + "/orders"), phone)), "$[0].deliveryFee"))
        .isEqualTo(15_000);
  }

  @Test
  void zonesAloneDoNotPassAtAShopThatMeasures() throws Exception {
    assertThat(refused(send(UUID.randomUUID(), phone, byZone(null, 65_000))))
        .isEqualTo("409 QUOTE_NEEDED");
    // Phiếu đã đo thì không đổi sang khu vực được.
    var token = token(quote("at:8000", phone));
    assertThat(refused(send(UUID.randomUUID(), phone, byZone(token, 65_000))))
        .isEqualTo("409 QUOTE_GONE");
    ok(put(settingsPath()), manager, body("ZONE", PLACE, TIERS, "null", 0));
    assertThat(refused(send(UUID.randomUUID(), phone, measured(token, 90_000, 1))))
        .isEqualTo("409 QUOTE_GONE");
    assertThat(refused(askQuote("at:3000", phone))).isEqualTo("409 WAY_NOT_OFFERED");
    okGuest(send(UUID.randomUUID(), phone, byZone(null, 65_000)));
  }

  @Test
  void aBrokenMapFallsBackToZones() throws Exception {
    for (var broken : List.of("status:500", "slow:0", "at:-5", "short:0")) {
      quote("at:3000", phone); // một lượt tốt ở giữa, để không tới mức ngưng gọi
      var fallback = quote(broken, phone);
      assertThat(JsonPath.<Object>read(fallback, "$.metres")).as(broken).isNull();
      assertThat(JsonPath.<Object>read(fallback, "$.fee")).isNull();
      var id = UUID.randomUUID();
      okGuest(send(id, UUID.randomUUID().toString(), byZone(null, 65_000)), 409);
      okGuest(send(id, phone, byZone(token(fallback), 65_000)));
      okGuest(guest(put(PUBLIC + "/orders/" + id + "/cancelled"), phone));
      assertThat(refused(send(UUID.randomUUID(), phone, measured(token(fallback), 65_000, 1))))
          .isEqualTo("409 QUOTE_GONE");
    }
    var seen = read(inStore("/web-orders"), manager);
    assertThat(JsonPath.<List<Integer>>read(seen, "$[*].metres")).containsOnlyNulls();
    assertThat(JsonPath.<List<String>>read(seen, "$[*].zone"))
        .containsOnly("Dưới 3 km, chưa đo được quãng đường");

    var search = okGuest(askPlaces("hỏng rồi", phone));
    assertThat(JsonPath.<List<?>>read(search, "$.places")).isEmpty();
    assertThat(JsonPath.<String>read(search, "$.unmeasured.quote")).isNotBlank();

    ok(put(settingsPath()), manager, withoutZones(0));
    assertThat(refused(askQuote("status:500", phone))).isEqualTo("409 DELIVERY_UNAVAILABLE");
    okGuest(send(UUID.randomUUID(), phone, order(50_000, "", 1)));
  }

  /** Nếu không, khách chỉ cần chọn một nơi thật xa là được trả phí khu vực rẻ. */
  @Test
  void farOrUnknownAddressesAreNotABrokenMap() throws Exception {
    assertThat(refused(askQuote("hanoi:0", phone))).isEqualTo("409 TOO_FAR");
    assertThat(ASKED).hasSize(1); // xa theo đường chim bay thì khỏi đo
    assertThat(refused(askQuote("island:0", phone))).isEqualTo("409 TOO_FAR");
    assertThat(refused(askQuote("bịa", phone))).isEqualTo("409 PLACE_GONE");
  }

  @Test
  void theDailyCapHoldsUnderACrowdAndOnlyForThatStore() throws Exception {
    setting("WEB_MAP_CALLS", 100);
    asAdmin()
        .sql(
            "insert into map_usage values (?, ?, (now() at time zone 'Asia/Ho_Chi_Minh')::date, 90)")
        .params(shop.id(), shop.store1())
        .update();
    try (var crowd = Executors.newFixedThreadPool(20)) {
      var asks =
          Stream.generate(
                  () -> (Callable<Integer>) () -> askPlaces("12 Nguyễn Trãi", phone).getStatus())
              .limit(20)
              .toList();
      for (var answer : crowd.invokeAll(asks)) {
        assertThat(answer.get()).isEqualTo(200);
      }
    }
    assertThat(ASKED).hasSize(10);
    assertThat(
            inTenant(
                shop.id(),
                () -> jdbc.sql("select calls from map_usage").query(Integer.class).single()))
        .isEqualTo(100);
    assertThat(JsonPath.<Object>read(quote("at:3000", phone), "$.fee")).isNull();

    var path = "/api/v1/stores/" + shop.store2() + "/web-shop";
    code = JsonPath.read(ok(put(path), shop.owner(), settings(TIERS, null)), "$.code");
    assertThat(number(quote("at:3000", phone), "$.fee")).isEqualTo(15_000);
  }

  @Test
  void theMapIsAskedOutsideTransactionsAndNothingPrivateLeaks(CapturedOutput output)
      throws Exception {
    okGuest(askPlaces("227 Nguyễn Văn Cừ", phone));
    assertThat(ASKED.peek()).contains("input=227 Nguyễn Văn Cừ, Thành phố Hồ Chí Minh");
    var quote = quote("at:3000", phone);
    quote("status:500", phone);
    assertThat(OPEN_CONNECTIONS).hasSizeGreaterThan(3).containsOnly(0);
    assertThat(quote).doesNotContain("latitude", "10776900", "107769");
    assertThat(okGuest(guest(get(PUBLIC), phone))).doesNotContain("latitude", "1 Lê Lợi");
    okGuest(send(UUID.randomUUID(), phone, measured(token(quote), 65_000, 1)));
    assertThat(output.getAll())
        .contains("Bản đồ không trả lời được")
        .doesNotContain(KEY, "Nguyễn Văn Cừ", "Nguyễn Trãi", "Hẻm 5");
    var audits =
        inTenant(
            shop.id(),
            () -> jdbc.sql("select payload::text from audit_log").query(String.class).list());
    assertThat(String.join("\n", audits)).doesNotContain("Nguyễn Trãi", KEY);
  }

  @Test
  void oldOrdersLoseTheAddressButKeepTheDistance() throws Exception {
    var id = UUID.randomUUID();
    okGuest(send(id, phone, measured(token(quote("at:3000", phone)), 65_000, 1)));
    okGuest(guest(put(PUBLIC + "/orders/" + id + "/cancelled"), phone));
    asAdmin()
        .sql("update web_order set ended_at = now() - interval '31 days' where id = ?")
        .param(id)
        .update();
    okGuest(send(UUID.randomUUID(), phone, order(50_000, "", 1)));
    var old =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select address, address_detail, distance_m from web_order where id = ?")
                    .param(id)
                    .query()
                    .singleRow());
    assertThat(old).containsEntry("distance_m", 3_000);
    assertThat(old.get("address")).isNull();
    assertThat(old.get("address_detail")).isNull();
  }

  @Test
  void placesSharingAnAddressAreToldApartByName() throws Exception {
    var found = okGuest(askPlaces("Chợ Bến Thành", phone));
    assertThat(JsonPath.<List<String>>read(found, "$.places[*].label"))
        .containsExactly(
            "12 Nguyễn Trãi",
            "Cửa Đông - Chợ Bến Thành, Phường Bến Thành",
            "Cửa Nam - Chợ Bến Thành, Phường Bến Thành");
    assertThat(JsonPath.<String>read(quote("gate:2000", phone), "$.address"))
        .isEqualTo("Cửa Nam - Chợ Bến Thành, Phường Bến Thành");
  }

  @Test
  void managersFindTheStoreAndTryAnAddress() throws Exception {
    var found = ok(post(settingsPath() + "/places"), manager, "{\"text\": \"1 Lê Lợi\"}");
    assertThat(JsonPath.<String>read(found, "$[0].label")).isEqualTo("12 Nguyễn Trãi");
    var place = ok(post(settingsPath() + "/place"), manager, "{\"placeId\": \"at:3000\"}");
    assertThat(JsonPath.<String>read(place, "$.region")).isEqualTo("Thành phố Hồ Chí Minh");
    var check = "{\"from\": " + PLACE + ", \"placeId\": \"%s\"}";
    var path = settingsPath() + "/distance-checks";
    assertThat(number(ok(post(path), manager, check.formatted("at:3001")), "$.metres"))
        .isEqualTo(3_001);
    assertThat(refusal(post(path), manager, check.formatted("status:500")))
        .isEqualTo("409 MAPS_UNAVAILABLE");
    assertThat(refusal(post(path), manager, check.formatted("island:0"))).isEqualTo("409 NO_ROUTE");
    assertThat(status(post(path), cashier, check.formatted("at:1"))).isEqualTo(403);
    var stranger = member("MANAGER", shop.store2());
    assertThat(status(post(path), stranger, check.formatted("at:1"))).isIn(403, 404);
    assertThat(status(post(settingsPath() + "/places"), stranger, "{\"text\": \"1 Lê Lợi\"}"))
        .isIn(403, 404);
  }

  private static final String PUBLIC = "/api/v1/public/shop";

  private <T> T inTenantOnly(java.util.function.Supplier<T> work) {
    return vn.omnistock.tenancy.TenantContext.<T, RuntimeException>callAs(shop.id(), work::get);
  }

  private String settingsPath() {
    return inStore("/web-shop");
  }

  private int save(UUID person, String json) throws Exception {
    return status(put(settingsPath()), person, json);
  }

  private static String settings(String tiers, Integer version) {
    return body("DISTANCE", PLACE, tiers, "null", version);
  }

  private static String withoutZones(Integer version) {
    return settings(TIERS, version).replaceFirst("\"zones\": \\[[^]]*]", "\"zones\": []");
  }

  private static String body(
      String feeBy, String place, String tiers, String freeWithin, Integer version) {
    return """
    {"accepting": true, "opensAt": 0, "closesAt": 1440, "pickup": true, "delivery": true,
     "leadMinutes": 0, "minTotal": 0, "freeShipFrom": 200000, "checkStock": false,
     "booking": false, "zones": [{"id": "%s", "name": "Dưới 3 km", "fee": 15000}],
     "feeBy": "%s", "place": %s, "distanceFees": %s, "freeShipWithinKm": %s, "version": %s}\
    """
        .formatted(NEAR, feeBy, place, tiers, freeWithin, version);
  }

  private String measured(String token, long total, int quantity) {
    return order(
        total,
        "\"quote\": \"%s\", \"addressDetail\": \"Hẻm 5, tầng 2\",".formatted(token),
        quantity);
  }

  private String byZone(String token, long total) {
    var quote = token == null ? "" : "\"quote\": \"" + token + "\",";
    return order(total, quote + "\"address\": \"9 Lê Lai\", \"zoneId\": \"" + NEAR + "\",", 1);
  }

  private String order(long total, String where, int quantity) {
    return """
    {"name": "Chị Lan", "phone": "0901234567", %s "total": %d,
     "lines": [{"itemId": "%s", "optionIds": [], "quantity": %d}]}\
    """
        .formatted(where, total, pho, quantity);
  }

  private static String token(String quote) {
    return JsonPath.read(quote, "$.quote");
  }

  private String quote(String placeId, String who) throws Exception {
    return okGuest(askQuote(placeId, who));
  }

  private MockHttpServletResponse askQuote(String placeId, String who) throws Exception {
    return guest(
        json(post(PUBLIC + "/delivery-quotes"), "{\"placeId\": \"" + placeId + "\"}"), who);
  }

  private MockHttpServletResponse askPlaces(String text, String who) throws Exception {
    return guest(json(post(PUBLIC + "/places"), "{\"text\": \"" + text + "\"}"), who);
  }

  private MockHttpServletResponse send(UUID id, String who, String json) throws Exception {
    return guest(json(put(PUBLIC + "/orders/" + id), json), who);
  }

  private static MockHttpServletRequestBuilder json(
      MockHttpServletRequestBuilder request, String json) {
    return request.contentType(MediaType.APPLICATION_JSON).content(json);
  }

  private MockHttpServletResponse guest(MockHttpServletRequestBuilder request, String who)
      throws Exception {
    return mvc.perform(request.header("X-Shop-Code", code).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private static String okGuest(MockHttpServletResponse response) throws Exception {
    return okGuest(response, 200);
  }

  private static String okGuest(MockHttpServletResponse response, int status) throws Exception {
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(status);
    return body;
  }

  private static String refused(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }

  /**
   * Mã địa chỉ nói luôn máy chủ giả phải trả gì: {@code at:3000} là cách 3.000 m. Số mét được nhét
   * vào kinh độ để tới lượt đo đường còn nhận ra.
   */
  private static HttpServer startMap() {
    try {
      var server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
      server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
      server.createContext("/", DistanceFeeIT::answer);
      server.start();
      return server;
    } catch (IOException e) {
      throw new java.io.UncheckedIOException(e);
    }
  }

  private static void answer(HttpExchange exchange) throws IOException {
    var path = exchange.getRequestURI().getPath();
    var query =
        Stream.of(exchange.getRequestURI().getRawQuery().split("&"))
            .map(p -> p.split("=", 2))
            .collect(
                Collectors.toMap(p -> p[0], p -> URLDecoder.decode(p[1], StandardCharsets.UTF_8)));
    ASKED.add(path + "?" + query);
    OPEN_CONNECTIONS.add(pool.getHikariPoolMXBean().getActiveConnections());
    if (!KEY.equals(query.get("key"))) {
      reply(exchange, 401, "{\"message\": \"Unauthorized\"}");
    } else if (path.endsWith("/autocomplete/json")) {
      boolean broken = query.get("input").startsWith("hỏng");
      reply(
          exchange,
          broken ? 503 : 200,
          """
          {"status": "OK", "predictions": [
            {"place_id": "at:3000", "name": "12 Nguyễn Trãi",
             "formatted_address": "12 Nguyễn Trãi"},
            {"place_id": "gate:3100", "name": "Cửa Đông - Chợ Bến Thành",
             "formatted_address": "Phường Bến Thành"},
            {"place_id": "gate:3200", "name": "Cửa Nam - Chợ Bến Thành",
             "formatted_address": "Phường Bến Thành"},
            {"place_id": "gate:3201", "name": "Cửa Nam - Chợ Bến Thành",
             "formatted_address": "Phường Bến Thành"}]}\
          """);
    } else if (path.endsWith("/details/json")) {
      place(exchange, query.get("place_id"));
    } else {
      assertThat(query.get("mode")).isEqualTo("motorcycling");
      assertThat(query.get("origin")).startsWith("10.7769");
      route(exchange, Integer.parseInt(query.get("destination").split("\\.")[2]));
    }
  }

  private static void place(HttpExchange exchange, String id) throws IOException {
    var kind = id.split(":")[0];
    int value = id.contains(":") ? Integer.parseInt(id.split(":")[1]) : 0;
    var where =
        switch (kind) {
          case "at", "gate" -> "10.7769, \"lng\": 106.%06d".formatted(700_000 + value);
          case "short" -> "10.8000, \"lng\": 106.690001";
          case "island" -> "10.7770, \"lng\": 106.690002";
          case "hanoi" -> "21.0285, \"lng\": 105.854200";
          case "status", "slow" -> "";
          default -> null;
        };
    if (kind.equals("slow")) {
      try {
        Thread.sleep(3_500);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      }
    }
    if (where == null) {
      reply(
          exchange, 400, "{\"status\": \"INVALID_REQUEST\", \"error_message\": \"id is invalid\"}");
    } else if (where.isEmpty()) {
      reply(exchange, kind.equals("slow") ? 200 : value, "{}");
    } else {
      reply(
          exchange,
          200,
          """
          {"status": "OK", "result": {"name": "%s", "formatted_address": "%s",
            "address_components": [{"long_name": "Thành phố Hồ Chí Minh",
              "types": ["administrative_area_level_1", "political"]}],
            "geometry": {"location": {"lat": %s}}}}\
          """
              .formatted(
                  kind.equals("gate") ? "Cửa Nam - Chợ Bến Thành" : "12 Nguyễn Trãi",
                  kind.equals("gate") ? "Phường Bến Thành" : "12 Nguyễn Trãi",
                  where));
    }
  }

  private static void route(HttpExchange exchange, int longitude) throws IOException {
    if (longitude == 690_002) {
      reply(exchange, 200, "{\"status\": \"ZERO_RESULTS\", \"routes\": []}");
      return;
    }
    int metres = longitude == 690_001 ? 100 : longitude - 700_000;
    reply(
        exchange,
        200,
        "{\"status\": \"OK\", \"routes\": [{\"legs\": [{\"distance\": {\"value\": %d}}]}]}"
            .formatted(metres));
  }

  private static void reply(HttpExchange exchange, int status, String json) throws IOException {
    var body = json.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().set("Content-Type", "application/json");
    exchange.sendResponseHeaders(status, body.length);
    try (var out = exchange.getResponseBody()) {
      out.write(body);
    }
  }
}
