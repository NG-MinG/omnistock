package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí của docs/specs/INV-6. Bò có giá vốn 250 đ/g; bia chưa ghi giá. */
class LossIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  LocalDate today;
  UUID manager;
  UUID keeper;
  UUID kitchen;
  UUID waiter;
  UUID beef;
  UUID beer;

  @BeforeEach
  void beefHasAPrice() throws Exception {
    today = BusinessDay.of(Instant.now());
    manager = member("MANAGER", shop.store1());
    keeper = member("WAREHOUSE", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    waiter = member("WAITER", shop.store1());
    beef = stockItem("Thịt bò", "g");
    beer = stockItem("Bia", "lon");
    var receipt = submit(keeper, "RECEIPT", null, beef, 100_000);
    submit(keeper, "RECEIPT", null, beer, 100);
    ok(
        put(inStore("/stock-documents/" + receipt + "/bills/" + UUID.randomUUID())),
        manager,
        """
        {"supplierId": null, "replaces": null,
         "lines": [{"stockItemId": "%s", "amount": 25000000}]}\
        """
            .formatted(beef));
  }

  @Test
  void onlyApprovedLossesCountAndGoToWhoeverDeclaredThem() throws Exception {
    lose(kitchen, "SPOILED", beef, 400);
    lose(kitchen, "LOST", beef, 200);
    lose(keeper, "INTERNAL_USE", beef, 1_000);
    giveBack(1_000);
    submit(keeper, "ISSUE", "BROKEN", beef, 5_000);
    var rejected = submit(keeper, "ISSUE", "BROKEN", beef, 5_000);
    ok(put(decision(rejected)), manager, "{\"approve\": false}");

    var report = losses(shop.owner());
    assertThat(JsonPath.<List<String>>read(report, "$.people[*].userId"))
        .containsExactly(kitchen.toString());
    assertThat(number(report, "$.people[0].slips")).isEqualTo(2);
    assertThat(number(report, "$.people[0].withoutPhoto")).isEqualTo(1);
    assertThat(number(report, "$.people[0].cost.amount")).isEqualTo(150_000);
    assertThat(number(report, "$.people[0].items[0].quantity")).isEqualTo(600);
    assertThat(number(report, "$.declared.amount")).isEqualTo(150_000);

    var slips = read(documents(kitchen, today, today), manager);
    assertThat(JsonPath.<List<String>>read(slips, "$[*].reason"))
        .containsExactly("LOST", "SPOILED");
    assertThat(JsonPath.<List<Object>>read(read(documents(keeper, today, today), manager), "$"))
        .isEmpty();
    var yesterday = today.minusDays(1);
    assertThat(
            JsonPath.<List<Object>>read(
                read(documents(kitchen, yesterday, yesterday), manager), "$"))
        .isEmpty();
  }

  @Test
  void shortCountsAndCancelledDishesBelongToNobody() throws Exception {
    count(beef, 99_000); // thiếu 1.000 g
    count(beer, 150); // đếm thừa không bù cho phần thiếu
    var pho = addItem("Phở", 50_000);
    ok(
        put("/api/v1/recipes/" + pho),
        shop.owner(),
        """
        {"target": "ITEM", "version": null,
         "lines": [{"stockItemId": "%s", "quantity": 100}]}\
        """
            .formatted(beef));
    cookThenCancel(pho);

    var report = losses(manager);
    assertThat(JsonPath.<List<Object>>read(report, "$.people")).isEmpty();
    assertThat(number(report, "$.declared.amount")).isZero();
    assertThat(number(report, "$.shortage.amount")).isEqualTo(250_000);
    assertThat(JsonPath.<Boolean>read(report, "$.shortage.unpriced")).isFalse();
    assertThat(number(report, "$.returned.amount")).isEqualTo(25_000);
  }

  @Test
  void unknownPricesAreSaidNotCountedAsZero() throws Exception {
    lose(kitchen, "BROKEN", beer, 3);
    var report = losses(manager);
    assertThat(JsonPath.<Object>read(report, "$.people[0].cost.amount")).isNull();
    assertThat(JsonPath.<Boolean>read(report, "$.people[0].cost.unpriced")).isTrue();
    lose(kitchen, "BROKEN", beef, 40);
    report = losses(manager);
    assertThat(number(report, "$.people[0].cost.amount")).isEqualTo(10_000);
    assertThat(JsonPath.<Boolean>read(report, "$.people[0].cost.unpriced")).isTrue();
  }

  @Test
  void theOneFarAboveOthersIsPointedOutButNotToThemselves() throws Exception {
    lose(kitchen, "SPOILED", beef, 160);
    lose(keeper, "SPOILED", beef, 160);
    for (int i = 0; i < 3; i++) {
      submitAndApprove(manager, "SPOILED", beef, 160, shop.owner());
    }
    var seen = losses(shop.owner());
    assertThat(JsonPath.<String>read(seen, "$.people[0].userId")).isEqualTo(manager.toString());
    assertThat(JsonPath.<String>read(seen, "$.people[0].standout.reason"))
        .isEqualTo("ABOVE_OTHERS");
    assertThat(number(seen, "$.people[0].standout.usual")).isEqualTo(40_000);
    assertThat(number(seen, "$.people[0].standout.times")).isEqualTo(3);
    assertThat(JsonPath.<Object>read(seen, "$.people[1].standout")).isNull();
    var own = losses(manager);
    assertThat(number(own, "$.people[0].slips")).isEqualTo(3);
    assertThat(JsonPath.<Object>read(own, "$.people[0].standout")).isNull();
  }

  @Test
  void aSuddenRiseIsComparedWithTheSamePersonsLastPeriod() throws Exception {
    pastLoss(kitchen, today.minusDays(7), 200); // 50.000 đ, ngay kỳ trước
    pastLoss(kitchen, today.minusDays(14), 9_000); // cũ hơn kỳ trước, không tính
    for (int i = 0; i < 3; i++) {
      lose(kitchen, "EXPIRED", beef, 200);
    }
    var report = read(path(today.minusDays(6), today), manager);
    assertThat(number(report, "$.people[0].before.amount")).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(report, "$.people[0].standout.reason"))
        .isEqualTo("ABOVE_BEFORE");
    assertThat(number(report, "$.people[0].standout.times")).isEqualTo(3);
  }

  @Test
  void onlyWhoRunsThisStoreCanLook() throws Exception {
    lose(kitchen, "SPOILED", beef, 400);
    var cashier = member("CASHIER", shop.store1());
    var elsewhere = member("MANAGER", shop.store2());
    for (var path : List.of(path(today, today), documents(kitchen, today, today))) {
      for (var person : List.of(keeper, kitchen, waiter, cashier)) {
        assertThat(status(get(path), person, null)).isEqualTo(403);
      }
      assertThat(status(get(path), elsewhere, null)).isEqualTo(404);
    }
    assertThat(refusal(get(path(today.minusDays(93), today)), manager, null))
        .isEqualTo("409 BAD_PERIOD");

    var first = shop;
    shop = openShop();
    var otherOwner = shop.owner();
    for (var path :
        List.of(
            "/api/v1/stores/" + first.store1() + "/stock-losses" + period(today, today),
            "/api/v1/stores/"
                + first.store1()
                + "/stock-losses/"
                + kitchen
                + "/documents"
                + period(today, today))) {
      assertThat(status(get(path), otherOwner, null)).isEqualTo(404);
    }
    assertThat(JsonPath.<List<Object>>read(read(documents(kitchen, today, today), otherOwner), "$"))
        .isEmpty();
  }

  @Test
  void readingDoesNotQueryPerRow() throws Exception {
    lose(kitchen, "SPOILED", beef, 100);
    lose(keeper, "SPOILED", beef, 100);
    long report = statementsFor(() -> losses(manager));
    long slips = statementsFor(() -> read(documents(kitchen, today, today), manager));
    for (int i = 0; i < 4; i++) {
      var item = stockItem("Rau " + i, "g");
      lose(member("KITCHEN", shop.store1()), "SPOILED", item, 10);
      lose(kitchen, "SPOILED", item, 10);
    }
    assertThat(statementsFor(() -> losses(manager))).isEqualTo(report);
    assertThat(statementsFor(() -> read(documents(kitchen, today, today), manager)))
        .isEqualTo(slips);
  }

  private String losses(UUID person) throws Exception {
    return read(path(today, today), person);
  }

  private String path(LocalDate from, LocalDate to) {
    return inStore("/stock-losses" + period(from, to));
  }

  private String documents(UUID person, LocalDate from, LocalDate to) {
    return inStore("/stock-losses/" + person + "/documents" + period(from, to));
  }

  private static String period(LocalDate from, LocalDate to) {
    return "?from=" + from + "&to=" + to;
  }

  private void lose(UUID person, String reason, UUID item, long quantity) throws Exception {
    submitAndApprove(person, reason, item, quantity, manager);
  }

  private void submitAndApprove(UUID person, String reason, UUID item, long quantity, UUID approver)
      throws Exception {
    ok(put(decision(submit(person, "ISSUE", reason, item, quantity))), approver, APPROVE);
  }

  private void giveBack(long quantity) throws Exception {
    var supplier = UUID.randomUUID();
    ok(
        put("/api/v1/suppliers/" + supplier),
        manager,
        "{\"name\": \"Lò mổ Tư\", \"phone\": \"0900000000\", \"active\": true}");
    var id = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + id)),
        keeper,
        """
        {"kind": "ISSUE", "reason": "RETURNED", "supplierId": "%s",
         "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(supplier, beef, quantity));
    ok(put(decision(id)), manager, APPROVE);
  }

  private void count(UUID item, long counted) throws Exception {
    ok(put(decision(submit(keeper, "COUNT", null, item, counted))), manager, APPROVE);
  }

  private UUID submit(UUID person, String kind, String reason, UUID item, long quantity)
      throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + id)),
        person,
        """
        {"kind": "%s", "reason": %s, "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(kind, reason == null ? null : "\"" + reason + "\"", item, quantity));
    return id;
  }

  private String decision(UUID id) {
    return inStore("/stock-documents/" + id + "/decision");
  }

  /** Sổ không sửa được ngày, nên ghi thẳng một phiếu cũ. */
  private void pastLoss(UUID person, LocalDate day, long quantity) {
    var id = UUID.randomUUID();
    inTenant(
        shop.id(),
        () -> {
          jdbc.sql(
                  """
                  insert into stock_document (tenant_id, id, store_id, kind, reason, status,
                    created_by, created_at, decided_by, decided_at, version)
                  values (?, ?, ?, 'ISSUE', 'SPOILED', 'APPROVED', ?, now(), ?, now(), 1)\
                  """)
              .params(shop.id(), id, shop.store1(), person, manager)
              .update();
          jdbc.sql(
                  """
                  insert into stock_entry (tenant_id, store_id, stock_item_id, kind, quantity,
                    source_id, source_line, portions, actor_id, at, business_date, unit_cost)
                  values (?, ?, ?, 'WRITTEN_OFF', ?, ?, 0, 1, ?, now(), ?, 250000)\
                  """)
              .params(shop.id(), shop.store1(), beef, -quantity, id, person, day)
              .update();
          return null;
        });
  }

  private void cookThenCancel(UUID item) throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + order)),
        waiter,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]}".formatted(item));
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), waiter), "$.lines[0].id");
    ok(put(inStore("/order-lines/" + line + "/status")), kitchen, "{\"status\": \"PREPARING\"}");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        waiter,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
  }

  private UUID stockItem(String name, String unit) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"unit\": \"%s\", \"lowAt\": 0, \"active\": true}"
            .formatted(name, unit));
    return id;
  }
}
