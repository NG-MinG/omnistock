package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC14 của docs/specs/INV-1. */
class StockIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID waiter;
  UUID kitchen;
  UUID manager;
  UUID keeper;
  UUID beef;
  UUID beer;
  UUID extraBeef;
  UUID pho;
  UUID session;
  UUID order;

  @BeforeEach
  void phoUsesBeef() throws Exception {
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    manager = member("MANAGER", shop.store1());
    keeper = member("WAREHOUSE", shop.store1());
    beef = addStockItem("Thịt bò", "g");
    beer = addStockItem("Bia", "lon");
    var group = UUID.randomUUID();
    extraBeef = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + group),
        shop.owner(),
        """
        {"name": "Thêm", "minSelect": 0, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Thêm bò", "price": 20000}]}\
        """
            .formatted(extraBeef));
    pho = addItem("Phở", 50_000, group);
    recipe(pho, "ITEM", beef, 100, null);
    recipe(extraBeef, "OPTION", beef, 50, null);
    order = openTable("Bàn 1");
  }

  @Test
  void sendingToTheKitchenTakesIngredientsOnce() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    var round = UUID.randomUUID();
    ok(put(round(order, round)), waiter, lines(pho, 2, extraBeef));
    ok(put(round(order, round)), waiter, lines(pho, 2, extraBeef));
    assertThat(onHand(beef)).isEqualTo(700);
    assertThat(ledgerTotal(beef)).isEqualTo(700);
  }

  @Test
  void guestsOrderingMoreThanTheBookHasStillGetServed() throws Exception {
    send(pho, 3);
    assertThat(onHand(beef)).isEqualTo(-300);
    var plain = addItem("Trà đá", 5_000);
    send(plain, 5);
    assertThat(onHand(beef)).isEqualTo(-300);
    assertThat(JsonPath.<List<String>>read(stock(shop.owner()), "$[?(@.id=='" + beef + "')].state"))
        .containsExactly("OUT");
  }

  @Test
  void cancellingUncookedPortionsReturnsWhatWasTaken() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    send(pho, 3);
    recipe(pho, "ITEM", beef, 999, 0); // đổi sau khi bán: không được ảnh hưởng món cũ
    var line = lineIds(order).getFirst();
    ok(
        put(inStore("/orders/" + order + "/moves/" + UUID.randomUUID())),
        waiter,
        "{\"toOrderId\": null, \"lines\": [{\"lineId\": \"%s\", \"quantity\": 2}]}"
            .formatted(line));
    var bill =
        JsonPath.<List<String>>read(read(inStore("/orders/" + order), waiter), "$.bills[*].id")
            .stream()
            .map(UUID::fromString)
            .filter(b -> !b.equals(order))
            .findFirst()
            .orElseThrow();
    var moved = lineIds(bill).getFirst();
    cancel(moved, 1);
    assertThat(onHand(beef)).isEqualTo(800);
    cancel(line, 1);
    assertThat(onHand(beef)).isEqualTo(900);
    assertThat(number(report(), "$[0].sold")).isEqualTo(100);
    assertThat(number(report(), "$[0].writtenOff")).isZero();
  }

  @Test
  void cancellingCookedFoodBecomesWaste() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    send(pho, 2);
    var line = lineIds(order).getFirst();
    ok(put(inStore("/order-lines/" + line + "/status")), kitchen, "{\"status\": \"PREPARING\"}");
    cancel(line, 1);
    assertThat(onHand(beef)).isEqualTo(800);
    assertThat(number(report(), "$[0].sold")).isEqualTo(100);
    assertThat(number(report(), "$[0].writtenOff")).isEqualTo(100);
    assertThat(number(report(), "$[0].received")).isEqualTo(1_000);
  }

  @Test
  void issuesWaitForSomeoneElse() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    for (var person : List.of(keeper, kitchen, manager)) {
      var id = UUID.randomUUID();
      assertThat(submit(person, id, "ISSUE", "SPOILED", beef, 100)).isEqualTo("PENDING");
    }
    assertThat(onHand(beef)).isEqualTo(1_000);
    var pending = read(inStore("/stock-approvals"), manager);
    var mine =
        JsonPath.<List<Boolean>>read(pending, "$[*].canDecide").stream().filter(c -> !c).count();
    assertThat(mine).isEqualTo(1);
    var ids = JsonPath.<List<String>>read(pending, "$[*].id");
    assertThat(refusal(put(decision(ids.get(2))), manager, APPROVE)).isEqualTo("409 OWN_REQUEST");
    assertThat(status(put(decision(ids.get(0))), keeper, APPROVE)).isEqualTo(403);
    assertThat(status(put(decision(ids.get(0))), kitchen, APPROVE)).isEqualTo(403);
    ok(put(decision(ids.get(0))), manager, APPROVE);
    ok(put(decision(ids.get(0))), manager, APPROVE);
    ok(put(decision(ids.get(1))), manager, REJECT);
    assertThat(refusal(put(decision(ids.get(1))), manager, APPROVE))
        .isEqualTo("409 ALREADY_DECIDED");
    assertThat(onHand(beef)).isEqualTo(900);
    assertThat(number(report(), "$[0].writtenOff")).isEqualTo(100);
  }

  @Test
  void theOwnersIssueAndEveryReceiptApplyAtOnceAndOnlyOnce() throws Exception {
    var receipt = UUID.randomUUID();
    assertThat(submit(keeper, receipt, "RECEIPT", null, beef, 500)).isEqualTo("APPROVED");
    assertThat(submit(keeper, receipt, "RECEIPT", null, beef, 500)).isEqualTo("APPROVED");
    assertThat(refusal(put(document(receipt)), keeper, documentJson("RECEIPT", null, beef, 501)))
        .isEqualTo("409 DOCUMENT_REUSED");
    assertThat(submit(shop.owner(), "ISSUE", "INTERNAL_USE", beef, 200)).isEqualTo("APPROVED");
    assertThat(onHand(beef)).isEqualTo(300);
    assertThat(number(report(), "$[0].used")).isEqualTo(200);
  }

  @Test
  void peopleWhoCountNeverSeeTheBook() throws Exception {
    submit(shop.owner(), "RECEIPT", null, beef, 7_654_321);
    submit(keeper, "COUNT", null, beef, 7_000_000);
    submit(kitchen, "ISSUE", "BROKEN", beef, 10);
    for (var person : List.of(keeper, kitchen)) {
      for (var path : List.of("/stock", "/stock-documents")) {
        assertThat(read(inStore(path), person)).doesNotContain("7654321");
      }
      assertThat(JsonPath.<List<Object>>read(stock(person), "$[*].onHand")).containsOnlyNulls();
      for (var path : List.of(card(beef), reportPath(), inStore("/stock-approvals"))) {
        assertThat(status(get(path), person, null)).isEqualTo(403);
      }
    }
    assertThat(JsonPath.<List<String>>read(read(inStore("/stock-documents"), keeper), "$[*].kind"))
        .containsExactly("COUNT");
    assertThat(number(read(inStore("/stock-approvals"), manager), "$[0].lines[0].book"))
        .isEqualTo(7_654_321);
  }

  @Test
  void salesWhileACountWaitsAreNotLost() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    var count = UUID.randomUUID();
    submit(keeper, count, "COUNT", null, beef, 900);
    send(pho, 1);
    ok(put(decision(count.toString())), manager, APPROVE);
    assertThat(onHand(beef)).isEqualTo(800);
    assertThat(number(report(), "$[0].counted")).isEqualTo(-100);
  }

  @Test
  void twoCountsOfTheSameThingDoNotAddUp() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    var first = UUID.randomUUID();
    var second = UUID.randomUUID();
    submit(keeper, first, "COUNT", null, beef, 900);
    submit(keeper, second, "COUNT", null, beef, 900);
    assertThat(
            overlap(
                "stock_document",
                first,
                () -> status(put(decision(first.toString())), manager, APPROVE),
                () -> status(put(decision(first.toString())), shop.owner(), APPROVE)))
        .containsExactly(204, 204);
    assertThat(refusal(put(decision(second.toString())), manager, APPROVE))
        .isEqualTo("409 COUNT_OUTDATED");
    ok(put(decision(second.toString())), manager, REJECT);
    assertThat(onHand(beef)).isEqualTo(900);
    // Đếm lại sau đó thì so với số sổ mới.
    var third = UUID.randomUUID();
    submit(keeper, third, "COUNT", null, beef, 950);
    ok(put(decision(third.toString())), manager, APPROVE);
    assertThat(onHand(beef)).isEqualTo(950);
  }

  @Test
  void balanceAlwaysEqualsTheLedger() throws Exception {
    var random = new Random(20261223);
    long expected = 0;
    record Sold(UUID line, int quantity, boolean cooked) {}
    var sold = new ArrayList<Sold>();
    for (int step = 0; step < 45; step++) {
      int quantity = 1 + random.nextInt(4);
      switch (random.nextInt(6)) {
        case 0 -> {
          submit(keeper, "RECEIPT", null, beef, quantity * 37L);
          expected += quantity * 37L;
        }
        case 1 -> {
          submit(shop.owner(), "ISSUE", "LOST", beef, quantity * 11L);
          expected -= quantity * 11L;
        }
        case 2 -> {
          submit(shop.owner(), "COUNT", null, beef, quantity * 101L);
          expected = quantity * 101L;
        }
        case 3 -> {
          if (!sold.isEmpty()) {
            var line = sold.remove(random.nextInt(sold.size()));
            cancel(line.line(), line.quantity());
            expected += line.cooked() ? 0 : line.quantity() * 100L;
          }
        }
        default -> {
          var before = lineIds(order);
          send(pho, quantity);
          var added = new ArrayList<>(lineIds(order));
          added.removeAll(before);
          boolean cooked = random.nextBoolean();
          if (cooked) {
            ok(
                put(inStore("/order-lines/" + added.getFirst() + "/status")),
                kitchen,
                "{\"status\": \"READY\"}");
          }
          sold.add(new Sold(added.getFirst(), quantity, cooked));
          expected -= quantity * 100L;
        }
      }
      assertThat(onHand(beef)).as("bước " + step).isEqualTo(expected);
      assertThat(ledgerTotal(beef)).as("bước " + step).isEqualTo(expected);
    }
    var card = read(card(beef), manager);
    assertThat(number(card, "$.onHand")).isEqualTo(expected);
    var quantities = JsonPath.<List<Number>>read(card, "$.entries[*].quantity");
    var balances = JsonPath.<List<Number>>read(card, "$.entries[*].balance");
    assertThat(balances.getLast().longValue()).isEqualTo(quantities.getLast().longValue());
  }

  @Test
  void twoTablesOrderingAtOnceBothCount() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    var second = openTable("Bàn 2");
    assertThat(
            overlap(
                "stock_item",
                beef,
                () -> status(put(round(order, UUID.randomUUID())), waiter, lines(pho, 1)),
                () -> status(put(round(second, UUID.randomUUID())), waiter, lines(pho, 2))))
        .containsExactly(200, 200);
    assertThat(onHand(beef)).isEqualTo(700);
  }

  @Test
  void theLedgerCannotBeRewritten() throws Exception {
    submit(keeper, "RECEIPT", null, beef, 1_000);
    for (var sql :
        List.of(
            "delete from stock_entry",
            "update stock_entry set quantity = 1",
            "delete from stock_level",
            "delete from stock_document",
            "update stock_document set reason = 'LOST'",
            "update stock_document_line set quantity = 1",
            "update stock_item set unit = 'kg'")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void othersCannotReachTheStock() throws Exception {
    var pending = UUID.randomUUID();
    submit(keeper, pending, "ISSUE", "LOST", beef, 5);
    for (var person : List.of(waiter, member("CASHIER", shop.store1()))) {
      assertThat(status(get(inStore("/stock")), person, null)).isEqualTo(403);
      assertThat(
              status(
                  put(document(UUID.randomUUID())), person, documentJson("ISSUE", "LOST", beef, 1)))
          .isEqualTo(403);
    }
    for (var kind : List.of("RECEIPT", "COUNT")) {
      assertThat(
              status(put(document(UUID.randomUUID())), kitchen, documentJson(kind, null, beef, 1)))
          .isEqualTo(403);
    }
    // Quản lý một chi nhánh không sửa phần dùng chung.
    assertThat(status(get("/api/v1/recipes"), manager, null)).isEqualTo(403);
    for (var person : List.of(manager, keeper, kitchen)) {
      assertThat(status(put("/api/v1/stock-items/" + beef), person, itemJson("X", "g", 0)))
          .isEqualTo(403);
    }
    var branch = "/api/v1/stores/" + shop.store1();
    var otherManager = member("MANAGER", shop.store2());
    assertThat(status(get(branch + "/stock"), otherManager, null)).isEqualTo(404);
    assertThat(
            status(
                put(
                    "/api/v1/stores/"
                        + shop.store2()
                        + "/stock-documents/"
                        + pending
                        + "/decision"),
                shop.owner(),
                APPROVE))
        .isEqualTo(404);

    var firstShop = shop;
    shop = openShop();
    assertThat(status(get(branch + "/stock"), shop.owner(), null)).isEqualTo(404);
    assertThat(
            status(
                put(branch + "/stock-documents/" + pending + "/decision"), shop.owner(), APPROVE))
        .isEqualTo(404);
    // Dùng nguyên liệu, món của quán khác trong quán mình.
    assertThat(
            status(
                put(document(UUID.randomUUID())),
                shop.owner(),
                documentJson("RECEIPT", null, beef, 1)))
        .isEqualTo(404);
    assertThat(status(put("/api/v1/recipes/" + pho), shop.owner(), recipeJson("ITEM", null, "")))
        .isEqualTo(404);
    assertThat(status(get(card(beef)), shop.owner(), null)).isEqualTo(404);
    assertThat(read(inStore("/stock"), shop.owner())).isEqualTo("[]");
    assertThat(inTenant(shop.id(), () -> count("stock_entry"))).isZero();
    shop = firstShop;
  }

  @Test
  void badInputIsRefused() throws Exception {
    var path = "/api/v1/stock-items/";
    assertThat(refusal(put(path + beef), shop.owner(), itemJson("Thịt bò", "kg", 0)))
        .isEqualTo("409 UNIT_LOCKED");
    assertThat(refusal(put(path + UUID.randomUUID()), shop.owner(), itemJson("thịt BÒ", "g", null)))
        .isEqualTo("409 NAME_TAKEN");
    ok(put(path + beef), shop.owner(), itemJson("Bò", "g", 0));
    assertThat(refusal(put(path + beef), shop.owner(), itemJson("Bò tái", "g", 0)))
        .isEqualTo("409 EDIT_CONFLICT");
    assertThat(refusal(put("/api/v1/recipes/" + pho), shop.owner(), recipeJson("ITEM", null, "")))
        .isEqualTo("409 EDIT_CONFLICT");
    var twice =
        "{\"stockItemId\": \"%1$s\", \"quantity\": 1}, {\"stockItemId\": \"%1$s\", \"quantity\": 2}";
    assertThat(
            status(
                put("/api/v1/recipes/" + pho),
                shop.owner(),
                recipeJson("ITEM", 0, twice.formatted(beef))))
        .isEqualTo(400);
    for (var bad :
        List.of(
            documentJson("ISSUE", null, beef, 1),
            documentJson("ISSUE", "OTHER", beef, 1),
            documentJson("ISSUE", "LOST", beef, 0),
            documentJson("ISSUE", "LOST", beef, -1),
            documentJson("RECEIPT", "LOST", beef, 1),
            "{\"kind\": \"COUNT\", \"lines\": []}")) {
      assertThat(status(put(document(UUID.randomUUID())), keeper, bad)).as(bad).isEqualTo(400);
    }
    assertThat(inTenant(shop.id(), () -> count("stock_document"))).isZero();
  }

  @Test
  void olderRowsAreReachedPageByPage() throws Exception {
    for (int i = 1; i <= 5; i++) {
      submit(manager, "RECEIPT", null, beef, i);
    }
    submit(keeper, "ISSUE", "LOST", beef, 1);
    var rows = readInPages(card(beef), manager, "$.entries");
    assertThat(rows).hasSizeGreaterThanOrEqualTo(5);
    var oldest = rows.getLast();
    assertThat(oldest.get("balance")).isEqualTo(oldest.get("quantity"));
    assertThat(readInPages(inStore("/stock-documents"), manager, "$"))
        .hasSizeGreaterThanOrEqualTo(6);
    assertThat(readInPages(inStore("/stock-documents"), keeper, "$")).hasSize(1);
    for (var bad : List.of("size=0", "size=202", "before=khong-phai-ma")) {
      assertThat(status(get(inStore("/stock-documents?" + bad)), manager, null)).isEqualTo(400);
    }
    assertThat(status(get(inStore("/stock-documents?before=" + UUID.randomUUID())), manager, null))
        .isEqualTo(404);
  }

  @Test
  void aPageCannotStartFromAnotherStoreOrShop() throws Exception {
    var id = UUID.randomUUID();
    submit(manager, id, "RECEIPT", null, beef, 1);
    assertThat(
            status(
                get("/api/v1/stores/" + shop.store2() + "/stock-documents?before=" + id),
                shop.owner(),
                null))
        .isEqualTo(404);
    shop = openShop();
    assertThat(status(get(inStore("/stock-documents?before=" + id)), shop.owner(), null))
        .isEqualTo(404);
  }

  @Test
  void listsDoNotQueryPerRow() throws Exception {
    submit(keeper, "ISSUE", "LOST", beef, 5);
    long one =
        statementsFor(() -> {
          stock(manager);
          read(inStore("/stock-documents"), manager);
          return read(reportPath(), manager);
        });
    for (int i = 0; i < 12; i++) {
      var item = addStockItem("Hàng " + i, "g");
      submit(keeper, "RECEIPT", null, item, 5);
      submit(keeper, "ISSUE", "LOST", item, 5);
    }
    assertThat(
            statementsFor(() -> {
              stock(manager);
              read(inStore("/stock-documents"), manager);
              return read(reportPath(), manager);
            }))
        .isLessThanOrEqualTo(one + 1);
  }

  // Trợ giúp ----------------------------------------------------------------

  private UUID addStockItem(String name, String unit) throws Exception {
    var id = UUID.randomUUID();
    ok(put("/api/v1/stock-items/" + id), shop.owner(), itemJson(name, unit, null));
    return id;
  }

  private static String itemJson(String name, String unit, Integer version) {
    return "{\"name\": \"%s\", \"unit\": \"%s\", \"lowAt\": 0, \"active\": true, \"version\": %s}"
        .formatted(name, unit, version);
  }

  private void recipe(UUID target, String kind, UUID item, long quantity, Integer version)
      throws Exception {
    ok(
        put("/api/v1/recipes/" + target),
        shop.owner(),
        recipeJson(
            kind,
            version,
            "{\"stockItemId\": \"%s\", \"quantity\": %d}".formatted(item, quantity)));
  }

  private static String recipeJson(String kind, Integer version, String lines) {
    return "{\"target\": \"%s\", \"version\": %s, \"lines\": [%s]}".formatted(kind, version, lines);
  }

  private String submit(UUID person, String kind, String reason, UUID item, long quantity)
      throws Exception {
    return submit(person, UUID.randomUUID(), kind, reason, item, quantity);
  }

  private String submit(UUID person, UUID id, String kind, String reason, UUID item, long quantity)
      throws Exception {
    return JsonPath.read(
        ok(put(document(id)), person, documentJson(kind, reason, item, quantity)), "$.status");
  }

  private static String documentJson(String kind, String reason, UUID item, long quantity) {
    return """
    {"kind": "%s", "reason": %s, "lines": [{"stockItemId": "%s", "quantity": %d}]}\
    """
        .formatted(kind, reason == null ? null : "\"" + reason + "\"", item, quantity);
  }

  private String document(UUID id) {
    return inStore("/stock-documents/" + id);
  }

  private String decision(String id) {
    return inStore("/stock-documents/" + id + "/decision");
  }

  private String card(UUID item) {
    return inStore("/stock/" + item + "/card");
  }

  private String reportPath() {
    var today = BusinessDay.of(Instant.now());
    return inStore("/stock-report?from=" + today + "&to=" + today);
  }

  private String report() throws Exception {
    return read(reportPath(), manager);
  }

  private String stock(UUID person) throws Exception {
    return read(inStore("/stock"), person);
  }

  private long onHand(UUID item) throws Exception {
    return JsonPath.<List<Number>>read(stock(shop.owner()), "$[?(@.id=='" + item + "')].onHand")
        .getFirst()
        .longValue();
  }

  private long ledgerTotal(UUID item) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "select cast(coalesce(sum(quantity), 0) as bigint) from stock_entry where"
                        + " stock_item_id = ?")
                .param(item)
                .query(Long.class)
                .single());
  }

  private UUID openTable(String name) throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"%s\", \"position\": 0, \"active\": true}".formatted(name));
    session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), waiter, "{\"tableId\": \"%s\"}".formatted(table));
    return UUID.fromString(JsonPath.read(opened, "$.orderId"));
  }

  private String round(UUID bill, UUID id) {
    return inStore("/orders/" + bill + "/rounds/" + id);
  }

  private void send(UUID item, int quantity) throws Exception {
    ok(put(round(order, UUID.randomUUID())), waiter, lines(item, quantity));
  }

  private static String lines(UUID item, int quantity, UUID... options) {
    var chosen =
        List.of(options).stream().map(o -> "\"" + o + "\"").collect(Collectors.joining(","));
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": [%s]}]}"
        .formatted(item, quantity, chosen);
  }

  private List<UUID> lineIds(UUID bill) throws Exception {
    return JsonPath.<List<String>>read(
            read(inStore("/orders/" + bill), waiter), "$.lines[?(@.status!='VOIDED')].id")
        .stream()
        .map(UUID::fromString)
        .toList();
  }

  private void cancel(UUID line, int quantity) throws Exception {
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        waiter,
        "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity));
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
  }
}
