package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí của docs/specs/INV-7. */
class TransferIT extends ShopIT {
  record Line(UUID item, long quantity) {}

  UUID keeper1;
  UUID keeper2;
  UUID manager1;
  UUID manager2;
  UUID beef;
  UUID beer;

  @BeforeEach
  void oneThousandGramsInTheFirstStore() throws Exception {
    keeper1 = member("WAREHOUSE", shop.store1());
    keeper2 = member("WAREHOUSE", shop.store2());
    manager1 = member("MANAGER", shop.store1());
    manager2 = member("MANAGER", shop.store2());
    beef = addStockItem("Thịt bò", "g");
    beer = addStockItem("Bia", "lon");
    stockUp(shop.store1(), beef, 1_000);
  }

  @Test
  void goodsLeaveAtOnceAndArriveOnlyWhenCounted() throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(shop.store1(), id)), keeper1, sending(shop.store2(), new Line(beef, 400)));
    ok(put(path(shop.store1(), id)), keeper1, sending(shop.store2(), new Line(beef, 400)));
    assertThat(onHand(shop.store1(), beef)).isEqualTo(600);
    assertThat(onHand(shop.store2(), beef)).isZero();
    assertThat(
            refusal(
                put(path(shop.store1(), id)), keeper1, sending(shop.store2(), new Line(beef, 401))))
        .isEqualTo("409 DOCUMENT_REUSED");

    receive(keeper2, id, new Line(beef, 400));
    receive(keeper2, id, new Line(beef, 400));
    assertThat(onHand(shop.store2(), beef)).isEqualTo(400);
    assertThat(refusal(put(receipt(id)), keeper2, counted(new Line(beef, 399))))
        .isEqualTo("409 TRANSFER_CLOSED");
    assertThat(refusal(put(receipt(id)), manager2, counted(new Line(beef, 400))))
        .isEqualTo("409 TRANSFER_CLOSED");
    assertThat(ledgerTotal(shop.store1(), beef)).isEqualTo(600);
    assertThat(ledgerTotal(shop.store2(), beef)).isEqualTo(400);
  }

  @Test
  void whatWentMissingOnTheWayIsWrittenDownByItself() throws Exception {
    cost(shop.store1(), beef, 200_000);
    receive(keeper2, send(400), new Line(beef, 370));
    assertThat(onHand(shop.store2(), beef)).isEqualTo(370);
    assertThat(reportRow(shop.store2(), "transferred")).isEqualTo(400);
    assertThat(reportRow(shop.store2(), "counted")).isEqualTo(-30);
    assertThat(reportRow(shop.store2(), "lostCost")).isEqualTo(6_000);
    assertThat(reportRow(shop.store1(), "transferred")).isEqualTo(-400);
    assertThat(reportRow(shop.store1(), "counted")).isZero();

    receive(keeper2, send(100), new Line(beef, 110));
    assertThat(onHand(shop.store2(), beef)).isEqualTo(480);
    receive(keeper2, send(50), new Line(beef, 0));
    assertThat(onHand(shop.store2(), beef)).isEqualTo(480);
    assertThat(reportRow(shop.store2(), "counted")).isEqualTo(-30 + 10 - 50);
    assertThat(ledgerTotal(shop.store2(), beef)).isEqualTo(480);
  }

  @Test
  void theSenderDoesNotConfirmTheirOwnDelivery() throws Exception {
    var both = member("WAREHOUSE", shop.store1(), shop.store2());
    var id = UUID.randomUUID();
    ok(put(path(shop.store1(), id)), both, sending(shop.store2(), new Line(beef, 10)));
    assertThat(refusal(put(receipt(id)), both, counted(new Line(beef, 10))))
        .isEqualTo("409 OWN_REQUEST");
    assertThat(transfer(shop.store2(), both, id, "canReceive")).isEqualTo(false);
    assertThat(transfer(shop.store2(), keeper2, id, "canReceive")).isEqualTo(true);

    var byOwner = UUID.randomUUID();
    ok(put(path(shop.store1(), byOwner)), shop.owner(), sending(shop.store2(), new Line(beef, 10)));
    receive(shop.owner(), byOwner, new Line(beef, 10));
    assertThat(onHand(shop.store2(), beef)).isEqualTo(10);
  }

  @Test
  void theReceivingKeeperCountsWithoutSeeingWhatWasSent() throws Exception {
    var id = send(437);
    assertThat(transfer(shop.store2(), keeper2, id, "lines[0].sent")).isNull();
    // Số đứng riêng: mã UUID ngẫu nhiên cũng có thể chứa ba chữ số này.
    assertThat(read(list(shop.store2()), keeper2))
        .contains("Thịt bò")
        .doesNotContainPattern("\\b437\\b");
    assertThat(transfer(shop.store2(), manager2, id, "lines[0].sent")).isEqualTo(437);
    assertThat(transfer(shop.store1(), keeper1, id, "lines[0].sent")).isEqualTo(437);
    receive(keeper2, id, new Line(beef, 430));
    assertThat(transfer(shop.store2(), keeper2, id, "lines[0].sent")).isEqualTo(437);
    assertThat(transfer(shop.store2(), keeper2, id, "lines[0].received")).isEqualTo(430);
  }

  @Test
  void aCancelledTransferGoesBack() throws Exception {
    cost(shop.store1(), beef, 200_000);
    var id = send(400);
    assertThat(status(put(cancellation(id)), keeper1, null)).isEqualTo(403);
    assertThat(status(put(cancellation(id)), manager2, null)).isEqualTo(404);
    ok(put(cancellation(id)), manager1, null);
    ok(put(cancellation(id)), manager1, null);
    assertThat(onHand(shop.store1(), beef)).isEqualTo(1_000);
    assertThat(unitCost(shop.store1(), beef)).isEqualTo(200_000);
    assertThat(ledgerTotal(shop.store1(), beef)).isEqualTo(1_000);
    assertThat(refusal(put(receipt(id)), keeper2, counted(new Line(beef, 400))))
        .isEqualTo("409 TRANSFER_CLOSED");

    var done = send(100);
    receive(keeper2, done, new Line(beef, 100));
    assertThat(refusal(put(cancellation(done)), manager1, null)).isEqualTo("409 TRANSFER_CLOSED");
  }

  @Test
  void receivingAndCancellingAtOnceOnlyOneWins() throws Exception {
    var id = send(400);
    var results =
        overlap(
            "stock_transfer",
            id,
            () -> status(put(receipt(id)), keeper2, counted(new Line(beef, 400))),
            () -> status(put(cancellation(id)), manager1, null));
    assertThat(results).containsExactlyInAnyOrder(204, 409);
    assertThat(onHand(shop.store1(), beef) + onHand(shop.store2(), beef)).isEqualTo(1_000);
  }

  @Test
  void theCostTravelsWithTheGoods() throws Exception {
    cost(shop.store1(), beef, 100_000);
    stockUp(shop.store2(), beef, 100);
    cost(shop.store2(), beef, 200_000);
    receive(keeper2, send(300), new Line(beef, 300));
    // (100 × 200đ + 300 × 100đ) / 400
    assertThat(unitCost(shop.store2(), beef)).isEqualTo(125_000);

    // Kho nhận không có gì thì lấy luôn giá của hàng tới.
    stockUp(shop.store1(), beer, 10);
    cost(shop.store1(), beer, 9_000_333);
    var id = UUID.randomUUID();
    ok(put(path(shop.store1(), id)), keeper1, sending(shop.store2(), new Line(beer, 1)));
    receive(keeper2, id, new Line(beer, 1));
    assertThat(unitCost(shop.store2(), beer)).isEqualTo(9_000_333);
  }

  @Test
  void goodsOfUnknownCostKeepTheCostAlreadyThere() throws Exception {
    stockUp(shop.store2(), beef, 100);
    cost(shop.store2(), beef, 200_000);
    receive(keeper2, send(300), new Line(beef, 300));
    assertThat(unitCost(shop.store2(), beef)).isEqualTo(200_000);
  }

  @Test
  void onlyThePeopleOfTheTwoStoresTakePart() throws Exception {
    var id = UUID.randomUUID();
    var body = sending(shop.store2(), new Line(beef, 1));
    assertThat(status(put(path(shop.store1(), id)), keeper2, body)).isEqualTo(404);
    for (var role : List.of("KITCHEN", "CASHIER", "WAITER")) {
      var person = member(role, shop.store1());
      assertThat(status(put(path(shop.store1(), id)), person, body)).isEqualTo(403);
    }
    assertThat(refusal(put(path(shop.store1(), id)), keeper1, sending(shop.store1(), beefLine(1))))
        .isEqualTo("409 SAME_STORE");
    var elsewhere = openShop();
    assertThat(
            status(put(path(shop.store1(), id)), keeper1, sending(elsewhere.store1(), beefLine(1))))
        .isEqualTo(404);
    assertThat(
            status(
                put(path(shop.store1(), id)),
                keeper1,
                sending(shop.store2(), new Line(UUID.randomUUID(), 1))))
        .isEqualTo(404);
    assertThat(status(put(path(shop.store1(), id)), keeper1, sending(shop.store2(), beefLine(0))))
        .isEqualTo(400);
    assertThat(
            status(
                put(path(shop.store1(), id)),
                keeper1,
                sending(shop.store2(), beefLine(1), beefLine(2))))
        .isEqualTo(400);
    assertThat(onHand(shop.store1(), beef)).isEqualTo(1_000);

    var sent = send(5);
    assertThat(status(put(receipt(sent)), keeper1, counted(beefLine(5)))).isEqualTo(404);
    assertThat(status(put(path(shop.store1(), sent) + "/receipt"), manager1, counted(beefLine(5))))
        .isEqualTo(404);
    var third = UUID.randomUUID();
    ok(put("/api/v1/stores/" + third), shop.owner(), "{\"name\": \"Cửa hàng 3\"}");
    var keeper3 = member("WAREHOUSE", third);
    assertThat(JsonPath.<List<Object>>read(read(list(third), keeper3), "$.transfers")).isEmpty();
    assertThat(JsonPath.<List<Object>>read(read(list(third), keeper3), "$.destinations"))
        .hasSize(2);

    var home = shop;
    shop = elsewhere;
    assertThat(
            status(
                put("/api/v1/stores/" + home.store2() + "/stock-transfers/" + sent + "/receipt"),
                elsewhere.owner(),
                counted(beefLine(5))))
        .isEqualTo(404);
    assertThat(
            inTenant(
                elsewhere.id(),
                () -> jdbc.sql("select count(*) from stock_transfer").query(Long.class).single()))
        .isZero();
    shop = home;
  }

  @Test
  void theReceiptNamesExactlyWhatWasSent() throws Exception {
    stockUp(shop.store1(), beer, 10);
    var id = UUID.randomUUID();
    ok(
        put(path(shop.store1(), id)),
        keeper1,
        sending(shop.store2(), beefLine(100), new Line(beer, 3)));
    assertThat(refusal(put(receipt(id)), keeper2, counted(beefLine(100))))
        .isEqualTo("409 LINES_MISMATCH");
    var other = addStockItem("Tôm", "g");
    assertThat(
            refusal(
                put(receipt(id)),
                keeper2,
                counted(beefLine(100), new Line(beer, 3), new Line(other, 1))))
        .isEqualTo("409 LINES_MISMATCH");
    assertThat(onHand(shop.store2(), beef)).isZero();
    // Thứ tự dòng khác nhau không sao.
    receive(keeper2, id, new Line(beer, 3), beefLine(100));
    assertThat(onHand(shop.store2(), beer)).isEqualTo(3);
    assertThat(onHand(shop.store2(), beef)).isEqualTo(100);
  }

  @Test
  void trafficBothWaysAtOnceNeverDeadlocks() throws Exception {
    stockUp(shop.store1(), beer, 1_000);
    stockUp(shop.store2(), beef, 1_000);
    stockUp(shop.store2(), beer, 1_000);
    var there = member("WAREHOUSE", shop.store1(), shop.store2());
    var back = member("WAREHOUSE", shop.store1(), shop.store2());
    var work = new ArrayList<Callable<Integer>>();
    for (int i = 0; i < 12; i++) {
      boolean out = i % 2 == 0;
      var from = out ? shop.store1() : shop.store2();
      var to = out ? shop.store2() : shop.store1();
      // Hai chiều ghi hàng theo thứ tự ngược nhau.
      var lines =
          out
              ? new Line[] {beefLine(7), new Line(beer, 3)}
              : new Line[] {new Line(beer, 3), beefLine(7)};
      work.add(() -> {
        var id = UUID.randomUUID();
        ok(put(path(from, id)), out ? there : back, sending(to, lines));
        return status(put(path(to, id) + "/receipt"), out ? back : there, counted(lines));
      });
    }
    try (var pool = Executors.newFixedThreadPool(6)) {
      for (var done : pool.invokeAll(work)) {
        assertThat(done.get()).isEqualTo(204);
      }
    }
    for (var store : List.of(shop.store1(), shop.store2())) {
      for (var item : List.of(beef, beer)) {
        assertThat(onHand(store, item)).isEqualTo(1_000).isEqualTo(ledgerTotal(store, item));
      }
    }
  }

  @Test
  void theCardNamesTheOtherStoreAndTheListStaysCheap() throws Exception {
    ok(
        put("/api/v1/stores/" + shop.store2()),
        shop.owner(),
        "{\"name\": \"Chi nhánh Hai\", \"version\": 0}");
    receive(keeper2, send(10), beefLine(9));
    var card = read("/api/v1/stores/" + shop.store1() + "/stock/" + beef + "/card", manager1);
    assertThat(JsonPath.<String>read(card, "$.entries[0].kind")).isEqualTo("TRANSFERRED_OUT");
    assertThat(JsonPath.<String>read(card, "$.entries[0].note")).isEqualTo("Chi nhánh Hai");
    var one = statementsFor(() -> read(list(shop.store1()), manager1));
    for (int i = 0; i < 6; i++) {
      receive(keeper2, send(10), beefLine(10));
    }
    assertThat(statementsFor(() -> read(list(shop.store1()), manager1))).isEqualTo(one);
  }

  @Test
  void unreceivedTransfersComeFirstOnEveryPage() throws Exception {
    var first = send(1);
    var closed = send(2);
    ok(put(cancellation(closed)), shop.owner(), null);
    send(3);
    var second = send(4);
    ok(put(cancellation(second)), shop.owner(), null);
    send(5);
    var rows = readInPages(list(shop.store1()), manager1, "$.transfers");
    assertThat(rows)
        .extracting(r -> r.get("status"))
        .containsExactly("SENT", "SENT", "SENT", "CANCELLED", "CANCELLED");
    assertThat(rows.get(2).get("id")).isEqualTo(first.toString());
  }

  @Test
  void everyStepIsAuditedAndNothingCanBeRewritten() throws Exception {
    receive(keeper2, send(10), beefLine(9));
    ok(put(cancellation(send(10))), manager1, null);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            "select action from audit_log where action like 'STOCK_TRANSFER_%'"
                                + " order by seq")
                        .query(String.class)
                        .list()))
        .containsExactly(
            "STOCK_TRANSFER_SENT",
            "STOCK_TRANSFER_RECEIVED",
            "STOCK_TRANSFER_SENT",
            "STOCK_TRANSFER_CANCELLED");
    for (var sql :
        List.of(
            "update stock_transfer_line set sent = 1",
            "update stock_transfer_receipt set received = 1",
            "delete from stock_transfer",
            "update stock_transfer set sent_by = gen_random_uuid()")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasMessageContaining("permission denied");
    }
  }

  private Line beefLine(long quantity) {
    return new Line(beef, quantity);
  }

  private UUID send(long grams) throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(shop.store1(), id)), keeper1, sending(shop.store2(), beefLine(grams)));
    return id;
  }

  private void receive(UUID person, UUID id, Line... lines) throws Exception {
    ok(put(receipt(id)), person, counted(lines));
  }

  private static String list(UUID store) {
    return "/api/v1/stores/" + store + "/stock-transfers";
  }

  private static String path(UUID store, UUID id) {
    return list(store) + "/" + id;
  }

  private String receipt(UUID id) {
    return path(shop.store2(), id) + "/receipt";
  }

  private String cancellation(UUID id) {
    return path(shop.store1(), id) + "/cancellation";
  }

  private static String sending(UUID to, Line... lines) {
    return "{\"toStoreId\": \"%s\", \"lines\": %s}".formatted(to, json(lines));
  }

  private static String counted(Line... lines) {
    return "{\"lines\": %s}".formatted(json(lines));
  }

  private static String json(Line... lines) {
    return List.of(lines).stream()
        .map(l -> "{\"stockItemId\": \"%s\", \"quantity\": %d}".formatted(l.item(), l.quantity()))
        .collect(Collectors.joining(",", "[", "]"));
  }

  private Object transfer(UUID store, UUID person, UUID id, String field) throws Exception {
    return JsonPath.<List<Object>>read(
            read(list(store), person), "$.transfers[?(@.id=='" + id + "')]." + field)
        .getFirst();
  }

  private UUID addStockItem(String name, String unit) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"unit\": \"%s\", \"lowAt\": 0, \"active\": true}"
            .formatted(name, unit));
    return id;
  }

  private void stockUp(UUID store, UUID item, long quantity) throws Exception {
    ok(
        put("/api/v1/stores/" + store + "/stock-documents/" + UUID.randomUUID()),
        shop.owner(),
        "{\"kind\": \"RECEIPT\", \"lines\": %s}".formatted(json(new Line(item, quantity))));
  }

  private Object level(UUID store, UUID item, String field) throws Exception {
    return JsonPath.<List<Object>>read(
            read("/api/v1/stores/" + store + "/stock", shop.owner()),
            "$[?(@.id=='" + item + "')]." + field)
        .getFirst();
  }

  private long onHand(UUID store, UUID item) throws Exception {
    return ((Number) level(store, item, "onHand")).longValue();
  }

  private long unitCost(UUID store, UUID item) throws Exception {
    return ((Number) level(store, item, "unitCost")).longValue();
  }

  /** Phần nghìn đồng. */
  private void cost(UUID store, UUID item, long cost) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "update stock_level set unit_cost = ? where store_id = ? and stock_item_id = ?")
                .params(cost, store, item)
                .update());
  }

  private long reportRow(UUID store, String field) throws Exception {
    var today = BusinessDay.of(Instant.now());
    return number(
        read(
            "/api/v1/stores/" + store + "/stock-report?from=" + today + "&to=" + today,
            shop.owner()),
        "$[0]." + field);
  }

  private long ledgerTotal(UUID store, UUID item) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "select cast(coalesce(sum(quantity), 0) as bigint) from stock_entry"
                        + " where store_id = ? and stock_item_id = ?")
                .params(store, item)
                .query(Long.class)
                .single());
  }
}
