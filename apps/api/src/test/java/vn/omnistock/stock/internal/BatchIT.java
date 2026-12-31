package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/INV-4. */
class BatchIT extends ShopIT {
  static final String JUNE = "2027-06-01";
  static final String JULY = "2027-07-01";

  UUID keeper;
  UUID manager;
  UUID cook;
  UUID milk;

  @BeforeEach
  void milkWithExpiry() throws Exception {
    keeper = member("WAREHOUSE", shop.store1());
    manager = member("MANAGER", shop.store1());
    cook = member("KITCHEN", shop.store1());
    milk = addStockItem("Sữa tươi", true);
  }

  @Test
  void whatLeftTheShelfIsTakenFromTheBatchExpiringFirst() throws Exception {
    receive(milk, 20, JULY);
    receive(milk, 10, JUNE);
    assertThat(left()).containsExactly(Map.entry(JUNE, 10), Map.entry(JULY, 20));

    issue(4);
    assertThat(left()).containsExactly(Map.entry(JUNE, 6), Map.entry(JULY, 20));
    issue(8);
    assertThat(left()).containsExactly(Map.entry(JULY, 18));
  }

  @Test
  void aBatchThatRanOutStaysGoneWhenNewStockArrives() throws Exception {
    receive(milk, 10, JUNE);
    receive(milk, 20, JULY);
    issue(12);
    receive(milk, 12, null);
    assertThat(left()).containsExactly(Map.entry(JULY, 18));
    issue(12); // hàng không rõ hạn ra trước
    assertThat(left()).containsExactly(Map.entry(JULY, 18));
  }

  @Test
  void writingOffExpiredStockClearsTheExpiredBatchFirst() throws Exception {
    receive(milk, 5, "2026-01-01");
    receive(milk, 20, JULY);
    receive(milk, 7, null);
    var id = UUID.randomUUID();
    var path = store(shop.store1()) + "/stock-documents/" + id;
    ok(
        put(path),
        keeper,
        "{\"kind\": \"ISSUE\", \"reason\": \"EXPIRED\", \"lines\": [%s]}"
            .formatted(line(milk, 5, null)));
    assertThat(left()).hasSize(2);
    ok(put(path + "/decision"), manager, "{\"approve\": true}");
    assertThat(left()).containsExactly(Map.entry(JULY, 20));
  }

  @Test
  void whatWasSoldBeforeADeliveryIsNotTakenFromIt() throws Exception {
    receive(milk, 10, JULY);
    issue(10);
    receive(milk, 5, JUNE);
    assertThat(left()).containsExactly(Map.entry(JUNE, 5));
  }

  @Test
  void aDishCancelledBeforeCookingBringsItsBatchBack() throws Exception {
    var dish = addItem("Trà sữa", 30_000);
    ok(
        put("/api/v1/recipes/" + dish),
        shop.owner(),
        "{\"target\": \"ITEM\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 10}]}"
            .formatted(milk));
    receive(milk, 10, JUNE);
    receive(milk, 20, JULY);
    var line = sell(dish);
    assertThat(left()).containsExactly(Map.entry(JULY, 20));
    cancel(line);
    assertThat(left()).containsExactly(Map.entry(JUNE, 10), Map.entry(JULY, 20));
  }

  @Test
  void aBatchSeenOnTheShelfOutranksTheEstimate() throws Exception {
    receive(milk, 10, JUNE);
    receive(milk, 10, JULY);
    ok(put(batch(UUID.randomUUID())), keeper, dated(milk, 4, "2027-05-01"));
    assertThat(left())
        .containsExactly(Map.entry("2027-05-01", 4), Map.entry(JUNE, 6), Map.entry(JULY, 10));
    var empty = addStockItem("Sữa chua", true);
    assertThat(refusal(put(batch(UUID.randomUUID())), keeper, dated(empty, 1, JUNE)))
        .isEqualTo("409 OUT_OF_STOCK");
  }

  @Test
  void stockWithoutADateLeavesFirstAndNegativeStockHasNoBatches() throws Exception {
    receive(milk, 5, null);
    receive(milk, 10, JUNE);
    issue(5);
    assertThat(left()).containsExactly(Map.entry(JUNE, 10));
    issue(30);
    assertThat(left()).isEmpty();
  }

  @Test
  void sendingAReceiptTwiceMakesOneBatch() throws Exception {
    var path = store(shop.store1()) + "/stock-documents/" + UUID.randomUUID();
    ok(put(path), keeper, receipt(milk, 10, JUNE));
    ok(put(path), keeper, receipt(milk, 10, JUNE));
    assertThat(left()).containsExactly(Map.entry(JUNE, 10));
    assertThat(refusal(put(path), keeper, receipt(milk, 10, JULY)))
        .isEqualTo("409 DOCUMENT_REUSED");
  }

  @Test
  void stockAlreadyOnTheShelfCanBeDated() throws Exception {
    receive(milk, 10, null);
    var id = UUID.randomUUID();
    ok(put(batch(id)), keeper, dated(milk, 4, JUNE));
    ok(put(batch(id)), keeper, dated(milk, 4, JUNE));
    assertThat(left()).containsExactly(Map.entry(JUNE, 4));
    assertThat(refusal(put(batch(id)), keeper, dated(milk, 5, JUNE)))
        .isEqualTo("409 DOCUMENT_REUSED");
    assertThat(auditCount("STOCK_BATCH_NOTED")).isEqualTo(1);
    assertThat(status(put(batch(UUID.randomUUID())), cook, dated(milk, 1, JUNE))).isEqualTo(403);
    assertThat(refusal(put(batch(UUID.randomUUID())), keeper, dated(UUID.randomUUID(), 1, JUNE)))
        .isEqualTo("404 NOT_FOUND");
  }

  @Test
  void onlyReceiptsCarryADateAndTheYearMustMakeSense() throws Exception {
    var path = store(shop.store1()) + "/stock-documents/";
    var issue = receipt(milk, 1, JUNE).replace("\"RECEIPT\"", "\"ISSUE\", \"reason\": \"EXPIRED\"");
    var count = receipt(milk, 1, JUNE).replace("RECEIPT", "COUNT");
    for (var body : List.of(issue, count, receipt(milk, 1, "0202-06-01"))) {
      assertThat(refusal(put(path + UUID.randomUUID()), keeper, body))
          .isEqualTo("400 VALIDATION_FAILED");
    }
    assertThat(refusal(put(batch(UUID.randomUUID())), keeper, dated(milk, 1, "2101-01-01")))
        .isEqualTo("400 VALIDATION_FAILED");
  }

  @Test
  void movedStockIsDatedByWhatWasActuallyReceived() throws Exception {
    receive(milk, 10, JUNE);
    var other = member("WAREHOUSE", shop.store2());
    var transfer = "/stock-transfers/" + UUID.randomUUID();
    ok(
        put(store(shop.store1()) + transfer),
        keeper,
        "{\"toStoreId\": \"%s\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 6}]}"
            .formatted(shop.store2(), milk));
    ok(
        put(store(shop.store2()) + transfer + "/receipt"),
        other,
        "{\"lines\": [%s]}".formatted(line(milk, 5, JUNE)));
    assertThat(left()).containsExactly(Map.entry(JUNE, 4));
    assertThat(left(shop.store2())).containsExactly(Map.entry(JUNE, 5));
  }

  @Test
  void thosePeopleWhoCountDoNotSeeHowMuchIsLeft() throws Exception {
    receive(milk, 10, JUNE);
    for (var person : List.of(keeper, cook)) {
      var seen = read(store(shop.store1()) + "/stock-batches", person);
      assertThat(JsonPath.<String>read(seen, "$[0].expiresOn")).isEqualTo(JUNE);
      assertThat(JsonPath.<@Nullable Object>read(seen, "$[0].left")).isNull();
      assertThat(JsonPath.<Map<String, @Nullable Object>>read(seen, "$[0]").values())
          .noneMatch(Number.class::isInstance);
    }
    assertThat(status(get(store(shop.store1()) + "/stock-batches"), member("CASHIER"), null))
        .isEqualTo(403);
  }

  @Test
  void removingABatchLeavesTheStockAlone() throws Exception {
    receive(milk, 10, JUNE);
    var id = UUID.randomUUID();
    ok(put(batch(id)), keeper, dated(milk, 3, JULY));
    assertThat(status(put(batch(id) + "/removal"), keeper, null)).isEqualTo(403);
    ok(put(batch(id) + "/removal"), manager, null);
    ok(put(batch(id) + "/removal"), manager, null);
    assertThat(left()).containsExactly(Map.entry(JUNE, 10));
    assertThat(auditCount("STOCK_BATCH_REMOVED")).isEqualTo(1);
    assertThat(refusal(put(batch(UUID.randomUUID()) + "/removal"), manager, null))
        .isEqualTo("404 NOT_FOUND");
    assertThat(
            refusal(
                put(store(shop.store2()) + "/stock-batches/" + id + "/removal"),
                shop.owner(),
                null))
        .isEqualTo("404 NOT_FOUND");
  }

  @Test
  void theDatabaseKeepsEveryBatchAsWritten() throws Exception {
    receive(milk, 10, JUNE);
    for (var change :
        List.of(
            "delete from stock_batch",
            "update stock_batch set quantity = 1",
            "update stock_batch set expires_on = '2030-01-01'")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(change).update()))
          .hasStackTraceContaining("permission denied");
    }
    long seenElsewhere =
        inTenant(
            UUID.randomUUID(),
            () -> jdbc.sql("select count(*) from stock_batch").query(Long.class).single());
    assertThat(seenElsewhere).isZero();
  }

  @Test
  void onlyTrackedItemsAreListedAndSilenceKeepsTheSetting() throws Exception {
    receive(milk, 10, JUNE);
    saveItem(milk, "Sữa tươi", "\"tracksExpiry\": false, \"version\": 0");
    assertThat(left()).isEmpty();
    saveItem(milk, "Sữa tươi", "\"tracksExpiry\": true, \"version\": 1");
    saveItem(milk, "Sữa tươi không đường", "\"version\": 2");
    assertThat(left()).containsExactly(Map.entry(JUNE, 10));
  }

  @Test
  void theListCostsTheSameForOneBatchOrMany() throws Exception {
    receive(milk, 10, JUNE);
    long one = statementsFor(() -> left());
    for (int i = 0; i < 5; i++) {
      receive(addStockItem("Hàng " + i, true), 10, JULY);
      receive(milk, 1, JULY);
    }
    assertThat(statementsFor(() -> left())).isEqualTo(one);
  }

  @Test
  void aDeliveryAndARemovalAtOnceBothGoThrough() throws Exception {
    receive(milk, 10, JUNE);
    var id = UUID.randomUUID();
    ok(put(batch(id)), keeper, dated(milk, 3, "2027-05-01"));
    var path = store(shop.store1()) + "/stock-documents/" + UUID.randomUUID();
    assertThat(
            overlapAtAudit(
                () -> status(put(path), keeper, receipt(milk, 5, JULY)),
                () -> status(put(batch(id) + "/removal"), manager, null)))
        .containsExactlyInAnyOrder(200, 204);
    assertThat(left()).containsExactly(Map.entry(JUNE, 10), Map.entry(JULY, 5));
  }

  private UUID sell(UUID dish) throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"1\", \"position\": 0, \"active\": true}");
    var opened =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            shop.owner(),
            "{\"tableId\": \"%s\"}".formatted(table));
    var order = inStore("/orders/" + JsonPath.<String>read(opened, "$.orderId"));
    ok(
        put(order + "/rounds/" + UUID.randomUUID()),
        shop.owner(),
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": []}]}".formatted(dish));
    return UUID.fromString(JsonPath.read(read(order, shop.owner()), "$.lines[0].id"));
  }

  private void cancel(UUID line) throws Exception {
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        manager,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(
        put(inStore("/cancel-requests/" + request + "/decision")),
        shop.owner(),
        "{\"approve\": true}");
  }

  private long auditCount(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = ?")
                .param(action)
                .query(Long.class)
                .single());
  }

  private List<Map.Entry<String, Integer>> left() throws Exception {
    return left(shop.store1());
  }

  private List<Map.Entry<String, Integer>> left(UUID store) throws Exception {
    return JsonPath.<List<Map<String, Object>>>read(
            read(store(store) + "/stock-batches", shop.owner()), "$")
        .stream()
        .map(b -> Map.entry((String) b.get("expiresOn"), (Integer) b.get("left")))
        .toList();
  }

  private static String store(UUID id) {
    return "/api/v1/stores/" + id;
  }

  private String batch(UUID id) {
    return store(shop.store1()) + "/stock-batches/" + id;
  }

  private static String line(UUID item, long quantity, @Nullable String expiresOn) {
    return "{\"stockItemId\": \"%s\", \"quantity\": %d, \"expiresOn\": %s}"
        .formatted(item, quantity, expiresOn == null ? "null" : "\"" + expiresOn + "\"");
  }

  private static String dated(UUID item, long quantity, String expiresOn) {
    return line(item, quantity, expiresOn);
  }

  private static String receipt(UUID item, long quantity, @Nullable String expiresOn) {
    return "{\"kind\": \"RECEIPT\", \"lines\": [%s]}".formatted(line(item, quantity, expiresOn));
  }

  private void receive(UUID item, long quantity, @Nullable String expiresOn) throws Exception {
    ok(
        put(store(shop.store1()) + "/stock-documents/" + UUID.randomUUID()),
        keeper,
        receipt(item, quantity, expiresOn));
  }

  private void issue(long quantity) throws Exception {
    ok(
        put(store(shop.store1()) + "/stock-documents/" + UUID.randomUUID()),
        shop.owner(),
        "{\"kind\": \"ISSUE\", \"reason\": \"INTERNAL_USE\", \"lines\": [%s]}"
            .formatted(line(milk, quantity, null)));
  }

  private UUID addStockItem(String name, boolean tracksExpiry) throws Exception {
    var id = UUID.randomUUID();
    saveItem(id, name, "\"tracksExpiry\": " + tracksExpiry);
    return id;
  }

  private void saveItem(UUID id, String name, String extra) throws Exception {
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"unit\": \"hộp\", \"lowAt\": 0, \"active\": true, %s}"
            .formatted(name, extra));
  }
}
