package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC11 của docs/specs/ORD-6. */
class ReturnIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";
  private static final String GOOD = "RESELLABLE";
  private static final String BROKEN = "DAMAGED";
  private static final String KEPT = "NOT_RETURNED";

  UUID cashier;
  UUID manager;
  UUID category;
  UUID can;
  UUID shirt;
  UUID drawer;
  UUID shift;

  @BeforeEach
  void openCounter() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    can = addGoods("Bia", "lon", 20_000, "null");
    shirt = addGoods("Áo", "cái", 150_000, "null");
    drawer = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        shop.owner(),
        "{\"name\": \"Quầy\", \"active\": true, \"version\": null}");
    shift = openShift(cashier, drawer);
  }

  @Test
  void returningBitByBitAddsUpToExactlyWhatWasPaid() throws Exception {
    var random = new Random(6);
    for (int round = 0; round < 6; round++) {
      var items = new ArrayList<Sold>();
      for (int i = 0; i < 3; i++) {
        var item = addGoods("H" + round + i, "cái", 1_001 + random.nextInt(90_000), "null");
        items.add(new Sold(item, 1 + random.nextInt(4)));
      }
      var order = UUID.randomUUID();
      ok(put(sale(order)), cashier, items(items));
      ok(
          put(inStore("/orders/" + order + "/discounts/" + UUID.randomUUID())),
          shop.owner(),
          "{\"percent\": %d, \"reason\": \"REGULAR_CUSTOMER\"}".formatted(1 + random.nextInt(60)));
      long total = payAndHandOver(order);
      assertThat(sum(returnsOf(order), "$.lines[*].paid")).isEqualTo(total);
      for (var line : lineIds(order)) {
        for (int left = left(order, line); left > 0; left = left(order, line)) {
          approve(giveBack(order, line, 1 + random.nextInt(left), GOOD));
        }
      }
      var after = view(order);
      assertThat(number(after, "$.refunded")).isEqualTo(total);
      assertThat(number(returnsOf(order), "$.available")).isZero();
    }
    assertLedgerMatchesOrders();
  }

  /** docs/specs/CAT-9, AC1 và AC3. */
  @Test
  void aServiceIsPaidAndRefundedWithoutTouchingStock() throws Exception {
    var haircut = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + haircut),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Cắt tóc", "price": 80000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "lần", "barcodes": [], "service": true}}\
        """
            .formatted(category));
    long items = rows("stock_item");
    var order = sell(haircut, 2);
    assertThat(rows("stock_item")).isEqualTo(items);
    assertThat(rows("stock_entry")).isZero();
    var line = lineIds(order).getFirst();
    assertThat(JsonPath.<Boolean>read(returnsOf(order), "$.lines[0].goods")).isFalse();
    assertThat(refuse(order, back(line, 1, GOOD, 80_000))).isEqualTo("409 NOT_RESTOCKABLE");
    approve(giveBack(order, line, 1, KEPT));
    assertThat(number(view(order), "$.refunded")).isEqualTo(80_000);
    assertThat(rows("stock_entry")).isZero();
  }

  @Test
  void moreThanWasBoughtIsRefusedEvenWhenTwoPeopleAsk() throws Exception {
    var order = sell(can, 3);
    var line = lineIds(order).getFirst();
    assertThat(refuse(order, back(line, 4, GOOD, 80_000))).isEqualTo("409 RETURN_TOO_MANY");
    giveBack(order, line, 2, GOOD);
    assertThat(refuse(order, back(line, 2, GOOD, 40_000))).isEqualTo("409 RETURN_TOO_MANY");

    var other = UUID.randomUUID();
    ok(put(inStore("/drawers/" + other)), manager, "{\"name\": \"Hai\", \"active\": true}");
    openShift(manager, other);
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(ticket(order)), cashier, back(line, 1, GOOD, 20_000)),
                () -> status(put(ticket(order)), manager, back(line, 1, GOOD, 20_000))))
        .containsExactlyInAnyOrder(204, 409);
    assertThat(rows("order_return")).isEqualTo(2);
  }

  @Test
  void resendingMakesOneTicketAndTheAmountMustMatch() throws Exception {
    var order = sell(can, 3);
    var line = lineIds(order).getFirst();
    var id = UUID.randomUUID();
    var path = inStore("/orders/" + order + "/returns/" + id);
    assertThat(refusal(put(path), cashier, back(line, 1, GOOD, 19_999)))
        .isEqualTo("409 RETURN_CHANGED");
    ok(put(path), cashier, back(line, 1, GOOD, 20_000));
    ok(put(path), cashier, back(line, 1, GOOD, 20_000));
    assertThat(refusal(put(path), cashier, back(line, 1, BROKEN, 20_000)))
        .isEqualTo("409 RETURN_REUSED");
    assertThat(rows("order_return")).isEqualTo(1);
    assertThat(rows("refund")).isEqualTo(1);
    approve(id);
    ok(put(path), cashier, back(line, 1, GOOD, 20_000)); // tới muộn, sau khi đã duyệt
    assertThat(number(view(order), "$.refunded")).isEqualTo(20_000);
  }

  @Test
  void nothingMovesUntilSomeoneElseApproves() throws Exception {
    var order = sell(can, 3);
    var id = giveBack(order, lineIds(order).getFirst(), 2, GOOD);
    assertThat(onHand(can)).isEqualTo(-3);
    assertThat(number(view(order), "$.refunded")).isZero();
    assertThat(status(put(decision(id)), cashier, APPROVE)).isEqualTo(403);

    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(JsonPath.<List<String>>read(waiting, "$[*].kind")).containsExactly("RETURN");
    assertThat(number(waiting, "$[0].returned.lines[0].quantity")).isEqualTo(2);
    assertThat(number(day(), "$.pendingApprovals")).isEqualTo(1);

    assertThat(JsonPath.<Boolean>read(returnsOf(order), "$.returns[0].canDecide")).isFalse();
    var forManager = read(inStore("/orders/" + order + "/returns"), manager);
    assertThat(JsonPath.<Boolean>read(forManager, "$.returns[0].canDecide")).isTrue();
    approve(id);
    approve(id);
    assertThat(refusal(put(decision(id)), manager, REJECT)).isEqualTo("409 ALREADY_DECIDED");
    assertThat(onHand(can)).isEqualTo(-1);
    assertThat(number(view(order), "$.refunded")).isEqualTo(40_000);
    assertThat(expectedAtClose()).isEqualTo(20_000);
    assertThat(rows("audit_log where action = 'RETURN_APPROVED'")).isEqualTo(1);
    assertLedgerMatchesOrders();
  }

  @Test
  void theRequesterCannotApproveUnlessAlone() throws Exception {
    ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 0}");
    openShift(manager, drawer);
    var order = sell(manager, can, 1);
    var line = lineIds(order).getFirst();
    var id = UUID.randomUUID();
    ok(put(inStore("/orders/" + order + "/returns/" + id)), manager, back(line, 1, GOOD, 20_000));
    assertThat(refusal(put(decision(id)), manager, APPROVE)).isEqualTo("409 OWN_REQUEST");
    ok(put(decision(id)), shop.owner(), APPROVE);
  }

  @Test
  void theConditionDecidesWhatReachesTheShelf() throws Exception {
    var order = sell(can, 5);
    var line = lineIds(order).getFirst();
    approve(giveBack(order, line, 1, GOOD));
    assertThat(onHand(can)).isEqualTo(-4);
    approve(giveBack(order, line, 2, BROKEN));
    assertThat(onHand(can)).isEqualTo(-4);
    assertThat(rows("stock_entry where kind = 'WRITTEN_OFF' and quantity = -2")).isEqualTo(1);
    long entries = rows("stock_entry");
    approve(giveBack(order, line, 1, KEPT));
    assertThat(rows("stock_entry")).isEqualTo(entries);

    var today = BusinessDay.of(Instant.now());
    var report = read(inStore("/stock-report?from=" + today + "&to=" + today), manager);
    assertThat(number(report, "$[0].sold")).isEqualTo(2);
    assertThat(number(report, "$[0].writtenOff")).isEqualTo(2);
  }

  @Test
  void aReturnedCaseComesBackAsSingles() throws Exception {
    var box =
        addGoods("Thùng", "thùng", 450_000, "{\"itemId\": \"%s\", \"size\": 24}".formatted(can));
    var order = sell(box, 2);
    assertThat(onHand(can)).isEqualTo(-48);
    approve(giveBack(order, lineIds(order).getFirst(), 1, GOOD));
    assertThat(onHand(can)).isEqualTo(-24);
  }

  @Test
  void cookedFoodNeverGoesBackToTheShelf() throws Exception {
    var pho = addItem("Phở", 50_000);
    var order = UUID.randomUUID();
    ok(put(inStore("/takeaways/" + order)), cashier, items(List.of(new Sold(pho, 1))));
    pay(order, 50_000);
    var line = lineIds(order).getFirst();
    assertThat(refuse(order, back(line, 1, KEPT, 50_000))).isEqualTo("409 NOT_RETURNABLE");
    ok(put(inStore("/takeaways/" + order + "/handed-over")), cashier, null);
    assertThat(refuse(order, back(line, 1, GOOD, 50_000))).isEqualTo("409 NOT_RESTOCKABLE");
    approve(giveBack(order, line, 1, KEPT));
    assertThat(number(view(order), "$.refunded")).isEqualTo(50_000);
  }

  @Test
  void anExchangeOnlyMovesTheDifference() throws Exception {
    var order = sell(can, 5);
    var line = lineIds(order).getFirst();
    // Khách bù 110.000.
    var dearer = exchange(order, back(line, 2, GOOD, 40_000, new Sold(shirt, 1)));
    assertThat(onHand(shirt)).isEqualTo(-1);
    assertThat(refusal(put(payment(dearer)), cashier, cash(150_000)))
        .isEqualTo("409 RETURN_PENDING");
    assertThat(refusal(put(newPrint()), cashier, printing("BILL", dearer)))
        .isEqualTo("409 RETURN_PENDING");
    assertThat(refusal(put(sale(dearer) + "/handed-over"), cashier, null))
        .isEqualTo("409 RETURN_PENDING");
    assertThat(JsonPath.<Boolean>read(view(dearer), "$.awaitingReturn")).isTrue();
    approve(dearer);
    assertThat(number(view(dearer), "$.due")).isEqualTo(110_000);
    pay(dearer, 110_000);
    ok(put(sale(dearer) + "/handed-over"), cashier, null);

    // Khách nhận lại 30.000.
    var cheaper =
        exchange(dearer, back(lineIds(dearer).getFirst(), 1, GOOD, 150_000, new Sold(can, 6)));
    assertThat(number(returnsOf(cheaper), "$.returns[0].toCustomer")).isEqualTo(30_000);
    approve(cheaper);
    // Đơn đổi cũng thấy phiếu đã sinh ra nó.
    assertThat(JsonPath.<String>read(returnsOf(cheaper), "$.returns[0].orderId"))
        .isEqualTo(dearer.toString());
    assertThat(number(returnsOf(dearer), "$.returns[0].toCustomer")).isZero();
    assertThat(number(returnsOf(dearer), "$.returns[1].toCustomer")).isEqualTo(30_000);
    assertThat(number(view(cheaper), "$.due")).isZero();
    ok(put(sale(cheaper) + "/handed-over"), cashier, null);

    assertThat(onHand(shirt)).isZero();
    assertThat(onHand(can)).isEqualTo(-9);
    var made = read(inStore("/orders/" + cheaper + "/payments"), cashier);
    assertThat(JsonPath.<Boolean>read(made, "$[0].fromReturn")).isTrue();
    // 100.000 lúc đầu, bù thêm 110.000, trả lại 30.000.
    assertThat(number(made, "$[0].amount")).isEqualTo(120_000);
    assertThat(expectedAtClose()).isEqualTo(100_000 + 110_000 - 30_000);
    assertThat(number(day(), "$.sales.sales")).isEqualTo(100_000 + 150_000 + 120_000);
    assertThat(number(day(), "$.sales.refunded")).isEqualTo(190_000);
    assertLedgerMatchesOrders();
  }

  @Test
  void aRejectedExchangeLeavesNothingBehind() throws Exception {
    var order = sell(can, 2);
    var line = lineIds(order).getFirst();
    var swap = exchange(order, back(line, 1, GOOD, 20_000, new Sold(shirt, 1), new Sold(shirt, 2)));
    assertThat(onHand(shirt)).isEqualTo(-3);
    ok(put(decision(swap)), manager, REJECT);
    ok(put(decision(swap)), manager, REJECT);
    assertThat(onHand(shirt)).isZero();
    assertThat(onHand(can)).isEqualTo(-2);
    assertThat(JsonPath.<String>read(view(swap), "$.status")).isEqualTo("CANCELLED");
    assertThat(number(view(order), "$.refunded")).isZero();
    assertThat(left(order, line)).isEqualTo(2);
    assertThat(expectedAtClose()).isEqualTo(40_000);
  }

  @Test
  void anExchangeThatCannotBeSoldLeavesNoTicket() throws Exception {
    var order = sell(can, 1);
    var pho = addItem("Phở", 50_000);
    var line = lineIds(order).getFirst();
    assertThat(refuse(order, back(line, 1, GOOD, 20_000, new Sold(pho, 1))))
        .isEqualTo("409 NEEDS_KITCHEN");
    assertThat(rows("order_return")).isZero();
    assertThat(rows("sales_order")).isEqualTo(1);
  }

  @Test
  void moneyAlreadyRefundedIsNotRefundedAgain() throws Exception {
    var order = sell(can, 3);
    var made = read(inStore("/orders/" + order + "/payments"), cashier);
    var refund = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + JsonPath.<String>read(made, "$[0].id") + "/refunds/" + refund)),
        cashier,
        "{\"amount\": 45000, \"reason\": \"Khách phàn nàn\"}");
    var line = lineIds(order).getFirst();
    assertThat(refuse(order, back(line, 3, GOOD, 60_000))).isEqualTo("409 RETURN_CHANGED");
    var id = giveBack(order, line, 3, GOOD, 15_000);
    ok(put(inStore("/refunds/" + refund + "/decision")), manager, APPROVE);
    approve(id);
    assertThat(number(view(order), "$.refunded")).isEqualTo(60_000);
    assertThat(onHand(can)).isZero();
    var ofReturn = refundOf(id);
    assertThat(status(put(inStore("/refunds/" + ofReturn + "/decision")), manager, APPROVE))
        .isEqualTo(404);
  }

  @Test
  void aClosedShiftCannotPayOut() throws Exception {
    var order = sell(can, 1);
    var line = lineIds(order).getFirst();
    var id = giveBack(order, line, 1, GOOD);
    assertThat(expectedAtClose()).isEqualTo(20_000);
    assertThat(refusal(put(decision(id)), manager, APPROVE)).isEqualTo("409 SHIFT_CLOSED");
    assertThat(onHand(can)).isEqualTo(-1);
    ok(put(decision(id)), manager, REJECT);
    assertThat(refuse(order, back(line, 1, GOOD, 20_000))).isEqualTo("409 NO_OPEN_SHIFT");
  }

  @Test
  void oldOrdersNeedAManager() throws Exception {
    var order = sell(can, 1);
    var line = lineIds(order).getFirst();
    age(order, 31);
    assertThat(refuse(order, back(line, 1, GOOD, 20_000))).isEqualTo("409 RETURN_EXPIRED");
    assertThat(JsonPath.<Boolean>read(returnsOf(order), "$.needsManager")).isTrue();
    var other = UUID.randomUUID();
    ok(put(inStore("/drawers/" + other)), manager, "{\"name\": \"Hai\", \"active\": true}");
    openShift(manager, other);
    ok(put(ticket(order)), manager, back(line, 1, GOOD, 20_000));
  }

  @Test
  void refundsCountOnTheDayTheyHappen() throws Exception {
    var order = sell(can, 3);
    age(order, 1);
    var yesterday = BusinessDay.of(Instant.now()).minusDays(1);
    approve(giveBack(order, lineIds(order).getFirst(), 1, GOOD));
    var before = read(inStore("/days/" + yesterday), manager);
    assertThat(number(before, "$.sales.sales")).isEqualTo(60_000);
    assertThat(number(before, "$.sales.refunded")).isZero();
    assertThat(number(day(), "$.sales.refunded")).isEqualTo(20_000);

    // Thu nhầm, hoàn rồi thu lại trước khi giao: doanh thu không hề giảm.
    var next = UUID.randomUUID();
    ok(put(sale(next)), cashier, items(List.of(new Sold(can, 1))));
    var wrong = UUID.randomUUID();
    ok(put(inStore("/orders/" + next + "/payments/" + wrong)), cashier, cash(20_000));
    var refund = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + wrong + "/refunds/" + refund)),
        cashier,
        "{\"amount\": 20000, \"reason\": \"Thu nhầm\"}");
    ok(put(inStore("/refunds/" + refund + "/decision")), manager, APPROVE);
    pay(next, 20_000);
    ok(put(sale(next) + "/handed-over"), cashier, null);
    assertThat(number(day(), "$.sales.refunded")).isEqualTo(20_000);
  }

  @Test
  void resellableGoodsGiveTheirCostBackToTheMargin() throws Exception {
    receive(can, 10, 100_000);
    var order = sell(can, 5);
    var line = lineIds(order).getFirst();
    approve(giveBack(order, line, 2, GOOD));
    approve(giveBack(order, line, 1, BROKEN));
    var today = BusinessDay.of(Instant.now());
    var margin = read(inStore("/margin-report?from=" + today + "&to=" + today), manager);
    assertThat(number(margin, "$.refunded")).isEqualTo(60_000);
    assertThat(number(margin, "$.cost")).isEqualTo(50_000);
    assertThat(number(margin, "$.returnedCost")).isEqualTo(20_000);
    assertThat(number(margin, "$.profit")).isEqualTo(100_000 - 60_000 - 50_000 + 20_000);
  }

  @Test
  void refundsWithoutGoodsAreReportedFromTheThreshold() throws Exception {
    var dear = addGoods("Ví", "cái", 99_999, "null");
    var cheap = addGoods("Kẹo", "cái", 1, "null");
    var order = UUID.randomUUID();
    ok(put(sale(order)), cashier, items(List.of(new Sold(dear, 1), new Sold(cheap, 1))));
    payAndHandOver(order);
    var returned = sell(shirt, 1);
    approve(giveBack(returned, lineIds(returned).getFirst(), 1, GOOD));
    var lines = returnsOf(order);
    approve(giveBack(order, lineNamed(lines, "Ví"), 1, KEPT));
    assertThat(JsonPath.<List<String>>read(alerts(), "$[*].rule")).isEmpty();
    approve(giveBack(order, lineNamed(lines, "Kẹo"), 1, KEPT));
    assertThat(JsonPath.<List<String>>read(alerts(), "$[*].rule"))
        .containsExactly("REFUND_WITHOUT_GOODS");
    assertThat(number(alerts(), "$[0].amount")).isEqualTo(100_000);
    assertThat(JsonPath.<String>read(alerts(), "$[0].orderId")).isEqualTo(order.toString());
  }

  @Test
  void onlyCashHandlersOfTheStoreCanReturn() throws Exception {
    var order = sell(can, 1);
    var line = lineIds(order).getFirst();
    var body = back(line, 1, GOOD, 20_000);
    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE")) {
      var person = member(role, shop.store1());
      assertThat(status(put(ticket(order)), person, body)).isEqualTo(403);
      assertThat(status(get(inStore("/orders/" + order + "/returns")), person, null))
          .isEqualTo(403);
      assertThat(status(put(decision(UUID.randomUUID())), person, APPROVE)).isEqualTo(403);
    }
    var id = giveBack(order, line, 1, GOOD);
    var elsewhere = "/api/v1/stores/" + shop.store2();
    var owner = shop.owner();
    assertThat(status(put(elsewhere + "/returns/" + id + "/decision"), owner, APPROVE))
        .isEqualTo(404);
    assertThat(status(get(elsewhere + "/orders/" + order + "/returns"), owner, null))
        .isEqualTo(404);
    var mine = shop;
    shop = openShop();
    try {
      var stranger = shop.owner();
      var foreign = inStore("");
      assertThat(status(get(foreign + "/orders/" + order + "/returns"), stranger, null))
          .isEqualTo(404);
      assertThat(status(put(foreign + "/orders/" + order + "/returns/" + id), stranger, body))
          .isEqualTo(404);
      assertThat(status(put(foreign + "/returns/" + id + "/decision"), stranger, APPROVE))
          .isEqualTo(404);
    } finally {
      shop = mine;
    }
    assertThat(refuse(order, back(UUID.randomUUID(), 1, GOOD, 0))).startsWith("404");
    assertThat(status(put(ticket(order)), cashier, back(line, 0, GOOD, 0))).isEqualTo(400);
  }

  @Test
  void theApprovalListDoesNotQueryPerTicket() throws Exception {
    var order = sell(can, 9);
    var line = lineIds(order).getFirst();
    exchange(order, back(line, 1, GOOD, 20_000, new Sold(shirt, 1)));
    long one = statementsFor(() -> read(inStore("/cash-approvals"), manager));
    for (int i = 0; i < 4; i++) {
      var other = sell(can, 2);
      exchange(other, back(lineIds(other).getFirst(), 1, GOOD, 20_000, new Sold(shirt, 1)));
    }
    assertThat(statementsFor(() -> read(inStore("/cash-approvals"), manager))).isEqualTo(one);
  }

  @Test
  void twoApproversAtOnceApplyItOnce() throws Exception {
    var order = sell(can, 2);
    var id = giveBack(order, lineIds(order).getFirst(), 1, GOOD);
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(decision(id)), manager, APPROVE),
                () -> status(put(decision(id)), shop.owner(), APPROVE)))
        .containsExactly(204, 204);
    assertThat(number(view(order), "$.refunded")).isEqualTo(20_000);
    assertThat(onHand(can)).isEqualTo(-1);
  }

  /** AC10 của docs/specs/INV-11: máy về cửa hàng thì serial của đúng máy đó được thả ra. */
  @Test
  void theSerialComesBackWithTheMachine() throws Exception {
    var phone = addGoods("Điện thoại", "cái", 1_000_000, "null");
    ok(
        put("/api/v1/menu/items/" + phone),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Điện thoại", "price": 1000000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": [], "warrantyMonths": 12},
         "version": 0}\
        """
            .formatted(category));
    var order = sell(phone, 2);
    var one = serial(order, phone, "SN-1");
    var two = serial(order, phone, "SN-2");
    var line = lineIds(order).getFirst();

    // Còn giữ lại một máy: phải nói rõ máy nào về.
    assertThat(refuse(order, back(line, 1, GOOD, 1_000_000))).isEqualTo("409 SERIAL_REQUIRED");
    assertThat(refuse(order, withSerials(back(line, 1, GOOD, 1_000_000), one, two)))
        .isEqualTo("409 TOO_MANY_SERIALS");
    assertThat(refuse(order, withSerials(back(line, 1, GOOD, 1_000_000), UUID.randomUUID())))
        .isEqualTo("409 SERIAL_CHANGED");
    var ticket = exchange(order, withSerials(back(line, 1, GOOD, 1_000_000), two));
    assertThat(JsonPath.<List<Boolean>>read(serials(order), "$.items[0].serials[*].returning"))
        .containsExactly(false, true);
    ok(put(decision(ticket)), manager, REJECT);
    assertThat(JsonPath.<List<Boolean>>read(serials(order), "$.items[0].serials[*].returning"))
        .containsExactly(false, false);

    approve(exchange(order, withSerials(back(line, 1, GOOD, 1_000_000), two)));
    var left = serials(order);
    assertThat(JsonPath.<List<String>>read(left, "$.items[0].serials[*].serial"))
        .containsExactly("SN-1");
    assertThat(number(left, "$.items[0].quantity")).isEqualTo(1);
    serial(sell(phone, 1), phone, "SN-2"); // bán lại máy đó

    // Hoàn tiền mà khách vẫn giữ máy: serial ở lại.
    approve(exchange(order, back(line, 1, KEPT, 1_000_000)));
    assertThat(JsonPath.<List<String>>read(serials(order), "$.items[0].serials[*].serial"))
        .containsExactly("SN-1");
  }

  private UUID serial(UUID order, UUID item, String serial) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/warranties/" + id)),
        cashier,
        "{\"itemId\": \"%s\", \"serial\": \"%s\"}".formatted(item, serial));
    return id;
  }

  private String serials(UUID order) throws Exception {
    return read(inStore("/orders/" + order + "/warranties"), cashier);
  }

  private static String withSerials(String body, UUID... ids) {
    return body.replaceFirst(
        "\\}\\s*$",
        Stream.of(ids)
            .map(id -> "\"" + id + "\"")
            .collect(Collectors.joining(",", ", \"serialIds\": [", "]}")));
  }

  private record Sold(UUID item, int quantity) {}

  private UUID sell(UUID item, int quantity) throws Exception {
    return sell(cashier, item, quantity);
  }

  private UUID sell(UUID seller, UUID item, int quantity) throws Exception {
    var order = UUID.randomUUID();
    ok(put(sale(order)), seller, items(List.of(new Sold(item, quantity))));
    long due = number(ok(get(inStore("/orders/" + order)), seller, null), "$.due");
    ok(put(payment(order)), seller, cash(due));
    ok(put(sale(order) + "/handed-over"), seller, null);
    return order;
  }

  private long payAndHandOver(UUID order) throws Exception {
    long total = number(view(order), "$.total");
    pay(order, total);
    ok(put(sale(order) + "/handed-over"), cashier, null);
    return total;
  }

  private void pay(UUID order, long amount) throws Exception {
    ok(put(payment(order)), cashier, cash(amount));
  }

  /** Lập phiếu với đúng số tiền máy bán hàng tính ra. */
  private UUID giveBack(UUID order, String line, int quantity, String condition) throws Exception {
    var now = returnsOf(order);
    var row = "$.lines[?(@.lineId=='%s')].".formatted(line);
    long paid = first(now, row + "paid");
    long bought = first(now, row + "quantity");
    long returned = first(now, row + "returned");
    long amount = paid * (returned + quantity) / bought - first(now, row + "refunded");
    return giveBack(order, line, quantity, condition, amount);
  }

  private UUID giveBack(UUID order, String line, int quantity, String condition, long amount)
      throws Exception {
    return exchange(order, back(line, quantity, condition, amount));
  }

  /** Trả mã phiếu, cũng là mã đơn đổi. */
  private UUID exchange(UUID order, String body) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/orders/" + order + "/returns/" + id)), cashier, body);
    return id;
  }

  private void approve(UUID id) throws Exception {
    ok(put(decision(id)), manager, APPROVE);
  }

  private String refuse(UUID order, String body) throws Exception {
    return refusal(put(ticket(order)), cashier, body);
  }

  private static String back(
      Object line, int quantity, String condition, long amount, Sold... now) {
    return """
    {"lines": [{"lineId": "%s", "quantity": %d, "condition": "%s"}], "reason": "CHANGED_MIND",
     "amount": %d, "exchange": %s}\
    """
        .formatted(
            line,
            quantity,
            condition,
            amount,
            Stream.of(now)
                .map(
                    s -> "{\"itemId\": \"%s\", \"quantity\": %d}".formatted(s.item(), s.quantity()))
                .collect(Collectors.joining(",", "[", "]")));
  }

  private static String items(List<Sold> items) {
    return items.stream()
        .map(s ->
            "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}"
                .formatted(s.item(), s.quantity()))
        .collect(Collectors.joining(",", "{\"lines\": [", "]}"));
  }

  private static String cash(long amount) {
    return "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount);
  }

  private String ticket(UUID order) {
    return inStore("/orders/" + order + "/returns/" + UUID.randomUUID());
  }

  private String decision(UUID id) {
    return inStore("/returns/" + id + "/decision");
  }

  private String sale(UUID id) {
    return inStore("/counter-sales/" + id);
  }

  private String payment(UUID order) {
    return inStore("/orders/" + order + "/payments/" + UUID.randomUUID());
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), cashier);
  }

  private String returnsOf(UUID order) throws Exception {
    return read(inStore("/orders/" + order + "/returns"), cashier);
  }

  private String day() throws Exception {
    return read(inStore("/days/" + BusinessDay.of(Instant.now())), manager);
  }

  private String alerts() throws Exception {
    return read(inStore("/risk-alerts"), shop.owner());
  }

  private List<String> lineIds(UUID order) throws Exception {
    return JsonPath.read(view(order), "$.lines[*].id");
  }

  private static String lineNamed(String returns, String name) {
    return JsonPath.<List<String>>read(returns, "$.lines[?(@.name=='" + name + "')].lineId")
        .getFirst();
  }

  private int left(UUID order, String line) throws Exception {
    var row = "$.lines[?(@.lineId=='%s')].".formatted(line);
    var now = returnsOf(order);
    return Math.toIntExact(first(now, row + "quantity") - first(now, row + "returned"));
  }

  private static long first(String json, String path) {
    return JsonPath.<List<Number>>read(json, path).getFirst().longValue();
  }

  private static long sum(String json, String path) {
    return JsonPath.<List<Number>>read(json, path).stream().mapToLong(Number::longValue).sum();
  }

  private UUID refundOf(UUID returnId) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select id from refund where return_id = ?")
                .param(returnId)
                .query(UUID.class)
                .single());
  }

  /** Đếm 0 rồi đọc số phải có. */
  private long expectedAtClose() throws Exception {
    var closed = ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 0}");
    return number(closed, "$.result.expected");
  }

  private UUID openShift(UUID person, UUID wanted) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + id)),
        person,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(wanted));
    return id;
  }

  private void age(UUID order, int days) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    update sales_order set closed_at = closed_at - make_interval(days => ?),
                      business_date = business_date - ?, number = number + 1000 where id = ?\
                    """)
                .params(days, days, order)
                .update());
  }

  private void receive(UUID stockItem, int quantity, long total) throws Exception {
    var supplier = UUID.randomUUID();
    ok(put("/api/v1/suppliers/" + supplier), shop.owner(), "{\"name\": \"NCC\", \"active\": true}");
    var id = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + id)),
        manager,
        """
        {"kind": "RECEIPT", "supplierId": "%s",
         "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(supplier, stockItem, quantity));
    ok(
        put(inStore("/stock-documents/" + id + "/bills/" + UUID.randomUUID())),
        manager,
        """
        {"lines": [{"stockItemId": "%s", "amount": %d}]}\
        """
            .formatted(stockItem, total));
  }

  private UUID addGoods(String name, String unit, long price, String pack) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "%s", "barcodes": [], "pack": %s}}\
        """
            .formatted(category, name, price, unit, pack));
    return id;
  }

  private long onHand(UUID stockItem) throws Exception {
    return first(read(inStore("/stock"), manager), "$[?(@.id=='%s')].onHand".formatted(stockItem));
  }

  private long rows(String from) {
    return inTenant(shop.id(), () -> count(from));
  }

  private void assertLedgerMatchesOrders() {
    assertThat(
            rows(
                """
                sales_order o where paid <> (
                    select coalesce(sum(amount), 0) from payment p where p.order_id = o.id)
                  or refunded <> (select coalesce(sum(amount), 0) from refund r
                    where r.order_id = o.id and r.status = 'APPROVED')
                  or (status = 'COMPLETED' and refunded <> (
                    select coalesce(sum(amount), 0) from sales_refund s where s.order_id = o.id))\
                """))
        .isZero();
  }
}
