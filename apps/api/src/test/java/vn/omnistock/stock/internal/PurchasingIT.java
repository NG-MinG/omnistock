package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC12 của docs/specs/INV-5. Giá vốn đọc bằng phần nghìn đồng: 250 đ/g là 250.000. */
class PurchasingIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID manager;
  UUID keeper;
  UUID kitchen;
  UUID cashier;
  UUID waiter;
  UUID beef;
  UUID pho;
  UUID butcher;
  UUID shift;

  @BeforeEach
  void phoNeedsBeef() throws Exception {
    manager = member("MANAGER", shop.store1());
    keeper = member("WAREHOUSE", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    cashier = member("CASHIER", shop.store1());
    waiter = member("WAITER", shop.store1());
    beef = stockItem("Thịt bò");
    pho = addItem("Phở", 50_000);
    recipe(pho, beef, 100, 3_000L, null);
    butcher = supplier("Lò mổ Tư");
    var drawer = UUID.randomUUID();
    shift = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 1000000}".formatted(drawer));
  }

  @Test
  void averageCostFollowsEachPricedReceipt() throws Exception {
    var first = receive(10_000);
    assertThat(unitCost()).isNull();
    assertThat(debt()).isZero();
    bill(first, butcher, 2_500_000, null);
    assertThat(unitCost()).isEqualTo(250_000);
    assertThat(debt()).isEqualTo(2_500_000);
    bill(receive(10_000), butcher, 3_000_000, null);
    assertThat(unitCost()).isEqualTo(275_000);
    assertThat(debt()).isEqualTo(5_500_000);
  }

  @Test
  void pricingLateOnlyTouchesWhatIsStillInStock() throws Exception {
    bill(receive(1_000), butcher, 200_000, null);
    var late = receive(1_000);
    sell(16); // 1.600 g, còn 400 g
    bill(late, butcher, 300_000, null);
    assertThat(unitCost()).isEqualTo(300_000);
    assertThat(soldCosts()).containsExactly(200_000L);
    var more = receive(400); // còn 800 g, một nửa giá 300
    bill(more, null, 40_000, null);
    assertThat(unitCost()).isEqualTo(200_000);
    assertThat(debt()).isEqualTo(500_000);
  }

  @Test
  void negativeStockTakesTheNewestPrice() throws Exception {
    sell(20);
    bill(receive(1_000), butcher, 260_000, null);
    assertThat(unitCost()).isEqualTo(260_000);
    bill(receive(1_000), butcher, 0, null); // hàng tặng, tồn về đúng 0
    assertThat(unitCost()).isZero();
  }

  @Test
  void anOrderIsReceivedOnceAndSuggestsThePriceOfWhatCame() throws Exception {
    var order = placeOrder(10_000, 2_500_000L);
    assertThat(onHand()).isZero();
    var seen = read(inStore("/purchase-orders"), keeper);
    assertThat(JsonPath.<Object>read(seen, "$[0].total")).isNull();
    assertThat(JsonPath.<Object>read(seen, "$[0].lines[0].amount")).isNull();
    assertThat(number(seen, "$[0].lines[0].quantity")).isEqualTo(10_000);

    var a = UUID.randomUUID();
    var b = UUID.randomUUID();
    assertThat(
            overlap(
                "purchase_order",
                order,
                () -> status(put(document(a)), keeper, receipt(8_000, butcher, order)),
                () -> status(put(document(b)), manager, receipt(8_000, butcher, order))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(onHand()).isEqualTo(8_000);
    var documents = read(inStore("/stock-documents"), manager);
    assertThat(number(documents, "$[0].lines[0].orderedQuantity")).isEqualTo(10_000);
    assertThat(number(documents, "$[0].lines[0].expectedAmount")).isEqualTo(2_000_000);
    assertThat(JsonPath.<Boolean>read(documents, "$[0].needsBill")).isTrue();
    assertThat(refusal(put(cancellation(order)), manager, null)).isEqualTo("409 ORDER_CLOSED");
    assertThat(JsonPath.<List<Object>>read(read(inStore("/purchase-orders"), keeper), "$"))
        .isEmpty();
  }

  @Test
  void repeatedReceivingOfTheSameOrderIsOneReceipt() throws Exception {
    var order = placeOrder(10_000, null);
    var id = UUID.randomUUID();
    ok(put(document(id)), keeper, receipt(8_000, butcher, order));
    ok(put(document(id)), keeper, receipt(8_000, butcher, order));
    assertThat(onHand()).isEqualTo(8_000);
    var other = supplier("Vựa cá");
    var next = placeOrder(1_000, null);
    assertThat(refusal(put(document(UUID.randomUUID())), keeper, receipt(1_000, other, next)))
        .isEqualTo("409 WRONG_SUPPLIER");
    ok(put(cancellation(next)), manager, null);
    ok(put(cancellation(next)), manager, null);
    assertThat(refusal(put(document(UUID.randomUUID())), keeper, receipt(1_000, butcher, next)))
        .isEqualTo("409 ORDER_CLOSED");
  }

  @Test
  void correctingAPriceLeavesBothVersionsInTheBook() throws Exception {
    var receipt = receive(10_000);
    var first = bill(receipt, butcher, 2_500_000, null);
    var body = billJson(butcher, 250_000, first);
    var second = UUID.randomUUID();
    ok(put(billPath(receipt, second)), manager, body);
    ok(put(billPath(receipt, second)), manager, body);
    assertThat(unitCost()).isEqualTo(25_000);
    assertThat(debt()).isEqualTo(250_000);
    var ledger = ledger();
    assertThat(JsonPath.<List<Integer>>read(ledger, "$.entries[*].amount"))
        .containsExactly(-2_250_000, 2_500_000);
    assertThat(JsonPath.<List<Integer>>read(ledger, "$.entries[*].balance"))
        .containsExactly(250_000, 2_500_000);
    assertThat(refusal(put(billPath(receipt, UUID.randomUUID())), manager, body))
        .isEqualTo("409 EDIT_CONFLICT");

    var other = supplier("Vựa bò");
    ok(put(billPath(receipt, UUID.randomUUID())), manager, billJson(other, 250_000, second));
    assertThat(debt()).isZero();
    assertThat(debtOf(other)).isEqualTo(250_000);
  }

  @Test
  void twoPeoplePricingTogetherCountOnce() throws Exception {
    var receipt = receive(1_000);
    var body = billJson(butcher, 250_000, null);
    assertThat(
            overlap(
                "stock_document",
                receipt,
                () -> status(put(billPath(receipt, UUID.randomUUID())), manager, body),
                () -> status(put(billPath(receipt, UUID.randomUUID())), shop.owner(), body)))
        .containsExactlyInAnyOrder(204, 409);
    assertThat(debt()).isEqualTo(250_000);
    assertThat(refusal(put(billPath(receipt, UUID.randomUUID())), manager, emptyishBill()))
        .isEqualTo("409 EDIT_CONFLICT");
  }

  @Test
  void drawerPaymentsCountOnlyAfterSomeoneElseApproves() throws Exception {
    bill(receive(10_000), butcher, 2_500_000, null);
    var paid = payOut(500_000);
    var refused = payOut(300_000);
    assertThat(debt()).isEqualTo(2_500_000);
    var approvals = read(inStore("/cash-approvals"), manager);
    assertThat(JsonPath.<List<String>>read(approvals, "$[*].supplier"))
        .containsExactly("Lò mổ Tư", "Lò mổ Tư");
    ok(put(cashDecision(paid)), manager, APPROVE);
    ok(put(cashDecision(paid)), manager, APPROVE);
    ok(put(cashDecision(refused)), manager, REJECT);
    assertThat(debt()).isEqualTo(2_000_000);
    assertThat(JsonPath.<String>read(ledger(), "$.entries[0].method")).isEqualTo("DRAWER");
    assertThat(
            status(
                put(inStore("/shifts/" + shift + "/movements/" + UUID.randomUUID())),
                cashier,
                movement("SAFE_DROP", 1_000)))
        .isEqualTo(400);
  }

  @Test
  void paymentsAndAdjustmentsAreWrittenOnce() throws Exception {
    var id = UUID.randomUUID();
    var opening = "{\"amount\": 900000, \"note\": \"Nợ đầu kỳ\"}";
    assertThat(status(put(ledgerPath("adjustments", id)), manager, opening)).isEqualTo(403);
    ok(put(ledgerPath("adjustments", id)), shop.owner(), opening);
    ok(put(ledgerPath("adjustments", id)), shop.owner(), opening);
    assertThat(debt()).isEqualTo(900_000);
    var pay = UUID.randomUUID();
    var transfer = "{\"method\": \"TRANSFER\", \"amount\": 1000000}";
    ok(put(ledgerPath("payments", pay)), manager, transfer);
    ok(put(ledgerPath("payments", pay)), manager, transfer);
    assertThat(debt()).isEqualTo(-100_000);
    assertThat(
            refusal(
                put(ledgerPath("payments", pay)),
                manager,
                "{\"method\": \"TRANSFER\", \"amount\": 1}"))
        .isEqualTo("409 ENTRY_REUSED");
    assertThat(
            refusal(
                put(ledgerPath("payments", UUID.randomUUID())),
                manager,
                "{\"method\": \"DRAWER\", \"amount\": 1}"))
        .isEqualTo("409 PAY_FROM_SHIFT");
    assertThat(
            status(
                put(ledgerPath("adjustments", UUID.randomUUID())),
                shop.owner(),
                "{\"amount\": 0, \"note\": \"x\"}"))
        .isEqualTo(400);
  }

  @Test
  void onlyOwnersAndManagersEverSeeMoney() throws Exception {
    var receipt = UUID.randomUUID();
    ok(put(document(receipt)), keeper, receipt(1_000, butcher, null));
    bill(receipt, butcher, 250_000, null);
    placeOrder(1_000, 250_000L);
    terms(butcher, 0);
    for (var person : List.of(keeper, cashier)) {
      var seen = read(inStore("/suppliers"), person);
      assertThat(JsonPath.<String>read(seen, "$[0].name")).isEqualTo("Lò mổ Tư");
      assertThat(JsonPath.<Object>read(seen, "$[0].debt")).isNull();
      assertThat(JsonPath.<Object>read(seen, "$[0].phone")).isNull();
      assertThat(JsonPath.<Object>read(seen, "$[0].termDays")).isNull();
      assertThat(JsonPath.<Object>read(seen, "$[0].due")).isNull();
    }
    for (var path : List.of("/stock", "/stock-documents", "/purchase-orders")) {
      assertThat(read(inStore(path), keeper)).as(path).doesNotContain("250000");
    }
    assertThat(read(inStore("/stock"), kitchen)).doesNotContain("250000");
    var today = BusinessDay.of(Instant.now());
    var margin = "/margin-report?from=" + today + "&to=" + today;
    for (var person : List.of(keeper, kitchen, cashier, waiter)) {
      assertThat(status(get(inStore(margin)), person, null)).isEqualTo(403);
      assertThat(status(get(inStore("/suppliers/" + butcher + "/entries")), person, null))
          .isEqualTo(403);
      assertThat(
              status(put(billPath(receipt, UUID.randomUUID())), person, billJson(butcher, 1, null)))
          .isEqualTo(403);
      assertThat(
              status(
                  put(ledgerPath("payments", UUID.randomUUID())),
                  person,
                  "{\"method\": \"CASH\", \"amount\": 1}"))
          .isEqualTo(403);
    }
    for (var person : List.of(kitchen, waiter)) {
      assertThat(status(get(inStore("/suppliers")), person, null)).isEqualTo(403);
      assertThat(status(get(inStore("/purchase-orders")), person, null)).isEqualTo(403);
    }
  }

  @Test
  void returnedGoodsReduceTheDebtOnlyWhenPriced() throws Exception {
    bill(receive(10_000), butcher, 2_500_000, null);
    var back = UUID.randomUUID();
    var body =
        """
        {"kind": "ISSUE", "reason": "RETURNED", "supplierId": %s,
         "lines": [{"stockItemId": "%s", "quantity": 2000}]}\
        """;
    assertThat(status(put(document(back)), keeper, body.formatted(null, beef))).isEqualTo(400);
    var full = body.formatted("\"" + butcher + "\"", beef);
    assertThat(status(put(document(back)), kitchen, full)).isEqualTo(403);
    ok(put(document(back)), keeper, full);
    assertThat(
            refusal(
                put(billPath(back, UUID.randomUUID())), manager, billJson(butcher, 500_000, null)))
        .isEqualTo("409 NOT_BILLABLE");
    ok(put(document(back) + "/decision"), manager, APPROVE);
    assertThat(onHand()).isEqualTo(8_000);
    assertThat(debt()).isEqualTo(2_500_000);
    bill(back, butcher, 500_000, null);
    assertThat(debt()).isEqualTo(2_000_000);
    assertThat(unitCost()).isEqualTo(250_000);
    var today = BusinessDay.of(Instant.now());
    var report = read(inStore("/stock-report?from=" + today + "&to=" + today), manager);
    assertThat(number(report, "$[0].received")).isEqualTo(8_000);
    assertThat(number(report, "$[0].writtenOff")).isZero();
  }

  @Test
  void marginKeepsTheCostOfTheMomentOfSale() throws Exception {
    bill(receive(10_000), butcher, 2_500_000, null);
    sell(2);
    var before = margin();
    assertThat(row(before, pho, "portionCost")).isEqualTo(28_000);
    assertThat(row(before, pho, "profit")).isEqualTo(44_000);
    bill(receive(9_800), butcher, 4_900_000, null);
    var after = margin();
    assertThat(row(after, pho, "portionCost")).isEqualTo(28_000);
    assertThat(row(after, pho, "costNow")).isEqualTo(40_500);
    assertThat(number(after, "$.cost")).isEqualTo(56_000);
    assertThat(number(after, "$.profit")).isEqualTo(44_000);
    sell(2);
    assertThat(row(margin(), pho, "portionCost")).isEqualTo(34_250);
  }

  @Test
  void unknownCostIsNeverTreatedAsFree() throws Exception {
    var tea = addItem("Trà đá", 5_000);
    sell(1); // bò chưa có giá
    sell(tea, 4);
    var report = margin();
    assertThat(row(report, pho, "cost")).isNull();
    assertThat(row(report, tea, "cost")).isNull();
    assertThat(number(report, "$.unknownSales")).isEqualTo(70_000);
    assertThat(number(report, "$.cost")).isZero();
    assertThat(number(report, "$.profit")).isZero();
    bill(receive(10_000), butcher, 2_500_000, null);
    assertThat(row(margin(), pho, "cost")).isNull();
    recipe(tea, null, 0, 500L, null);
    var known = margin();
    assertThat(row(known, tea, "cost")).isEqualTo(2_000);
    assertThat(number(known, "$.profit")).isEqualTo(18_000);
  }

  @Test
  void cancelledPortionsGoBackAtTheirOwnCost() throws Exception {
    bill(receive(1_000), butcher, 250_000, null);
    var order = open(pho, 1);
    bill(receive(1_000), butcher, 900_000, null);
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), waiter), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        waiter,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
    assertThat(entryCosts("SALE_CANCELLED")).containsExactly(250_000L);
  }

  @Test
  void theBooksCannotBeRewritten() throws Exception {
    bill(receive(1_000), butcher, 250_000, null);
    placeOrder(1_000, null);
    for (var sql :
        List.of(
            "delete from supplier_entry",
            "update supplier_entry set amount = 1",
            "update supplier_bill set total = 1",
            "delete from supplier_bill_line",
            "update supplier_bill_line set amount = 1",
            "update purchase_order_line set quantity = 1",
            "update stock_entry set unit_cost = 1",
            "delete from supplier")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void othersCannotReachSuppliersOrDebts() throws Exception {
    var receipt = receive(1_000);
    var order = placeOrder(1_000, null);
    var elsewhere = member("MANAGER", shop.store2());
    for (var path :
        List.of("/suppliers", "/suppliers/" + butcher + "/entries", "/purchase-orders")) {
      assertThat(status(get(inStore(path)), elsewhere, null)).as(path).isEqualTo(404);
    }
    assertThat(
            status(
                put(billPath(receipt, UUID.randomUUID())), elsewhere, billJson(butcher, 1, null)))
        .isEqualTo(404);
    var mine = shop;
    var path = "/api/v1/stores/" + openShopAndSwitch() + "/suppliers";
    assertThat(JsonPath.<List<Object>>read(read(path, shop.owner()), "$")).isEmpty();
    assertThat(status(get(path + "/" + butcher + "/entries"), shop.owner(), null)).isEqualTo(404);
    assertThat(
            status(
                put(
                    "/api/v1/stores/"
                        + mine.store1()
                        + "/purchase-orders/"
                        + order
                        + "/cancellation"),
                shop.owner(),
                null))
        .isEqualTo(404);
  }

  @Test
  void olderDebtsAndOrdersAreReachedPageByPage() throws Exception {
    for (int i = 1; i <= 5; i++) {
      bill(receive(1_000), butcher, 100_000L * i, null);
      placeOrder(1_000, 1L);
    }
    var rows = readInPages(inStore("/suppliers/" + butcher + "/entries"), manager, "$.entries");
    assertThat(rows).hasSize(5);
    assertThat(rows.getFirst().get("balance")).isEqualTo(1_500_000);
    assertThat(rows.getLast().get("balance")).isEqualTo(100_000);
    assertThat(readInPages(inStore("/purchase-orders"), manager, "$")).hasSize(5);
    assertThat(readInPages(inStore("/purchase-orders"), keeper, "$")).hasSize(5);
  }

  @Test
  void listsDoNotQueryPerRow() throws Exception {
    bill(receive(1_000), butcher, 250_000, null);
    terms(butcher, 7);
    placeOrder(1_000, 1L);
    long suppliers = statementsFor(() -> read(inStore("/suppliers"), manager));
    long orders = statementsFor(() -> read(inStore("/purchase-orders"), manager));
    long documents = statementsFor(() -> read(inStore("/stock-documents"), manager));
    long margins = statementsFor(this::margin);
    for (int i = 0; i < 5; i++) {
      var other = supplier("NCC " + i);
      bill(receive(1_000), other, 250_000, null);
      terms(other, 7);
      placeOrder(1_000, 1L);
      sell(1);
    }
    assertThat(statementsFor(() -> read(inStore("/suppliers"), manager))).isEqualTo(suppliers);
    assertThat(statementsFor(() -> read(inStore("/purchase-orders"), manager))).isEqualTo(orders);
    assertThat(statementsFor(() -> read(inStore("/stock-documents"), manager)))
        .isEqualTo(documents);
    assertThat(statementsFor(this::margin)).isLessThanOrEqualTo(margins + 1);
  }

  /** INV-10, AC1, AC2. */
  @Test
  void paymentsSettleTheOldestDeliveryFirst() throws Exception {
    terms(butcher, 7);
    delivered(10, 1_000_000);
    delivered(0, 500_000);
    var today = BusinessDay.of(Instant.now());
    assertDue(today.minusDays(3), 1_000_000, false);
    pay(400_000);
    assertDue(today.minusDays(3), 600_000, false);
    pay(700_000);
    assertDue(today.plusDays(7), 0, false);
    pay(400_000);
    assertThat(due()).isNull();
    pay(1);
    assertThat(due()).isNull();
  }

  /** INV-10, AC3: giảm giá phiếu mới không được coi là đã trả phiếu cũ. */
  @Test
  void repricingChangesOnlyItsOwnDelivery() throws Exception {
    terms(butcher, 7);
    delivered(10, 1_000_000);
    var receipt = receive(1_000);
    var wrong = bill(receipt, butcher, 2_500_000, null);
    bill(receipt, butcher, 250_000, wrong);
    assertThat(debt()).isEqualTo(1_250_000);
    assertDue(BusinessDay.of(Instant.now()).minusDays(3), 1_000_000, false);
  }

  /** INV-10, AC4, AC5, AC6. */
  @Test
  void theTermRunsFromDeliveryAndTheLastDayIsNotLate() throws Exception {
    var today = BusinessDay.of(Instant.now());
    delivered(10, 300_000);
    assertThat(due()).isNull();
    terms(butcher, 10);
    assertDue(today, 0, true);
    terms(butcher, 9);
    assertDue(today.minusDays(1), 300_000, false);
    terms(butcher, 13);
    assertDue(today.plusDays(3), 0, true);
    terms(butcher, 14);
    assertDue(today.plusDays(4), 0, false);
    ok(
        put("/api/v1/settings"),
        shop.owner(),
        """
        {"storeId": "%s", "changes": [{"name": "SUPPLIER_DUE_SOON", "value": 5}]}\
        """
            .formatted(shop.store1()));
    assertDue(today.plusDays(4), 0, true);
    terms(butcher, null);
    assertThat(due()).isNull();
    for (int wrong : List.of(-1, 366)) {
      assertThat(status(put("/api/v1/suppliers/" + butcher), manager, termsJson(wrong, 6)))
          .isEqualTo(400);
    }
  }

  /** INV-10, AC7. */
  @Test
  void anotherStoresDebtIsNotDueHere() throws Exception {
    terms(butcher, 0);
    delivered(5, 300_000);
    var there =
        read("/api/v1/stores/" + shop.store2() + "/suppliers", member("MANAGER", shop.store2()));
    assertThat(JsonPath.<Object>read(there, "$[0].due")).isNull();
  }

  private UUID openShopAndSwitch() {
    shop = openShop();
    return shop.store1();
  }

  private UUID stockItem(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}".formatted(name));
    return id;
  }

  private void recipe(UUID item, UUID stockItem, long quantity, Long other, Integer version)
      throws Exception {
    var lines =
        stockItem == null
            ? ""
            : "{\"stockItemId\": \"%s\", \"quantity\": %d}".formatted(stockItem, quantity);
    ok(
        put("/api/v1/recipes/" + item),
        shop.owner(),
        "{\"target\": \"ITEM\", \"version\": %s, \"otherCost\": %s, \"lines\": [%s]}"
            .formatted(version, other, lines));
  }

  private UUID supplier(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/suppliers/" + id),
        manager,
        "{\"name\": \"%s\", \"phone\": \"0900000000\", \"active\": true}".formatted(name));
    return id;
  }

  private void terms(UUID supplier, Integer days) throws Exception {
    var now = read(inStore("/suppliers"), manager);
    var version =
        JsonPath.<List<Integer>>read(now, "$[?(@.id=='" + supplier + "')].version").getFirst();
    var name = JsonPath.<List<String>>read(now, "$[?(@.id=='" + supplier + "')].name").getFirst();
    ok(
        put("/api/v1/suppliers/" + supplier),
        manager,
        termsJson(days, version).replace("Lò mổ Tư", name));
  }

  private static String termsJson(Integer days, int version) {
    return "{\"name\": \"Lò mổ Tư\", \"termDays\": %d, \"active\": true, \"version\": %d}"
        .formatted(days, version);
  }

  /** Nhận hàng từ mấy ngày trước, hôm nay mới ghi giá. */
  private void delivered(int daysAgo, long amount) throws Exception {
    var receipt = receive(1_000);
    JdbcClient.create(
            new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()))
        .sql(
            "update stock_document set created_at = created_at - make_interval(days => ?) where id = ?")
        .params(daysAgo, receipt)
        .update();
    bill(receipt, butcher, amount, null);
  }

  private void pay(long amount) throws Exception {
    ok(
        put(ledgerPath("payments", UUID.randomUUID())),
        manager,
        "{\"method\": \"TRANSFER\", \"amount\": %d}".formatted(amount));
  }

  private Object due() throws Exception {
    return JsonPath.<List<Object>>read(
            read(inStore("/suppliers"), manager), "$[?(@.id=='" + butcher + "')].due")
        .getFirst();
  }

  private void assertDue(LocalDate on, long overdue, boolean soon) throws Exception {
    var due = JsonPath.parse(due()).jsonString();
    assertThat(JsonPath.<String>read(due, "$.on")).isEqualTo(on.toString());
    assertThat(number(due, "$.overdue")).isEqualTo(overdue);
    assertThat(JsonPath.<Boolean>read(due, "$.soon")).isEqualTo(soon);
  }

  private UUID placeOrder(long quantity, Long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/purchase-orders/" + id)),
        manager,
        """
        {"supplierId": "%s", "lines": [{"stockItemId": "%s", "quantity": %d, "amount": %s}]}\
        """
            .formatted(butcher, beef, quantity, amount));
    return id;
  }

  private UUID receive(long quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(document(id)), keeper, receipt(quantity, butcher, null));
    return id;
  }

  private String receipt(long quantity, UUID supplier, UUID order) {
    return """
    {"kind": "RECEIPT", "supplierId": "%s", "purchaseOrderId": %s,
     "lines": [{"stockItemId": "%s", "quantity": %d}]}\
    """
        .formatted(supplier, order == null ? null : "\"" + order + "\"", beef, quantity);
  }

  private UUID bill(UUID document, UUID supplier, long amount, UUID replaces) throws Exception {
    var id = UUID.randomUUID();
    ok(put(billPath(document, id)), manager, billJson(supplier, amount, replaces));
    return id;
  }

  private String billJson(UUID supplier, long amount, UUID replaces) {
    return """
    {"supplierId": %s, "replaces": %s, "lines": [{"stockItemId": "%s", "amount": %d}]}\
    """
        .formatted(
            supplier == null ? null : "\"" + supplier + "\"",
            replaces == null ? null : "\"" + replaces + "\"",
            beef,
            amount);
  }

  private String emptyishBill() {
    return billJson(null, 0, null);
  }

  private String billPath(UUID document, UUID bill) {
    return document(document) + "/bills/" + bill;
  }

  private String document(UUID id) {
    return inStore("/stock-documents/" + id);
  }

  private String cancellation(UUID order) {
    return inStore("/purchase-orders/" + order + "/cancellation");
  }

  private String ledgerPath(String kind, UUID id) {
    return inStore("/suppliers/" + butcher + "/" + kind + "/" + id);
  }

  private String cashDecision(UUID id) {
    return inStore("/cash-movements/" + id + "/decision");
  }

  private UUID payOut(long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/shifts/" + shift + "/movements/" + id)), cashier, movement("PAY_OUT", amount));
    return id;
  }

  private String movement(String kind, long amount) {
    return "{\"kind\": \"%s\", \"amount\": %d, \"reason\": \"Trả tiền\", \"supplierId\": \"%s\"}"
        .formatted(kind, amount, butcher);
  }

  private String ledger() throws Exception {
    return read(inStore("/suppliers/" + butcher + "/entries"), manager);
  }

  private long debt() throws Exception {
    assertThat(number(ledger(), "$.debt")).isEqualTo(debtOf(butcher));
    return debtOf(butcher);
  }

  private long debtOf(UUID supplier) throws Exception {
    return JsonPath.<List<Number>>read(
            read(inStore("/suppliers"), manager), "$[?(@.id=='" + supplier + "')].debt")
        .getFirst()
        .longValue();
  }

  private Long unitCost() throws Exception {
    var cost = JsonPath.<Number>read(read(inStore("/stock"), manager), "$[0].unitCost");
    return cost == null ? null : cost.longValue();
  }

  private long onHand() throws Exception {
    return number(read(inStore("/stock"), manager), "$[0].onHand");
  }

  private List<Long> soldCosts() {
    return entryCosts("SOLD");
  }

  private List<Long> entryCosts(String kind) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select unit_cost from stock_entry where kind = ?")
                .param(kind)
                .query(Long.class)
                .list());
  }

  private String margin() throws Exception {
    var today = BusinessDay.of(Instant.now());
    return read(inStore("/margin-report?from=" + today + "&to=" + today), manager);
  }

  private static Long row(String report, UUID item, String field) {
    var found =
        JsonPath.<List<Number>>read(report, "$.items[?(@.itemId=='" + item + "')]." + field);
    return found.isEmpty() || found.getFirst() == null ? null : found.getFirst().longValue();
  }

  private void sell(int quantity) throws Exception {
    sell(pho, quantity);
  }

  private void sell(UUID item, int quantity) throws Exception {
    var id = open(item, quantity);
    long due = number(read(inStore("/orders/" + id), waiter), "$.due");
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(inStore("/takeaways/" + id + "/handed-over")), waiter, null);
  }

  private UUID open(UUID item, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + id)),
        waiter,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
            .formatted(item, quantity));
    return id;
  }
}
