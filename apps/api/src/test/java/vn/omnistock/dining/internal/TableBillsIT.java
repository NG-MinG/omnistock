package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC23 của docs/specs/DIN-1-gop-ban-tach-bill. */
class TableBillsIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  UUID waiter;
  UUID kitchen;
  UUID cashier;
  UUID manager;
  UUID table1;
  UUID table2;
  UUID pho;
  UUID tea;
  UUID session;
  UUID main;

  @BeforeEach
  void openTable() throws Exception {
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    table1 = addTable("Bàn 1");
    table2 = addTable("Bàn 2");
    pho = addItem("Phở", 50_000);
    tea = addItem("Trà", 10_000);
    session = UUID.randomUUID();
    main = open(session, table1);
    setting("SERVE_FIRST", 1);
  }

  @Test
  void movingItemsNeverChangesTheTotalOfTheTable() throws Exception {
    var random = new Random(20261223);
    var prices = Map.of(pho, 50_000L, tea, 10_000L);
    var bills = new ArrayList<UUID>(List.of(main));
    Map<UUID, Long> expected = new HashMap<>(Map.of(main, 0L));
    for (int step = 0; step < 45; step++) {
      var bill = bills.get(random.nextInt(bills.size()));
      var lines = linesOf(bill);
      switch (random.nextInt(4)) {
        case 0 -> {
          var item = random.nextBoolean() ? pho : tea;
          int quantity = 1 + random.nextInt(4);
          send(bill, item, quantity);
          expected.merge(bill, prices.get(item) * quantity, Long::sum);
        }
        case 1, 2 -> {
          if (lines.isEmpty()) {
            break;
          }
          var line = lines.get(random.nextInt(lines.size()));
          int quantity = 1 + random.nextInt(line.quantity());
          boolean all = lines.size() == 1 && quantity == line.quantity();
          var to = bills.get(random.nextInt(bills.size()));
          boolean fresh = to.equals(bill);
          if (all && (fresh || bill.equals(main))) {
            assertThat(
                    refusal(
                        put(move(bill, UUID.randomUUID())),
                        waiter,
                        moving(fresh ? null : to, line.id(), quantity)))
                .isEqualTo("409 NOTHING_LEFT");
            break;
          }
          var id = UUID.randomUUID();
          ok(put(move(bill, id)), waiter, moving(fresh ? null : to, line.id(), quantity));
          var target = fresh ? id : to;
          if (fresh) {
            bills.add(id);
          }
          expected.merge(bill, -line.price() * quantity, Long::sum);
          expected.merge(target, line.price() * quantity, Long::sum);
          if (all) {
            bills.remove(bill);
            expected.remove(bill);
            assertThat(JsonPath.<String>read(view(bill), "$.status")).isEqualTo("MERGED");
          }
        }
        default -> {
          if (!lines.isEmpty()) {
            var line = lines.get(random.nextInt(lines.size()));
            cancel(line.id(), line.quantity());
            expected.merge(bill, -line.price() * line.quantity(), Long::sum);
          }
        }
      }
      var body = view(main);
      Map<UUID, Long> shown =
          JsonPath.<List<Map<String, Object>>>read(body, "$.bills").stream()
              .collect(
                  Collectors.toMap(
                      b -> UUID.fromString((String) b.get("id")),
                      b -> ((Number) b.get("total")).longValue()));
      assertThat(shown).as("bước " + step).isEqualTo(expected);
    }
    long sum = expected.values().stream().mapToLong(Long::longValue).sum();
    assertThat(number(floor("Bàn 1"), "$.total")).isEqualTo(sum);
    assertThat(number(floor("Bàn 1"), "$.bills")).isEqualTo(bills.size());
    for (var bill : bills) {
      assertThat(number(view(bill), "$.total")).isEqualTo(expected.get(bill));
      assertThat(linesOf(bill).stream().mapToLong(l -> l.price() * l.quantity()).sum())
          .isEqualTo(expected.get(bill));
    }
  }

  @Test
  void resendingAMoveMovesOnceAndTwoPeopleCannotMoveTheSameItem() throws Exception {
    send(main, pho, 2);
    send(main, tea, 1);
    var line = linesOf(main).getFirst().id();
    var id = UUID.randomUUID();
    ok(put(move(main, id)), waiter, moving(null, line, 1));
    ok(put(move(main, id)), waiter, moving(null, line, 1));
    assertThat(number(view(id), "$.total")).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(view(id), "$.label")).isEqualTo("Bàn 1, bill 2");
    assertThat(refusal(put(move(main, id)), waiter, moving(null, line, 2)))
        .isEqualTo("409 MOVE_REUSED");
    assertThat(refusal(put(move(main, main)), waiter, moving(null, line, 1)))
        .isEqualTo("409 MOVE_REUSED");
    assertThat(refusal(put(move(main, UUID.randomUUID())), waiter, moving(id, line, 2)))
        .isEqualTo("409 TOO_MANY");
    assertThat(refusal(put(move(main, UUID.randomUUID())), waiter, moving(main, line, 1)))
        .isEqualTo("400 SAME_BILL");
    assertThat(
            status(
                put(move(main, UUID.randomUUID())),
                waiter,
                "{\"lines\": [%1$s, %1$s]}".formatted(part(line, 1))))
        .isEqualTo(400);

    assertThat(
            overlap(
                "sales_order",
                main,
                () -> status(put(move(main, UUID.randomUUID())), waiter, moving(id, line, 1)),
                () -> status(put(move(main, UUID.randomUUID())), cashier, moving(id, line, 1))))
        .containsExactlyInAnyOrder(204, 409);
    assertThat(number(view(id), "$.total")).isEqualTo(100_000);
    assertThat(number(floor("Bàn 1"), "$.total")).isEqualTo(110_000);
  }

  @Test
  void itemMovedWhileSomeoneElsePressesItIsNotTouchedOnTheWrongBill() throws Exception {
    send(main, pho, 1);
    send(main, tea, 1);
    var line = linesOf(main).getFirst().id();
    // Bếp bấm trong lúc món đang được chuyển: bên nào trước cũng không để món sai bill.
    var results =
        overlap(
            "sales_order",
            main,
            () -> status(put(move(main, UUID.randomUUID())), waiter, moving(null, line, 1)),
            () -> status(put(lineStatus(line)), kitchen, to("PREPARING")));
    assertThat(results.get(0)).isEqualTo(204);
    assertThat(results.get(1)).isIn(204, 409);
    ok(put(lineStatus(line)), kitchen, to("PREPARING"));
  }

  @Test
  void discountsAndPendingRequestsStayPut() throws Exception {
    send(main, pho, 1);
    send(main, pho, 1);
    send(main, tea, 2);
    var lines = linesOf(main);
    var whole = UUID.randomUUID();
    ok(put(inStore("/orders/" + main + "/discounts/" + whole)), shop.owner(), percent(10));
    assertThat(
            refusal(put(move(main, UUID.randomUUID())), waiter, moving(null, lines.get(0).id(), 1)))
        .isEqualTo("409 DISCOUNT_EXISTS");
    ok(put(inStore("/discounts/" + whole + "/removed")), cashier, null);

    var cancel = UUID.randomUUID();
    ok(put(cancelPath(lines.get(0).id(), cancel)), waiter, cancelJson(1));
    assertThat(
            refusal(put(move(main, UUID.randomUUID())), waiter, moving(null, lines.get(0).id(), 1)))
        .isEqualTo("409 CANCEL_PENDING");
    ok(put(inStore("/cancel-requests/" + cancel + "/decision")), kitchen, "{\"approve\": false}");

    assertThat(gift(cashier, lines.get(1).id(), 1)).isEqualTo("PENDING");
    assertThat(
            refusal(put(move(main, UUID.randomUUID())), waiter, moving(null, lines.get(1).id(), 1)))
        .isEqualTo("409 DISCOUNT_PENDING");

    // Món tặng đi trọn thì khoản tặng theo sang bill mới và bỏ được ở đó.
    assertThat(gift(shop.owner(), lines.get(2).id(), 2)).isEqualTo("APPROVED");
    assertThat(
            refusal(put(move(main, UUID.randomUUID())), waiter, moving(null, lines.get(2).id(), 1)))
        .isEqualTo("409 GIFT_STAYS");
    var bill2 = split(main, lines.get(2).id(), 2);
    assertThat(number(view(bill2), "$.subtotal")).isEqualTo(20_000);
    assertThat(number(view(bill2), "$.total")).isZero();
    assertThat(number(view(main), "$.discounts.length()")).isEqualTo(1); // khoản đang chờ
    assertThat(number(floor("Bàn 1"), "$.total")).isEqualTo(100_000);
    var given = JsonPath.<String>read(view(bill2), "$.discounts[0].id");
    ok(put(inStore("/discounts/" + given + "/removed")), cashier, null);
    assertThat(number(view(bill2), "$.total")).isEqualTo(20_000);
  }

  @Test
  void paidMoneyKeepsItemsOnTheBill() throws Exception {
    openShift();
    send(main, pho, 2);
    pay(main, 60_000);
    var line = linesOf(main).getFirst().id();
    assertThat(refusal(put(move(main, UUID.randomUUID())), waiter, moving(null, line, 1)))
        .isEqualTo("409 REFUND_FIRST");
    assertThat(linesOf(main).getFirst().quantity()).isEqualTo(2);
    send(main, tea, 1);
    var bill2 = split(main, linesOf(main).getLast().id(), 1);
    pay(bill2, 10_000);
    assertThat(refusal(put(payment(bill2)), cashier, cash(1))).isEqualTo("409 OVERPAID");
    assertThat(number(floor("Bàn 1"), "$.due")).isEqualTo(40_000);
  }

  @Test
  void printedMarkFollowsTheItemSoCancellingStillAlerts() throws Exception {
    send(main, pho, 2);
    send(main, tea, 1);
    ok(put(newPrint()), waiter, printing("BILL", main));
    var bill2 = split(main, linesOf(main).getFirst().id(), 1);
    var line = linesOf(bill2).getFirst().id();
    var request = UUID.randomUUID();
    ok(put(cancelPath(line, request)), waiter, cancelJson(1));
    var decision = inStore("/cancel-requests/" + request + "/decision");
    assertThat(refusal(put(decision), kitchen, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
    ok(put(decision), manager, APPROVE);
    assertThat(read(inStore("/risk-alerts"), shop.owner())).isEqualTo("[]");
    // Mỗi bill hủy một ít vẫn cộng lại thành một cảnh báo (ngưỡng 100.000đ).
    cancel(linesOf(main).getFirst().id(), 1);
    var alerts = read(inStore("/risk-alerts"), shop.owner());
    assertThat(JsonPath.<String>read(alerts, "$[0].orderId")).isEqualTo(main.toString());
    assertThat(number(alerts, "$[0].amount")).isEqualTo(100_000);
  }

  @Test
  void splittingDoesNotStretchTheDiscountLimit() throws Exception {
    // Quản lý được 20%: 220.000đ thì tặng được một cốc trà 10.000đ và phần còn lại tới 44.000đ.
    var cake = addItem("Bánh", 40_000);
    send(main, pho, 3);
    send(main, cake, 1);
    send(main, cake, 1);
    var lines = linesOf(main);
    assertThat(gift(manager, lines.get(1).id(), 1)).isEqualTo("APPROVED");
    var bill2 = split(main, lines.get(2).id(), 1);
    ok(put(move(main, UUID.randomUUID())), waiter, moving(bill2, lines.get(0).id(), 3));
    // Riêng bill 2 là 190.000đ, tặng 40.000đ mới hơn 20%; giảm 15% thì riêng bill trong hạn mức.
    var response =
        ok(
            put(inStore("/orders/" + bill2 + "/discounts/" + UUID.randomUUID())),
            manager,
            percent(15));
    assertThat(JsonPath.<String>read(response, "$.status")).isEqualTo("PENDING");
    var waiting = read(inStore("/discounts"), shop.owner());
    assertThat(JsonPath.<Boolean>read(waiting, "$[0].needsOwner")).isTrue();
    assertThat(JsonPath.<String>read(waiting, "$[0].orderLabel")).isEqualTo("Bàn 1, bill 2");
  }

  @Test
  void joiningAnOccupiedTableIntoOneBill() throws Exception {
    send(main, pho, 1);
    var otherSession = UUID.randomUUID();
    var other = open(otherSession, table2);
    send(other, tea, 3);
    assertThat(refusal(put(joined(table2)), waiter, join(null, true)))
        .isEqualTo("409 TABLE_CHANGED");
    var body = ok(put(joined(table2)), waiter, join(otherSession, true));
    ok(put(joined(table2)), waiter, join(otherSession, true)); // gửi lại
    assertThat(JsonPath.<String>read(body, "$.joined[0].tableName")).isEqualTo("Bàn 2");

    var bill = view(main);
    assertThat(number(bill, "$.total")).isEqualTo(80_000);
    assertThat(JsonPath.<List<String>>read(bill, "$.lines[*].from")).containsExactly(null, "Bàn 2");
    assertThat(number(bill, "$.bills.length()")).isEqualTo(1);
    var merged = view(other);
    assertThat(JsonPath.<String>read(merged, "$.status")).isEqualTo("MERGED");
    assertThat(JsonPath.<String>read(merged, "$.mergedInto")).isEqualTo(main.toString());
    assertThat(refusal(put(round(other)), waiter, order(pho, 1))).isEqualTo("409 ORDER_CLOSED");

    var second = floor("Bàn 2");
    assertThat(JsonPath.<String>read(second, "$.joinedTo")).isEqualTo("Bàn 1");
    assertThat(JsonPath.<String>read(second, "$.sessionId")).isEqualTo(session.toString());
    assertThat(number(second, "$.total")).isZero();
    // Màn hình cũ hỏi bàn 2, và người khác bấm mở bàn 2: đều ra bàn chính.
    assertThat(JsonPath.<String>read(read(sessionPath(otherSession), waiter), "$.id"))
        .isEqualTo(session.toString());
    assertThat(open(UUID.randomUUID(), table2)).isEqualTo(main);
    assertThat(refusal(put(sessionPath(otherSession) + "/closed"), waiter, null))
        .isEqualTo("409 TABLE_JOINED");
    assertThat(refusal(put(sessionPath(otherSession) + "/table"), waiter, at(addTable("Bàn 9"))))
        .isEqualTo("409 TABLE_JOINED");
    var third = UUID.randomUUID();
    open(third, addTable("Bàn 3"));
    assertThat(
            refusal(
                put(sessionPath(third) + "/tables/" + table2), waiter, join(otherSession, true)))
        .isEqualTo("409 TABLE_JOINED");
    assertThat(JsonPath.<String>read(read(inStore("/kitchen"), kitchen), "$[1].orderLabel"))
        .isEqualTo("Bàn 1");
  }

  @Test
  void aTableThatHasPaidKeepsItsOwnBill() throws Exception {
    openShift();
    send(main, pho, 1);
    var otherSession = UUID.randomUUID();
    var other = open(otherSession, table2);
    send(other, tea, 3);
    pay(other, 10_000);
    assertThat(refusal(put(joined(table2)), waiter, join(otherSession, true)))
        .isEqualTo("409 BILL_PAID");
    ok(put(joined(table2)), waiter, join(otherSession, false));
    assertThat(JsonPath.<List<String>>read(view(main), "$.bills[*].label"))
        .containsExactly("Bàn 1", "Bàn 2");
    assertThat(number(floor("Bàn 1"), "$.due")).isEqualTo(70_000);

    // Chuyển bàn chính không đổi tên bill để riêng.
    ok(put(sessionPath(session) + "/table"), waiter, at(addTable("Bàn 7")));
    assertThat(JsonPath.<List<String>>read(view(main), "$.bills[*].label"))
        .containsExactly("Bàn 7", "Bàn 2");

    ok(put(sessionPath(otherSession) + "/separated"), waiter, carrying(other));
    ok(put(sessionPath(otherSession) + "/separated"), waiter, carrying(other)); // gửi lại
    assertThat(number(floor("Bàn 2"), "$.due")).isEqualTo(20_000);
    assertThat(number(floor("Bàn 7"), "$.due")).isEqualTo(50_000);
    serveAll(other);
    pay(other, 20_000);
    ok(put(sessionPath(otherSession) + "/closed"), waiter, null);
    assertThat(JsonPath.<String>read(view(other), "$.status")).isEqualTo("COMPLETED");
    assertThat(JsonPath.<String>read(view(main), "$.status")).isEqualTo("OPEN");
  }

  @Test
  void emptyTableJoinsAndLeavesWithoutAnyOrder() throws Exception {
    send(main, pho, 2);
    var body = ok(put(joined(table2)), waiter, join(null, true));
    var second = UUID.fromString(JsonPath.read(body, "$.joined[0].sessionId"));
    assertThat(orderCount()).isEqualTo(1);
    assertThat(
            refusal(
                put(inStore("/tables/" + table2)),
                shop.owner(),
                """
                {"area": "Tầng 1", "name": "Bàn 2", "position": 0, "active": false, "version": 0}\
                """))
        .isEqualTo("409 TABLE_OCCUPIED");

    ok(put(sessionPath(second) + "/separated"), waiter, "{}");
    ok(put(sessionPath(second) + "/separated"), waiter, "{}");
    assertThat(JsonPath.<String>read(floor("Bàn 2"), "$.sessionId")).isNull();

    // Gộp nhầm rồi tách ra, mang theo món của mình.
    body = ok(put(joined(table2)), waiter, join(null, true));
    second = UUID.fromString(JsonPath.read(body, "$.joined[0].sessionId"));
    assertThat(refusal(put(sessionPath(second) + "/separated"), waiter, carrying(main)))
        .isEqualTo("409 MAIN_BILL");
    var bill2 = split(main, linesOf(main).getFirst().id(), 1);
    ok(put(sessionPath(second) + "/separated"), waiter, carrying(bill2));
    assertThat(JsonPath.<String>read(view(bill2), "$.label")).isEqualTo("Bàn 2");
    assertThat(number(view(main), "$.bills.length()")).isEqualTo(1);
    assertThat(
            refusal(
                put(move(main, UUID.randomUUID())),
                waiter,
                moving(bill2, linesOf(main).getFirst().id(), 1)))
        .isEqualTo("404 NOT_FOUND");
    assertThat(open(UUID.randomUUID(), table2)).isEqualTo(bill2);
  }

  @Test
  void twoTablesJoiningEachOtherNeverDeadlock() throws Exception {
    send(main, pho, 1);
    var otherSession = UUID.randomUUID();
    send(open(otherSession, table2), tea, 1);
    var first = session.compareTo(otherSession) < 0 ? session : otherSession;
    assertThat(
            overlap(
                "table_session",
                first,
                () -> status(put(joined(table2)), waiter, join(otherSession, true)),
                () ->
                    status(
                        put(sessionPath(otherSession) + "/tables/" + table1),
                        cashier,
                        join(session, true))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(
            JsonPath.<List<Integer>>read(read(inStore("/floor"), waiter), "$[*].total").stream()
                .mapToInt(Integer::intValue)
                .sum())
        .isEqualTo(60_000);
  }

  @Test
  void tableClosesOnlyWhenEveryBillIsDone() throws Exception {
    openShift();
    send(main, pho, 1);
    send(main, tea, 1);
    var bill2 = split(main, linesOf(main).getLast().id(), 1);
    ok(put(joined(table2)), waiter, join(null, true));
    serveAll(main);
    pay(main, 50_000);
    var closed = sessionPath(session) + "/closed";
    var notServed = call(put(closed), waiter, null);
    assertThat(notServed.getContentAsString(StandardCharsets.UTF_8))
        .contains("NOT_ALL_SERVED", "Bàn 1, bill 2");
    serveAll(bill2);
    assertThat(refusal(put(closed), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    assertThat(JsonPath.<String>read(view(main), "$.status")).isEqualTo("OPEN");
    pay(bill2, 10_000);
    ok(put(closed), waiter, null);
    ok(put(closed), waiter, null);
    assertThat(JsonPath.<String>read(view(bill2), "$.status")).isEqualTo("COMPLETED");
    assertThat(JsonPath.<String>read(view(main), "$.status")).isEqualTo("COMPLETED");
    assertThat(JsonPath.<String>read(floor("Bàn 2"), "$.sessionId")).isNull();
  }

  @Test
  void oneBillClosesWhileTheTableStaysOpen() throws Exception {
    openShift();
    send(main, pho, 1);
    send(main, tea, 2);
    var bill2 = split(main, linesOf(main).getLast().id(), 2);
    assertThat(refusal(put(billClosed(bill2)), waiter, null)).isEqualTo("409 NOT_ALL_SERVED");
    serveAll(bill2);
    assertThat(refusal(put(billClosed(bill2)), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    var request = UUID.randomUUID();
    ok(put(cancelPath(linesOf(bill2).getFirst().id(), request)), waiter, cancelJson(1));
    assertThat(refusal(put(billClosed(bill2)), waiter, null)).isEqualTo("409 CANCEL_PENDING");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, "{\"approve\": false}");
    pay(bill2, 20_000);

    ok(put(billClosed(bill2)), waiter, null);
    var body = ok(put(billClosed(bill2)), waiter, null); // gửi lại
    assertThat(JsonPath.<String>read(body, "$.closedAt")).isNull();
    assertThat(JsonPath.<String>read(body, "$.orderId")).isEqualTo(main.toString());
    assertThat(JsonPath.<List<String>>read(body, "$.closedBills[*].label"))
        .containsExactly("Bàn 1, bill 2");
    assertThat(number(body, "$.closedBills[0].total")).isEqualTo(20_000);
    assertThat(JsonPath.<String>read(view(bill2), "$.status")).isEqualTo("COMPLETED");
    assertThat(JsonPath.<String>read(view(main), "$.status")).isEqualTo("OPEN");
    assertThat(number(view(main), "$.bills.length()")).isEqualTo(1);
    assertThat(number(floor("Bàn 1"), "$.due")).isEqualTo(50_000);

    assertThat(refusal(put(round(bill2)), waiter, order(tea, 1))).isEqualTo("409 ORDER_CLOSED");
    var line = linesOf(main).getFirst().id();
    assertThat(refusal(put(move(main, UUID.randomUUID())), waiter, moving(bill2, line, 1)))
        .isEqualTo("409 ORDER_CLOSED");
    assertThat(
            refusal(
                put(move(bill2, UUID.randomUUID())),
                waiter,
                moving(main, linesOf(bill2).getFirst().id(), 1)))
        .isEqualTo("409 ORDER_CLOSED");

    // Bill đã dồn đi thì không đóng được; bill của bàn khác thì không thấy.
    send(main, tea, 1);
    var bill3 = split(main, linesOf(main).getLast().id(), 1);
    ok(
        put(move(bill3, UUID.randomUUID())),
        waiter,
        moving(main, linesOf(bill3).getFirst().id(), 1));
    assertThat(refusal(put(billClosed(bill3)), waiter, null)).isEqualTo("409 ORDER_CLOSED");
    var elsewhere = open(UUID.randomUUID(), table2);
    assertThat(refusal(put(billClosed(elsewhere)), waiter, null)).isEqualTo("404 NOT_FOUND");
  }

  @Test
  void theTableWorksOnAfterItsMainBillIsClosed() throws Exception {
    openShift();
    send(main, tea, 1);
    send(main, pho, 1);
    var bill2 = split(main, linesOf(main).getLast().id(), 1);
    finishBill(main, 10_000);
    var closed = view(main);

    // Bấm lại bàn thì vào bill còn mở.
    assertThat(open(UUID.randomUUID(), table1)).isEqualTo(bill2);
    send(bill2, tea, 1);
    ok(put(sessionPath(session) + "/table"), waiter, at(addTable("Bàn 7")));
    assertThat(JsonPath.<String>read(view(bill2), "$.label")).isEqualTo("Bàn 7, bill 2");
    // Đã đóng rồi mà chuyển lần nữa thì vẫn đúng bill.
    ok(put(sessionPath(session) + "/table"), waiter, at(addTable("Bàn 8")));
    assertThat(JsonPath.<String>read(view(bill2), "$.label")).isEqualTo("Bàn 8, bill 2");

    var otherSession = UUID.randomUUID();
    var other = open(otherSession, table2);
    send(other, tea, 3);
    ok(put(joined(table2)), waiter, join(otherSession, true));
    assertThat(JsonPath.<String>read(view(other), "$.mergedInto")).isEqualTo(bill2.toString());
    assertThat(number(view(bill2), "$.total")).isEqualTo(90_000);
    var bill3 = split(bill2, linesOf(bill2).getFirst().id(), 1);
    assertThat(JsonPath.<String>read(view(bill3), "$.label")).isEqualTo("Bàn 8, bill 3");
    assertThat(number(floor("Bàn 8"), "$.total")).isEqualTo(90_000);

    assertThat(refusal(put(sessionPath(session) + "/closed"), waiter, null))
        .isEqualTo("409 NOT_ALL_SERVED");
    serveAll(bill2);
    serveAll(bill3);
    pay(bill2, 40_000);
    pay(bill3, 50_000);
    var body = ok(put(sessionPath(session) + "/closed"), waiter, null);
    assertThat(JsonPath.<List<String>>read(body, "$.closedBills[*].id"))
        .startsWith(main.toString())
        .containsExactlyInAnyOrder(main.toString(), bill2.toString(), bill3.toString());
    assertThat(view(main)).isEqualTo(closed);
    assertThat(JsonPath.<String>read(floor("Bàn 2"), "$.sessionId")).isNull();
  }

  @Test
  void aTableWithAClosedMainBillJoinsAnotherTable() throws Exception {
    openShift();
    send(main, pho, 1);
    var otherSession = UUID.randomUUID();
    var other = open(otherSession, table2);
    send(other, tea, 1);
    send(other, tea, 2);
    var rest = split(other, linesOf(other).getLast().id(), 2);
    finishBill(otherSession, other, 10_000);

    ok(put(joined(table2)), waiter, join(otherSession, false));
    assertThat(JsonPath.<List<String>>read(view(main), "$.bills[*].id"))
        .containsExactly(main.toString(), rest.toString());
    ok(put(sessionPath(otherSession) + "/separated"), waiter, carrying(rest));
    ok(put(joined(table2)), waiter, join(otherSession, true));
    assertThat(number(view(main), "$.total")).isEqualTo(70_000);
    assertThat(JsonPath.<String>read(view(other), "$.status")).isEqualTo("COMPLETED");
  }

  @Test
  void twoPeopleClosingTheLastTwoBillsCloseTheTableOnce() throws Exception {
    openShift();
    send(main, pho, 1);
    send(main, tea, 1);
    var bill2 = split(main, linesOf(main).getLast().id(), 1);
    ok(put(joined(table2)), waiter, join(null, true));
    serveAll(main);
    serveAll(bill2);
    pay(main, 50_000);
    pay(bill2, 10_000);
    assertThat(
            overlap(
                "table_session",
                session,
                () -> status(put(billClosed(main)), waiter, null),
                () -> status(put(billClosed(bill2)), cashier, null)))
        .containsExactly(200, 200);
    assertThat(JsonPath.<String>read(read(sessionPath(session), waiter), "$.closedAt")).isNotNull();
    assertThat(JsonPath.<String>read(floor("Bàn 1"), "$.sessionId")).isNull();
    assertThat(JsonPath.<String>read(floor("Bàn 2"), "$.sessionId")).isNull();
    ok(put(billClosed(main)), waiter, null); // gửi lại sau khi bàn đã đóng
    ok(put(sessionPath(session) + "/closed"), waiter, null);
  }

  @Test
  void anItemSentWhileTheBillCloses() throws Exception {
    openShift();
    send(main, pho, 1);
    send(main, tea, 1);
    var bill2 = split(main, linesOf(main).getLast().id(), 1);
    serveAll(bill2);
    pay(bill2, 10_000);
    var results =
        overlap(
            "sales_order",
            bill2,
            () -> status(put(billClosed(bill2)), waiter, null),
            () -> status(put(round(bill2)), cashier, order(tea, 1)));
    assertThat(results).containsExactlyInAnyOrder(200, 409);
    boolean closed = results.getFirst() == 200;
    assertThat(JsonPath.<String>read(view(bill2), "$.status"))
        .isEqualTo(closed ? "COMPLETED" : "OPEN");
    assertThat(number(view(bill2), "$.total")).isEqualTo(closed ? 10_000 : 20_000);
  }

  @Test
  void closingABillRenewsNeitherTheDiscountLimitNorTheAlertCount() throws Exception {
    openShift();
    // Cả bàn 300.000đ, quản lý được 20% = 60.000đ.
    send(main, pho, 1);
    send(main, pho, 5);
    var lines = linesOf(main);
    ok(put(newPrint()), waiter, printing("BILL", main));
    var bill2 = split(main, lines.getLast().id(), 5);
    cancel(linesOf(bill2).getFirst().id(), 1); // 50.000đ, chưa tới ngưỡng cảnh báo
    var whole = put(inStore("/orders/" + main + "/discounts/" + UUID.randomUUID()));
    ok(whole, shop.owner(), "{\"amount\": 45000, \"reason\": \"REGULAR_CUSTOMER\"}");
    finishBill(main, 5_000);

    send(bill2, tea, 1);
    var asked = UUID.randomUUID();
    var given = ok(put(inStore("/orders/" + bill2 + "/discounts/" + asked)), cashier, percent(10));
    assertThat(JsonPath.<String>read(given, "$.status")).isEqualTo("PENDING");
    // Riêng bill 2 là 10%; cộng bill đã đóng là 66.000đ trên 260.000đ.
    assertThat(refusal(put(inStore("/discounts/" + asked + "/decision")), manager, APPROVE))
        .isEqualTo("409 NEEDS_OWNER");
    ok(put(inStore("/discounts/" + asked + "/decision")), shop.owner(), "{\"approve\": false}");

    assertThat(alerts("CANCEL_AFTER_BILL")).isEmpty();
    cancel(linesOf(bill2).getFirst().id(), 1);
    assertThat(alerts("CANCEL_AFTER_BILL")).containsExactly(100_000);
  }

  @Test
  void aTableThatPaidIsFreedWhenTheJoinedTableLeavesWithTheLastBill() throws Exception {
    openShift();
    send(main, pho, 1);
    var otherSession = UUID.randomUUID();
    var other = open(otherSession, table2);
    send(other, tea, 3);
    ok(put(joined(table2)), waiter, join(otherSession, false));
    ok(put(sessionPath(session) + "/tables/" + addTable("Bàn 3")), waiter, join(null, true));
    finishBill(main, 50_000);

    var body = ok(put(sessionPath(otherSession) + "/separated"), waiter, carrying(other));
    assertThat(JsonPath.<String>read(body, "$.closedAt")).isNotNull();
    ok(put(sessionPath(otherSession) + "/separated"), waiter, carrying(other)); // gửi lại
    assertThat(JsonPath.<String>read(floor("Bàn 1"), "$.sessionId")).isNull();
    assertThat(JsonPath.<String>read(floor("Bàn 3"), "$.sessionId")).isNull();
    assertThat(number(floor("Bàn 2"), "$.due")).isEqualTo(30_000);
    assertThat(open(UUID.randomUUID(), table1)).isNotEqualTo(main);
  }

  @Test
  void guestsWhoLeftCannotOrderOntoTheOthersBill() throws Exception {
    openShift();
    send(main, pho, 1);
    var code =
        JsonPath.<String>read(
            ok(put(inStore("/tables/" + table1 + "/qr-code")), shop.owner(), "{}"), "$.code");
    var first = UUID.randomUUID();
    guest(code, "/rounds/" + first, order(tea, 1));
    ok(put(inStore("/guest-rounds/" + first + "/decision")), waiter, APPROVE);
    var bill2 = split(main, linesOf(main).getFirst().id(), 1);
    finishBill(main, 10_000);

    var late = UUID.randomUUID();
    var seen = guest(code, "/rounds/" + late, order(tea, 2));
    assertThat(JsonPath.<String>read(seen, "$.latestRound.state")).isEqualTo("WAITING");
    assertThat(number(seen, "$.order.total")).isEqualTo(50_000);
    ok(put(inStore("/guest-rounds/" + late + "/decision")), waiter, APPROVE);
    assertThat(number(view(bill2), "$.total")).isEqualTo(70_000);
  }

  @Test
  void anItemAtAJoinedTableWhoseBillIsClosedGoesToTheGroup() throws Exception {
    openShift();
    send(main, pho, 1);
    var otherSession = UUID.randomUUID();
    var other = open(otherSession, table2);
    send(other, tea, 1);
    ok(put(joined(table2)), waiter, join(otherSession, false));
    finishBill(other, 10_000);
    var code =
        JsonPath.<String>read(
            ok(put(inStore("/tables/" + table2 + "/qr-code")), shop.owner(), "{}"), "$.code");
    var round = UUID.randomUUID();
    guest(code, "/rounds/" + round, order(tea, 2));
    ok(put(inStore("/guest-rounds/" + round + "/decision")), waiter, APPROVE);
    assertThat(number(view(main), "$.total")).isEqualTo(70_000);
  }

  @Test
  void guestsAtAJoinedTableKeepOrdering() throws Exception {
    send(main, pho, 1);
    var code =
        JsonPath.<String>read(
            ok(put(inStore("/tables/" + table2 + "/qr-code")), shop.owner(), "{}"), "$.code");
    var early = UUID.randomUUID();
    guest(code, "/rounds/" + early, order(tea, 1)); // gửi lúc bàn 2 còn trống
    ok(put(joined(table2)), waiter, join(null, true));
    ok(put(inStore("/guest-rounds/" + early + "/decision")), waiter, APPROVE);
    var seen = guest(code, "/rounds/" + UUID.randomUUID(), order(tea, 2));
    assertThat(JsonPath.<String>read(seen, "$.tableName")).isEqualTo("Bàn 2");
    assertThat(number(seen, "$.order.total")).isEqualTo(80_000);
    assertThat(number(view(main), "$.total")).isEqualTo(80_000);

    split(main, linesOf(main).getFirst().id(), 1);
    guest(code, "/calls/STAFF", null);
    var requests = read(inStore("/guest-requests"), waiter);
    assertThat(JsonPath.<String>read(requests, "$.calls[0].tableName")).isEqualTo("Bàn 2");
    assertThat(number(guest(code, "/rounds/" + UUID.randomUUID(), order(tea, 1)), "$.order.total"))
        .isEqualTo(90_000);

    // Bàn 2 ra riêng cùng bill của mình thì điện thoại đi theo bill đó.
    var second =
        UUID.fromString(JsonPath.read(read(sessionPath(session), waiter), "$.joined[0].sessionId"));
    var own = split(main, linesOf(main).getFirst().id(), 1);
    ok(put(sessionPath(second) + "/separated"), waiter, carrying(own));
    guest(code, "/rounds/" + UUID.randomUUID(), order(pho, 1));
    assertThat(number(view(own), "$.total")).isEqualTo(60_000);
  }

  @Test
  void everyMovedItemIsWrittenOnBothBillsAndHistoryCannotBeEdited() throws Exception {
    send(main, pho, 3);
    var line = linesOf(main).getFirst().id();
    var bill2 = split(main, line, 1);
    var events = "order_event where kind = 'BILL_MOVED' and to_value = '" + bill2 + "'";
    assertThat(inTenant(shop.id(), () -> count(events + " and order_id = '" + main + "'")))
        .isEqualTo(1);
    assertThat(inTenant(shop.id(), () -> count(events + " and order_id = '" + bill2 + "'")))
        .isEqualTo(1);
    for (var sql : List.of("delete from bill_move", "update bill_move set content = ''")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void othersCannotTouchTheBills() throws Exception {
    send(main, pho, 2);
    var line = linesOf(main).getFirst().id();
    var second = open(UUID.randomUUID(), table2);
    var body = moving(null, line, 1);
    for (var person : List.of(kitchen, member("WAREHOUSE", shop.store1()))) {
      assertThat(status(put(move(main, UUID.randomUUID())), person, body)).isEqualTo(403);
      assertThat(status(put(joined(table2)), person, join(null, true))).isEqualTo(403);
      assertThat(status(put(sessionPath(session) + "/separated"), person, "{}")).isEqualTo(403);
      assertThat(status(put(billClosed(main)), person, null)).isEqualTo(403);
    }
    assertThat(refusal(put(move(main, UUID.randomUUID())), waiter, moving(second, line, 1)))
        .isEqualTo("404 NOT_FOUND");
    var elsewhere = "/api/v1/stores/" + shop.store2();
    var mine = shop;
    assertHidden(elsewhere, mine.owner(), body);
    shop = openShop();
    assertHidden("/api/v1/stores/" + mine.store1(), shop.owner(), body);
    assertHidden("/api/v1/stores/" + shop.store1(), shop.owner(), body);
    shop = mine;
  }

  private void assertHidden(String store, UUID person, String body) throws Exception {
    assertThat(status(put(store + "/orders/" + main + "/moves/" + UUID.randomUUID()), person, body))
        .isEqualTo(404);
    var path = store + "/sessions/" + session;
    assertThat(status(put(path + "/tables/" + table2), person, join(null, true))).isEqualTo(404);
    assertThat(status(put(path + "/separated"), person, "{}")).isEqualTo(404);
    assertThat(status(put(path + "/bills/" + main + "/closed"), person, null)).isEqualTo(404);
  }

  @Test
  void floorCostsTheSameHoweverManyBillsAndJoinedTables() throws Exception {
    send(main, pho, 5);
    long before = statementsFor(() -> read(inStore("/floor"), waiter));
    for (int i = 0; i < 3; i++) {
      split(main, linesOf(main).getFirst().id(), 1);
      ok(
          put(sessionPath(session) + "/tables/" + addTable("Bàn thêm " + i)),
          waiter,
          join(null, true));
    }
    assertThat(statementsFor(() -> read(inStore("/floor"), waiter))).isEqualTo(before);
  }

  private record Line(UUID id, int quantity, long price) {}

  private List<Line> linesOf(UUID order) throws Exception {
    return JsonPath.<List<Map<String, Object>>>read(view(order), "$.lines[?(@.status!='VOIDED')]")
        .stream()
        .map(l ->
            new Line(
                UUID.fromString((String) l.get("id")),
                (Integer) l.get("quantity"),
                ((Number) l.get("unitPrice")).longValue()))
        .toList();
  }

  private String floor(String table) throws Exception {
    var found =
        JsonPath.<List<Map<String, Object>>>read(
            read(inStore("/floor"), waiter), "$[?(@.name=='" + table + "')]");
    return JsonPath.parse(found.getFirst()).jsonString();
  }

  private long orderCount() {
    return inTenant(shop.id(), () -> count("sales_order"));
  }

  private UUID split(UUID from, UUID line, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(move(from, id)), waiter, moving(null, line, quantity));
    return id;
  }

  private void serveAll(UUID order) throws Exception {
    for (var line : linesOf(order)) {
      ok(put(lineStatus(line.id())), waiter, to("SERVED"));
    }
  }

  /** Mang ra hết, thu đủ, rồi đóng riêng bill. */
  private void finishBill(UUID order, long amount) throws Exception {
    finishBill(session, order, amount);
  }

  private void finishBill(UUID at, UUID order, long amount) throws Exception {
    serveAll(order);
    pay(order, amount);
    ok(put(sessionPath(at) + "/bills/" + order + "/closed"), waiter, null);
  }

  private String billClosed(UUID order) {
    return sessionPath(session) + "/bills/" + order + "/closed";
  }

  private List<Integer> alerts(String rule) throws Exception {
    return JsonPath.read(
        read(inStore("/risk-alerts"), shop.owner()), "$[?(@.rule == '" + rule + "')].amount");
  }

  private void cancel(UUID line, int quantity) throws Exception {
    var request = UUID.randomUUID();
    ok(put(cancelPath(line, request)), waiter, cancelJson(quantity));
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
  }

  private String gift(UUID person, UUID line, int quantity) throws Exception {
    return JsonPath.read(
        ok(
            put(inStore("/order-lines/" + line + "/gifts/" + UUID.randomUUID())),
            person,
            "{\"quantity\": %d, \"reason\": \"APOLOGY\"}".formatted(quantity)),
        "$.status");
  }

  private void openShift() throws Exception {
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private void pay(UUID order, long amount) throws Exception {
    ok(put(payment(order)), cashier, cash(amount));
  }

  private String payment(UUID order) {
    return inStore("/orders/" + order + "/payments/" + UUID.randomUUID());
  }

  private static String cash(long amount) {
    return "{\"amount\": %1$d, \"tendered\": %1$d}".formatted(amount);
  }

  private String guest(String code, String path, String json) throws Exception {
    var request =
        put("/api/v1/public" + path)
            .header("X-Table-Code", code)
            .header("X-Guest-Key", "a".repeat(43));
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    var response = mvc.perform(request).andReturn().getResponse();
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private UUID addTable(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        "{\"area\": \"Tầng 1\", \"name\": \"%s\", \"position\": 0, \"active\": true}"
            .formatted(name));
    return id;
  }

  private UUID open(UUID id, UUID table) throws Exception {
    return UUID.fromString(JsonPath.read(ok(put(sessionPath(id)), waiter, at(table)), "$.orderId"));
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), waiter);
  }

  private void send(UUID order, UUID item, int quantity) throws Exception {
    ok(put(round(order)), waiter, order(item, quantity));
  }

  private String round(UUID order) {
    return inStore("/orders/" + order + "/rounds/" + UUID.randomUUID());
  }

  private static String order(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
        .formatted(item, quantity);
  }

  private String sessionPath(UUID id) {
    return inStore("/sessions/" + id);
  }

  private String joined(UUID table) {
    return sessionPath(session) + "/tables/" + table;
  }

  private static String join(UUID seen, boolean oneBill) {
    return "{\"sessionId\": %s, \"oneBill\": %b}"
        .formatted(seen == null ? "null" : "\"" + seen + "\"", oneBill);
  }

  private static String carrying(UUID order) {
    return "{\"orderId\": \"" + order + "\"}";
  }

  private String move(UUID from, UUID id) {
    return inStore("/orders/" + from + "/moves/" + id);
  }

  private static String moving(UUID to, UUID line, int quantity) {
    return "{\"toOrderId\": %s, \"lines\": [%s]}"
        .formatted(to == null ? "null" : "\"" + to + "\"", part(line, quantity));
  }

  private static String part(UUID line, int quantity) {
    return "{\"lineId\": \"%s\", \"quantity\": %d}".formatted(line, quantity);
  }

  private String lineStatus(UUID line) {
    return inStore("/order-lines/" + line + "/status");
  }

  private String cancelPath(UUID line, UUID request) {
    return inStore("/order-lines/" + line + "/cancel-requests/" + request);
  }

  private static String cancelJson(int quantity) {
    return "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity);
  }

  private static String percent(int percent) {
    return "{\"percent\": %d, \"reason\": \"REGULAR_CUSTOMER\"}".formatted(percent);
  }

  private static String at(UUID table) {
    return "{\"tableId\": \"" + table + "\"}";
  }

  private static String to(String status) {
    return "{\"status\": \"" + status + "\"}";
  }
}
