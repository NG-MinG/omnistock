package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/**
 * docs/specs/CHN-7. Áo mã vạch AO-1, tại quán 200.000, trên Shopee 250.000; trong kho theo dõi từng
 * cái.
 */
class ChannelImportIT extends ShopIT {
  private static final Duration DAY = Duration.ofDays(1);

  UUID manager;
  UUID category;
  UUID item;
  UUID drawer;
  UUID shift;

  @BeforeEach
  void openCounter() throws Exception {
    manager = member("MANAGER", shop.store1(), shop.store2());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    item = goods("Áo", 200_000, "AO-1");
    ok(
        put("/api/v1/menu/items/" + item + "/channel-prices/SHOPEE"),
        shop.owner(),
        "{\"price\": 250000}");
    drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    shift = openShift(manager, drawer);
  }

  /** AC4, AC9: ghép "Combo 3" với 3 áo. */
  @Test
  void everyOrderIsSoldStockLeavesOnceAndTheMarketOwes() throws Exception {
    match("sku:COMBO3", item, 3, null);
    var orders = new ArrayList<String>();
    for (int i = 0; i < 41; i++) {
      orders.add(order("SP" + i + "X", line("AO-1", 1, 250_000, item, 1, 250_000L)));
    }
    orders.add(order("COMBO", line("COMBO3", 2, 1_400_000, item, 3, 250_000L)));
    var result = record(UUID.randomUUID(), orders);
    assertThat(states(result)).hasSize(42).containsOnly("RECORDED");
    assertThat(sold()).isEqualTo(41 + 6);
    assertThat(owed()).isEqualTo(41 * 250_000 + 1_400_000);
    assertThat(rows("sales_order where status = 'COMPLETED' and channel = 'SHOPEE'")).isEqualTo(42);

    var combo = view(orderId(result, 41));
    assertThat(JsonPath.<String>read(combo, "$.label")).endsWith("COMBO");
    assertThat(number(combo, "$.total")).isEqualTo(1_400_000);
    assertThat(number(combo, "$.due")).isZero();
    // 1.400.000 / 6 không chia hết: hai dòng, tổng vẫn đúng.
    assertThat(JsonPath.<List<Integer>>read(combo, "$.lines[*].unitPrice"))
        .containsExactly(233_333, 233_334);

    var closed = ok(put(inStore("/shifts/" + shift + "/count")), manager, "{\"countedCash\": 0}");
    assertThat(number(closed, "$.result.expected")).isZero();
    assertThat(number(closed, "$.result.byChannel")).isEqualTo(owed());
  }

  /** AC5. */
  @Test
  void sendingAgainOrImportingTheFileAgainChangesNothing() throws Exception {
    var importId = UUID.randomUUID();
    var batch = List.of(order("AAA1", shirt()), order("AAA2", shirt()));
    var first = record(importId, batch);
    assertThat(record(importId, batch)).isEqualTo(first);
    assertThat(states(record(UUID.randomUUID(), List.of(order("aaa1", shirt())))))
        .containsExactly("ALREADY");
    assertThat(sold()).isEqualTo(2);
    assertThat(owed()).isEqualTo(500_000);
    assertThat(refusal(put(path(importId)), manager, body(3, batch)))
        .isEqualTo("409 IMPORT_REUSED");

    // Đơn gõ tay trước đó cũng được nhận ra.
    ok(
        put(inStore("/counter-sales/" + UUID.randomUUID())),
        manager,
        """
        {"channel": "SHOPEE", "channelCode": "TAY1",
         "lines": [{"itemId": "%s", "optionIds": [], "quantity": 1}]}\
        """
            .formatted(item));
    assertThat(states(record(UUID.randomUUID(), List.of(order("TAY1", shirt())))))
        .containsExactly("ALREADY");
  }

  /** AC5: hai người, hai lần nhập, cùng một file, chồng nhau thật. */
  @Test
  void twoPeopleImportingOneFileMakeOneOrder() throws Exception {
    openShift(shop.owner(), newDrawer(shop.store1()));
    record(UUID.randomUUID(), List.of(order("SEED", shirt())));
    var both =
        overlap(
            "(select store_id as id from order_number) n",
            shop.store1(),
            () -> status(put(path(UUID.randomUUID())), manager, body(0, one("DUP1"))),
            () -> status(put(path(UUID.randomUUID())), shop.owner(), body(0, one("DUP1"))));
    assertThat(both).containsExactly(200, 200);
    assertThat(rows("sales_order where channel_code = 'DUP1'")).isEqualTo(1);
    assertThat(sold()).isEqualTo(2);
    assertThat(owed()).isEqualTo(500_000);
  }

  /** AC5: khác cửa hàng thì không cùng dòng đếm số đơn, chỉ mục duy nhất phân xử. */
  @Test
  void twoStoresImportingOneFileMakeOneOrder() throws Exception {
    openShiftAt(shop.store2(), shop.owner(), newDrawer(shop.store2()));
    var there = "/api/v1/stores/" + shop.store2() + "/channel-imports/" + UUID.randomUUID();
    var importId = UUID.randomUUID();
    // Mở sẵn hai lần nhập, để chỗ gặp nhau là lúc ghi đơn.
    record(importId, one("SEED1"));
    ok(put(there + "/orders"), shop.owner(), body(0, one("SEED2")));
    var answers =
        overlapAtAudit(
            () -> ok(put(path(importId)), manager, body(0, one("DUP2"))),
            () -> ok(put(there + "/orders"), shop.owner(), body(0, one("DUP2"))));
    assertThat(answers.stream().flatMap(a -> states(a).stream()))
        .containsExactlyInAnyOrder("RECORDED", "ALREADY");
    assertThat(rows("sales_order where channel_code = 'DUP2'")).isEqualTo(1);
    assertThat(sold()).isEqualTo(3);
  }

  /** AC6, AC7, AC20 của phần tiền. */
  @Test
  void aBadOrderLeavesNothingAndTheRestAreRecorded() throws Exception {
    var hidden = goods("Quần", 100_000, "QUAN");
    ok(
        put("/api/v1/menu/channel-listings"),
        shop.owner(),
        "{\"itemIds\": [\"%s\"], \"channels\": [\"SHOPEE\"], \"listed\": false}".formatted(hidden));
    var result =
        record(
            UUID.randomUUID(),
            List.of(
                order("GOOD1", shirt()),
                order("BAD1", shirt(), line("LA", 1, 10_000, null, null, null)),
                order("BAD2", shirt(), line("QUAN", 1, 10_000, hidden, 1, 100_000L)),
                order("BAD3", line("AO-1", 1, 250_000, item, 1, 240_000L)),
                order("BAD4", line("AO-1", 1, 0, item, 1, 250_000L)),
                priced("BAD5", 0, 260_000L, shirt()),
                priced("BAD6", 250_000, null, shirt()),
                orderAt("BAD7", Instant.now().plus(DAY.multipliedBy(3)), shirt()),
                order("GOOD2", shirt())));
    assertThat(states(result))
        .containsExactly(
            "RECORDED",
            "REFUSED",
            "REFUSED",
            "REFUSED",
            "REFUSED",
            "REFUSED",
            "REFUSED",
            "REFUSED",
            "RECORDED");
    assertThat(JsonPath.<List<String>>read(result, "$[*].reason"))
        .containsExactly(
            null,
            "NOT_MATCHED",
            "ITEMS_UNAVAILABLE",
            "MATCH_CHANGED",
            "NOTHING_TO_PAY",
            "TOTAL_MISMATCH",
            "NOTHING_TO_PAY",
            "BAD_ORDER_DATE",
            null);
    assertThat(JsonPath.<String>read(result, "$[2].message"))
        .isEqualTo("Quần chưa bật bán trên Shopee");
    assertThat(rows("sales_order")).isEqualTo(2);
    assertThat(sold()).isEqualTo(2);
    assertThat(owed()).isEqualTo(500_000);
    assertThat(rows("audit_log where action = 'CHANNEL_ORDER_IMPORTED'")).isEqualTo(2);
  }

  /** AC6: hỏng sau khi đơn, kho, tiền đã ghi thì tất cả cùng mất. */
  @Test
  void aFailureAtTheLastStepUndoesTheWholeOrder() throws Exception {
    asAdmin()
        .sql(
            """
            create or replace function fail_import() returns trigger language plpgsql as $$
            begin
              if new.action = 'CHANNEL_ORDER_IMPORTED' and new.payload->>'code' = 'BOOM' then
                raise exception 'thử hỏng' using errcode = '23514';
              end if;
              return new;
            end $$\
            """)
        .update();
    asAdmin()
        .sql(
            "create trigger fail_import before insert on audit_log for each row"
                + " execute function fail_import()")
        .update();
    try {
      var result =
          record(UUID.randomUUID(), List.of(order("BOOM", shirt()), order("FINE", shirt())));
      assertThat(states(result)).containsExactly("REFUSED", "RECORDED");
      assertThat(JsonPath.<String>read(result, "$[0].reason")).isEqualTo("TRY_AGAIN");
    } finally {
      asAdmin().sql("drop trigger fail_import on audit_log").update();
    }
    assertThat(rows("sales_order")).isEqualTo(1);
    assertThat(rows("payment")).isEqualTo(1);
    assertThat(sold()).isEqualTo(1);
    assertThat(owed()).isEqualTo(250_000);
  }

  /** AC7, AC8. */
  @Test
  void aListingIsKnownByItsMatchOrItsBarcodeNeverByItsName() throws Exception {
    var seen = preview(List.of(), listing("AO-1", "Tên khác hẳn"), listing("SP-X", "Áo"));
    assertThat(JsonPath.<String>read(seen, "$.listings[0].itemId")).isEqualTo(item.toString());
    assertThat(number(seen, "$.listings[0].listPrice")).isEqualTo(250_000);
    assertThat(JsonPath.<Object>read(seen, "$.listings[0].version")).isNull();
    assertThat(JsonPath.<Object>read(seen, "$.listings[1].itemId")).isNull();

    var key = JsonPath.<String>read(seen, "$.listings[1].code");
    var other = line("SP-X", 1, 250_000, null, null, null);
    var importId = UUID.randomUUID();
    var unmatched = order("AAA1", other);
    assertThat(states(record(importId, List.of(unmatched)))).containsExactly("REFUSED");
    match(key, item, 1, null);
    assertThat(JsonPath.<List<String>>read(record(importId, List.of(unmatched)), "$[*].reason"))
        .as("người nhập chưa thấy phần ghép mới")
        .containsExactly("MATCH_CHANGED");
    assertThat(
            states(
                record(
                    importId, List.of(order("AAA1", line("SP-X", 1, 250_000, item, 1, 250_000L))))))
        .containsExactly("RECORDED");

    // Ghép tay thắng mã vạch.
    var trousers = goods("Quần", 100_000, "QUAN");
    match("sku:AO-1", trousers, 2, null);
    var again = preview(List.of(), listing("AO-1", null));
    assertThat(JsonPath.<String>read(again, "$.listings[0].itemName")).isEqualTo("Quần");
    assertThat(number(again, "$.listings[0].pieces")).isEqualTo(2);
  }

  /** Quy tắc 13. */
  @Test
  void changingAMatchKeepsWhoDidItAndRefusesStaleEdits() throws Exception {
    match("sku:X", item, 1, null);
    match("sku:X", item, 1, null);
    assertThat(rows("audit_log where action = 'CHANNEL_ITEM_MATCHED'")).isEqualTo(1);
    assertThat(refusal(put(items()), manager, matching("sku:X", item, 2, null)))
        .isEqualTo("409 EDIT_CONFLICT");
    match("sku:X", item, 2, 0);
    var list = read(items(), shop.owner());
    assertThat(number(list, "$[0].quantity")).isEqualTo(2);
    assertThat(JsonPath.<String>read(list, "$[0].itemName")).isEqualTo("Áo");
    assertThat(
            rows(
                "audit_log where action = 'CHANNEL_ITEM_MATCHED'"
                    + " and payload->'from'->>'quantity' = '1'"
                    + " and payload->'to'->>'quantity' = '2'"))
        .isEqualTo(1);
    // Ghép ở Shopee không áp cho TikTok Shop.
    assertThat(read("/api/v1/menu/channel-items/TIKTOK_SHOP", shop.owner())).isEqualTo("[]");
    assertThat(refusal(get("/api/v1/menu/channel-items/LAZADA"), shop.owner(), null))
        .isEqualTo("400 NOT_IMPORTABLE");
  }

  /** AC11 và quy tắc 9, 19. */
  @Test
  void theFilePriceIsChargedAndTheChannelPriceIsKept() throws Exception {
    var ordered = Instant.now().minus(DAY.multipliedBy(2)).truncatedTo(ChronoUnit.SECONDS);
    var result =
        record(
            UUID.randomUUID(),
            List.of(
                whole(
                    "AAA1",
                    ordered,
                    20_000,
                    200_000L,
                    line("AO-1", 1, 200_000, item, 1, 250_000L))));
    ok(
        put("/api/v1/menu/items/" + item + "/channel-prices/SHOPEE"),
        shop.owner(),
        "{\"price\": 300000}");
    var order = view(orderId(result, 0));
    assertThat(number(order, "$.lines[0].unitPrice")).isEqualTo(200_000);
    assertThat(number(order, "$.lines[0].channelListPrice")).isEqualTo(250_000);
    assertThat(number(order, "$.total")).isEqualTo(180_000);
    assertThat(JsonPath.<String>read(order, "$.discounts[0].note"))
        .isEqualTo("Voucher shop trên sàn");
    assertThat(JsonPath.<String>read(order, "$.channelOrderedAt")).isEqualTo(ordered.toString());
    assertThat(JsonPath.<String>read(order, "$.businessDate"))
        .isEqualTo(BusinessDay.of(Instant.now()).toString());
    assertThat(owed()).isEqualTo(180_000);
  }

  /** AC12. */
  @Test
  void pricesFarBelowTheChannelRaiseOneAlertPerImport() throws Exception {
    var importId = UUID.randomUUID();
    record(importId, List.of(order("AAA1", line("AO-1", 1, 177_500, item, 1, 250_000L))));
    assertThat(alerts(shop.owner())).as("thấp hơn 29%").isEmpty();
    record(importId, List.of(order("AAA2", line("AO-1", 1, 175_000, item, 1, 250_000L))));
    // Voucher làm cả đơn thấp hơn 40% dù giá dòng vẫn đúng.
    record(importId, List.of(priced("AAA3", 100_000, null, shirt())));
    var raised = read(inStore("/risk-alerts"), shop.owner());
    assertThat(alerts(shop.owner())).containsExactly("CHANNEL_PRICE_LOW");
    assertThat(number(raised, "$[0].hits")).isEqualTo(2);
    assertThat(number(raised, "$[0].amount")).isEqualTo(175_000);
    assertThat(number(raised, "$[0].usual")).isEqualTo(400);
    assertThat(alerts(manager)).as("người nhập không thấy cảnh báo về mình").isEmpty();
    // Gửi lại không cộng thêm.
    record(importId, List.of(order("AAA2", line("AO-1", 1, 175_000, item, 1, 250_000L))));
    assertThat(number(read(inStore("/risk-alerts"), shop.owner()), "$[0].hits")).isEqualTo(2);
  }

  /** AC13, AC14: xem trước không ghi gì. */
  @Test
  void thePreviewTellsWhatIsKnownAndWhatIsOld() throws Exception {
    record(UUID.randomUUID(), one("AAA1"));
    var before = rows("audit_log");
    var seen =
        preview(
            List.of(
                placed("aaa1", Instant.now()),
                placed("AAA2", Instant.now().minus(DAY.multipliedBy(6))),
                placed("AAA3", Instant.now().minus(DAY.multipliedBy(8)))),
            listing("AO-1", null));
    assertThat(JsonPath.<List<Boolean>>read(seen, "$.orders[*].old"))
        .containsExactly(false, false, true);
    assertThat(JsonPath.<String>read(seen, "$.orders[0].existing.label")).contains("AAA1");
    assertThat(JsonPath.<Boolean>read(seen, "$.orders[0].existing.returned")).isFalse();
    assertThat(JsonPath.<Object>read(seen, "$.orders[1].existing")).isNull();
    assertThat(number(seen, "$.lowPercent")).isEqualTo(30);
    assertThat(rows("audit_log")).isEqualTo(before);
    assertThat(sold()).isEqualTo(1);

    var elsewhere =
        ok(
            post("/api/v1/stores/" + shop.store2() + "/channel-imports/preview"),
            manager,
            previewBody(List.of(placed("AAA1", Instant.now())), listing("AO-1", null)));
    assertThat(JsonPath.<Object>read(elsewhere, "$.orders[0].existing.orderId")).isNull();
  }

  /** AC15. */
  @Test
  void onlyManagersWithAnOpenShiftMayImport() throws Exception {
    for (var role : List.of("CASHIER", "WAITER", "KITCHEN", "WAREHOUSE")) {
      var person = member(role, shop.store1());
      assertThat(status(put(path(UUID.randomUUID())), person, body(0, one("AAA1"))))
          .as(role)
          .isEqualTo(403);
      assertThat(
              status(
                  post(inStore("/channel-imports/preview")),
                  person,
                  previewBody(List.of(placed("AAA1", Instant.now())), listing("AO-1", null))))
          .as(role)
          .isEqualTo(403);
      assertThat(status(get(items()), person, null)).as(role).isEqualTo(403);
    }
    assertThat(refusal(put(path(UUID.randomUUID())), shop.owner(), body(0, one("AAA1"))))
        .isEqualTo("409 NO_OPEN_SHIFT");
    var branch = member("MANAGER", shop.store2());
    assertThat(status(put(path(UUID.randomUUID())), branch, body(0, one("AAA1")))).isEqualTo(404);
    assertThat(status(put(items()), branch, matching("sku:X", item, 1, null)))
        .as("ghép hàng áp cho mọi cửa hàng")
        .isEqualTo(403);

    var mine = path(UUID.randomUUID());
    var foreignItem = item;
    assertThat(rows("channel_import")).isZero();
    assertThat(rows("sales_order")).isZero();
    shop = openShop();
    assertThat(status(put(mine), shop.owner(), body(0, one("AAA1")))).isEqualTo(404);
    assertThat(status(put(items()), shop.owner(), matching("sku:X", foreignItem, 1, null)))
        .isEqualTo(404);
  }

  /** Quy tắc 15: hàng báo hết vẫn ghi được, vì đã bán trên sàn rồi. */
  @Test
  void soldOutGoodsAreStillRecorded() throws Exception {
    ok(put(inStore("/menu/items/" + item + "/sold-out")), manager, "{\"soldOut\": true}");
    assertThat(states(record(UUID.randomUUID(), one("AAA1")))).containsExactly("RECORDED");
  }

  @Test
  void malformedRequestsAreRefused() throws Exception {
    for (var bad :
        List.of(
            body(0, List.of()),
            body(-1, one("AAA1")),
            body(0, List.of(order("AAA1", shirt()), order("aaa1", shirt()))),
            body(0, one("5,76E+17")),
            body(0, List.of(order("AAA1", line("AO-1", 0, 1, item, 1, 250_000L)))),
            body(0, List.of(order("AAA1", line("AO-1", 1, -1, item, 1, 250_000L)))),
            body(0, List.of(order("AAA1", line(" ", 1, 1, item, 1, 250_000L)))),
            body(
                0,
                IntStream.range(0, 51).mapToObj(i -> order("SP" + i + "X", shirt())).toList()))) {
      assertThat(status(put(path(UUID.randomUUID())), manager, bad)).as(bad).isEqualTo(400);
    }
    assertThat(
            refusal(
                put(path(UUID.randomUUID())),
                manager,
                body(0, one("A12")).replace("SHOPEE", "GRABFOOD")))
        .isEqualTo("400 NOT_IMPORTABLE");
  }

  /** AC16: đơn nhập vào được chuyến tiền sàn trả như đơn gõ tay. */
  @Test
  void importedOrdersAreSettledByAPayout() throws Exception {
    var made = record(UUID.randomUUID(), List.of(order("AAA1", shirt()), order("AAA2", shirt())));
    var waiting = read(inStore("/channel-accounts/SHOPEE"), manager);
    assertThat(JsonPath.<List<String>>read(waiting, "$.orders[*].label"))
        .hasSize(2)
        .anyMatch(l -> l.endsWith("AAA1"))
        .anyMatch(l -> l.endsWith("AAA2"));
    ok(
        put(inStore("/channel-payouts/" + UUID.randomUUID())),
        manager,
        """
        {"channel": "SHOPEE", "orderIds": ["%s", "%s"], "owed": 500000, "received": 450000,
         "paidOn": "%s"}\
        """
            .formatted(orderId(made, 0), orderId(made, 1), BusinessDay.of(Instant.now())));
    assertThat(owed()).isZero();
  }

  /** AC17: một lô 50 đơn không làm mỗi đơn tốn thêm câu lệnh. */
  @Test
  void eachOrderCostsTheSameInALargeBatch() throws Exception {
    record(UUID.randomUUID(), one("WARM"));
    long one = statementsFor(() -> record(UUID.randomUUID(), one("AAA0")));
    var batch =
        IntStream.range(1, 51).mapToObj(i -> order("AAA" + i, shirt(), shirt(), shirt())).toList();
    var started = System.nanoTime();
    long fifty = statementsFor(() -> record(UUID.randomUUID(), batch));
    assertThat(fifty).isLessThan(one * 50);
    // 500 đơn là mười lô như thế này, phải xong dưới 60 giây.
    assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(6));
  }

  private UUID goods(String name, long price, String barcode) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": ["%s"]}}\
        """
            .formatted(category, name, price, barcode));
    return id;
  }

  private UUID newDrawer(UUID store) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stores/" + store + "/drawers/" + id),
        shop.owner(),
        "{\"name\": \"Quầy 2\", \"active\": true}");
    return id;
  }

  private UUID openShift(UUID person, UUID at) throws Exception {
    return openShiftAt(shop.store1(), person, at);
  }

  private UUID openShiftAt(UUID store, UUID person, UUID at) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stores/" + store + "/shifts/" + id),
        person,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(at));
    return id;
  }

  private String path(UUID importId) {
    return inStore("/channel-imports/" + importId + "/orders");
  }

  private static String items() {
    return "/api/v1/menu/channel-items/SHOPEE";
  }

  private void match(String code, UUID to, int quantity, Integer version) throws Exception {
    ok(put(items()), manager, matching(code, to, quantity, version));
  }

  private static String matching(String code, UUID to, int quantity, Integer version) {
    return """
    {"items": [{"code": "%s", "label": "Trên sàn", "itemId": "%s", "quantity": %d,
                "version": %s}]}\
    """
        .formatted(code, to, quantity, version);
  }

  private String record(UUID importId, List<String> orders) throws Exception {
    return ok(put(path(importId)), manager, body(0, orders));
  }

  private static String body(int skipped, List<String> orders) {
    return "{\"channel\": \"SHOPEE\", \"skipped\": %d, \"orders\": [%s]}"
        .formatted(skipped, String.join(",", orders));
  }

  private List<String> one(String code) {
    return List.of(order(code, shirt()));
  }

  private String shirt() {
    return line("AO-1", 1, 250_000, item, 1, 250_000L);
  }

  private static String order(String code, String... lines) {
    return orderAt(code, Instant.now(), lines);
  }

  private static String orderAt(String code, Instant at, String... lines) {
    return whole(code, at, 0, null, lines);
  }

  private static String priced(String code, long voucher, Long stated, String... lines) {
    return whole(code, Instant.now(), voucher, stated, lines);
  }

  private static String whole(String code, Instant at, long voucher, Long stated, String... lines) {
    return """
    {"id": "%s", "code": "%s", "orderedAt": "%s", "voucher": %d, "statedTotal": %s,
     "lines": [%s]}\
    """
        .formatted(UUID.randomUUID(), code, at, voucher, stated, String.join(",", lines));
  }

  private static String line(
      String sku, int quantity, long amount, UUID seen, Integer pieces, Long listPrice) {
    return """
    {"listing": {"sku": "%s"}, "quantity": %d, "amount": %d, "itemId": %s, "pieces": %s,
     "listPrice": %s}\
    """
        .formatted(
            sku, quantity, amount, seen == null ? null : "\"" + seen + "\"", pieces, listPrice);
  }

  private String preview(List<String> placed, String... listings) throws Exception {
    return ok(
        post(inStore("/channel-imports/preview")),
        manager,
        previewBody(placed.isEmpty() ? List.of(placed("NONE", Instant.now())) : placed, listings));
  }

  private static String previewBody(List<String> placed, String... listings) {
    return "{\"channel\": \"SHOPEE\", \"orders\": [%s], \"listings\": [%s]}"
        .formatted(String.join(",", placed), String.join(",", listings));
  }

  private static String placed(String code, Instant at) {
    return "{\"code\": \"%s\", \"orderedAt\": \"%s\"}".formatted(code, at);
  }

  private static String listing(String sku, String name) {
    return "{\"sku\": \"%s\", \"name\": %s}"
        .formatted(sku, name == null ? null : "\"" + name + "\"");
  }

  private static List<String> states(String result) {
    return JsonPath.read(result, "$[*].state");
  }

  private static UUID orderId(String result, int at) {
    return UUID.fromString(JsonPath.read(result, "$[" + at + "].orderId"));
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), manager);
  }

  private List<String> alerts(UUID person) throws Exception {
    return JsonPath.read(read(inStore("/risk-alerts"), person), "$[*].rule");
  }

  private long owed() throws Exception {
    var accounts = read(inStore("/channel-accounts"), manager);
    return JsonPath.<List<Number>>read(accounts, "$[*].owed").stream()
        .mapToLong(Number::longValue)
        .sum();
  }

  private long rows(String table) {
    return inTenant(shop.id(), () -> count(table));
  }

  /** Số áo sổ kho ghi là đã bán. */
  private long sold() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "select coalesce(-sum(quantity), 0) from stock_entry"
                        + " where kind = 'SOLD' and menu_item_id = ?")
                .param(item)
                .query(Long.class)
                .single());
  }
}
