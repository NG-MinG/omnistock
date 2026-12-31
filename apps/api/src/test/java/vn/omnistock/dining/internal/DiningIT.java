package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC18 của docs/specs/DIN-1. */
class DiningIT extends ShopIT {
  UUID waiter;
  UUID kitchen;
  UUID manager;
  UUID table1;
  UUID table2;
  UUID pho;
  UUID session;
  UUID order;

  @BeforeEach
  void openTable() throws Exception {
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    manager = member("MANAGER", shop.store1());
    table1 = addTable("Bàn 1");
    table2 = addTable("Bàn 2");
    pho = addItem("Phở", 50_000);
    session = UUID.randomUUID();
    order = open(session, table1);
  }

  @Test
  void twoPeopleOpeningATableShareOneSession() throws Exception {
    var free = addTable("Bàn 3");
    assertThat(
            overlap(
                "dining_table",
                free,
                () -> status(put(inStore("/sessions/" + UUID.randomUUID())), waiter, at(free)),
                () -> status(put(inStore("/sessions/" + UUID.randomUUID())), manager, at(free))))
        .containsExactly(200, 200);
    assertThat(inTenant(shop.id(), () -> count("table_session where table_id = '" + free + "'")))
        .isEqualTo(1);
    assertThat(open(UUID.randomUUID(), table1)).isEqualTo(order);
    assertThat(open(session, table1)).isEqualTo(order);
  }

  @Test
  void resendingARoundAddsNothingButDifferentContentIsRefused() throws Exception {
    var round = UUID.randomUUID();
    send(round, line(pho, 2));
    assertThat(number(send(round, line(pho, 2)), "$.total")).isEqualTo(100_000);
    assertThat(refusal(put(round(round)), waiter, lines(line(pho, 3))))
        .isEqualTo("409 ROUND_REUSED");
    assertThat(number(view(), "$.lines.length()")).isEqualTo(1);
  }

  @Test
  void twoCopiesOfOneRoundArrivingTogetherAreSentOnce() throws Exception {
    var round = UUID.randomUUID();
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(round(round)), waiter, lines(line(pho, 1))),
                () -> status(put(round(round)), waiter, lines(line(pho, 1)))))
        .containsExactly(200, 200);
    assertThat(number(view(), "$.total")).isEqualTo(50_000);
  }

  @Test
  void priceComesFromTheMenuAndIsFrozenInTheLine() throws Exception {
    send(UUID.randomUUID(), line(pho, 1).replace("}", ", \"price\": 1, \"unitPrice\": 1}"));
    ok(put(inStore("/menu/items/" + pho + "/price")), manager, "{\"price\": 70000}");
    assertThat(number(view(), "$.lines[0].unitPrice")).isEqualTo(50_000);
    assertThat(number(send(UUID.randomUUID(), line(pho, 1)), "$.total")).isEqualTo(120_000);
    for (var sql :
        List.of(
            "update order_line set unit_price = 1",
            "delete from order_line",
            "delete from order_event",
            "update order_event set kind = 'X'")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void oneUnavailableItemRefusesTheWholeRoundAndIsNamed() throws Exception {
    var group = UUID.randomUUID();
    var small = UUID.randomUUID();
    var large = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + group),
        shop.owner(),
        """
        {"name": "Cỡ", "minSelect": 1, "maxSelect": 1, "options": [
          {"id": "%s", "name": "Nhỏ", "price": 0}, {"id": "%s", "name": "Lớn", "price": 5000}]}\
        """
            .formatted(small, large));
    var tea = addItem("Trà", 20_000, group);

    var good = line(tea, 2, large);
    assertThat(number(send(UUID.randomUUID(), good), "$.total")).isEqualTo(50_000);
    for (var bad :
        List.of(
            line(tea, 1),
            line(tea, 1, small, large),
            line(tea, 1, large, large),
            line(tea, 1, small, UUID.randomUUID()),
            line(pho, 1, small))) {
      assertThat(refusal(put(round(UUID.randomUUID())), waiter, lines(good, bad)))
          .as(bad)
          .isEqualTo("409 ITEMS_UNAVAILABLE");
    }
    ok(put(inStore("/menu/items/" + pho + "/sold-out")), kitchen, "{\"soldOut\": true}");
    var response = call(put(round(UUID.randomUUID())), waiter, lines(good, line(pho, 1)));
    assertThat(response.getStatus()).isEqualTo(409);
    assertThat(response.getContentAsString(StandardCharsets.UTF_8)).contains("Phở đã hết");
    assertThat(refusal(put(round(UUID.randomUUID())), waiter, lines(line(UUID.randomUUID(), 1))))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    assertThat(number(view(), "$.total")).isEqualTo(50_000);
    assertThat(status(put(round(UUID.randomUUID())), waiter, lines(line(tea, 0, large))))
        .isEqualTo(400);
    assertThat(status(put(round(UUID.randomUUID())), waiter, "{\"lines\": []}")).isEqualTo(400);
  }

  @Test
  void totalIsAlwaysTheSumOfLinesNotCancelled() throws Exception {
    var random = new Random(20261222);
    var prices = new ArrayList<Integer>();
    var items = new ArrayList<UUID>();
    for (int i = 0; i < 4; i++) {
      prices.add(random.nextInt(200) * 500);
      items.add(addItem("Món " + i, prices.get(i)));
    }
    long expected = 0;
    for (int step = 0; step < 25; step++) {
      int pick = random.nextInt(items.size());
      int quantity = 1 + random.nextInt(5);
      send(UUID.randomUUID(), line(items.get(pick), quantity));
      expected += (long) prices.get(pick) * quantity;
      if (random.nextBoolean()) {
        var last = lastLine();
        int cancelled = 1 + random.nextInt(quantity);
        var request = requestCancel(last, cancelled);
        assertThat(number(view(), "$.total")).isEqualTo(expected);
        ok(put(decision(request)), kitchen, APPROVE);
        expected -= (long) prices.get(pick) * cancelled;
      }
      assertThat(number(view(), "$.total")).as("bước " + step).isEqualTo(expected);
    }
    assertThat(number(read(inStore("/floor"), waiter), "$[0].total")).isEqualTo(expected);
  }

  @Test
  void eitherTheCancelOrTheCookWinsNeverBoth() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    var request = requestCancel(line, 1);
    var secondCook = member("KITCHEN", shop.store1());
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(decision(request)), kitchen, APPROVE),
                () -> status(put(lineStatus(line)), secondCook, to("PREPARING"))))
        .containsExactlyInAnyOrder(204, 409);
  }

  @Test
  void whoMayApproveDependsOnWhetherTheFoodIsCooked() throws Exception {
    send(UUID.randomUUID(), line(pho, 3));
    var line = lastLine();
    var request = requestCancel(line, 1);
    var cashier = member("CASHIER", shop.store1());
    assertThat(status(put(decision(request)), cashier, APPROVE)).isEqualTo(403);
    assertThat(status(put(decision(request)), waiter, APPROVE)).isEqualTo(403);

    ok(put(lineStatus(line)), kitchen, to("PREPARING"));
    assertThat(refusal(put(decision(request)), kitchen, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
    ok(put(decision(request)), manager, APPROVE);
    assertThat(JsonPath.<List<Boolean>>read(view(), "$.lines[?(@.status=='VOIDED')].wasted"))
        .containsExactly(true);
    assertThat(number(view(), "$.total")).isEqualTo(100_000);

    // Đã in tạm tính thì món chưa nấu cũng phải qua quản lý.
    send(UUID.randomUUID(), line(pho, 1));
    var printed = requestCancel(lastLine(), 1);
    var print = newPrint();
    ok(put(print), waiter, printing("BILL", order));
    ok(put(print), waiter, printing("BILL", order));
    assertThat(number(view(), "$.billPrints")).as("gửi trùng").isEqualTo(1);
    assertThat(refusal(put(decision(printed)), kitchen, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
    var waiting = read(inStore("/cancel-requests"), kitchen);
    assertThat(JsonPath.<Boolean>read(waiting, "$[0].needsManager")).isTrue();
    assertThat(JsonPath.<String>read(waiting, "$[0].requestedBy")).isEqualTo(waiter.toString());
  }

  @Test
  void decidingTwiceCancelsOnceAndRejectionKeepsTheItem() throws Exception {
    send(UUID.randomUUID(), line(pho, 2));
    var line = lastLine();
    var request = requestCancel(line, 1);
    ok(put(cancel(line, request)), waiter, cancelJson(1)); // gửi lại
    assertThat(refusal(put(cancel(line, request)), waiter, cancelJson(2)))
        .isEqualTo("409 REQUEST_REUSED");
    assertThat(refusal(put(cancel(line, UUID.randomUUID())), waiter, cancelJson(1)))
        .isEqualTo("409 CANCEL_PENDING");
    ok(put(decision(request)), kitchen, APPROVE);
    ok(put(decision(request)), kitchen, APPROVE);
    assertThat(refusal(put(decision(request)), manager, REJECT)).isEqualTo("409 ALREADY_DECIDED");
    assertThat(number(view(), "$.total")).isEqualTo(50_000);
    assertThat(refusal(put(cancel(line, UUID.randomUUID())), waiter, cancelJson(1)))
        .isEqualTo("409 LINE_CHANGED");
    assertThat(refusal(put(lineStatus(line)), kitchen, to("READY"))).isEqualTo("409 LINE_CHANGED");

    var kept = JsonPath.<List<String>>read(view(), "$.lines[?(@.status=='SENT')].id").getFirst();
    var rejected = requestCancel(UUID.fromString(kept), 1);
    assertThat(
            refusal(put(cancel(UUID.fromString(kept), UUID.randomUUID())), waiter, cancelJson(9)))
        .isEqualTo("409 CANCEL_PENDING");
    ok(put(decision(rejected)), kitchen, REJECT);
    assertThat(number(view(), "$.total")).isEqualTo(50_000);
    assertThat(
            refusal(put(cancel(UUID.fromString(kept), UUID.randomUUID())), waiter, cancelJson(9)))
        .isEqualTo("409 TOO_MANY");
    assertThat(
            status(
                put(cancel(UUID.fromString(kept), UUID.randomUUID())),
                waiter,
                "{\"quantity\": 1, \"reason\": \"OTHER\"}"))
        .isEqualTo(400);
  }

  @Test
  void requesterCannotApproveUnlessTheyRunTheShopAlone() throws Exception {
    send(UUID.randomUUID(), line(pho, 2));
    var line = lastLine();
    var request = UUID.randomUUID();
    ok(put(cancel(line, request)), shop.owner(), cancelJson(2));
    assertThat(refusal(put(decision(request)), shop.owner(), APPROVE)).isEqualTo("409 OWN_REQUEST");
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update membership set status = 'DISABLED' where role = 'MANAGER'").update());
    assertThat(canDecide(shop.owner())).isTrue();
    ok(put(decision(request)), shop.owner(), APPROVE);
    assertThat(number(view(), "$.total")).isZero();
  }

  @Test
  void lineOnlyMovesForwardAndByTheRightPeople() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    assertThat(status(put(lineStatus(line)), waiter, to("PREPARING"))).isEqualTo(403);
    assertThat(status(put(lineStatus(line)), kitchen, to("SERVED"))).isEqualTo(403);
    assertThat(status(put(lineStatus(line)), manager, to("VOIDED"))).isEqualTo(400);
    ok(put(lineStatus(line)), kitchen, to("READY"));
    ok(put(lineStatus(line)), kitchen, to("READY"));
    assertThat(refusal(put(lineStatus(line)), kitchen, to("PREPARING")))
        .isEqualTo("409 LINE_CHANGED");
    var board = read(inStore("/kitchen"), kitchen);
    assertThat(JsonPath.<String>read(board, "$[0].orderLabel")).isEqualTo("Bàn 1");
    assertThat(read(inStore("/kitchen"), manager)).isEqualTo(board);
    for (var person :
        List.of(waiter, member("CASHIER", shop.store1()), member("WAREHOUSE", shop.store1()))) {
      assertThat(status(get(inStore("/kitchen")), person, null)).isEqualTo(403);
    }
    assertThat(board).doesNotContain("50000");
    ok(put(lineStatus(line)), waiter, to("SERVED"));
    assertThat(read(inStore("/kitchen"), kitchen)).isEqualTo("[]");
  }

  @Test
  void aWholeTicketMovesInOneCommandAndSkipsWhatIsAlreadyDone() throws Exception {
    var tea = addItem("Trà", 20_000);
    var cake = addItem("Bánh", 10_000);
    send(UUID.randomUUID(), line(pho, 1), line(tea, 1), line(cake, 1), line(pho, 2));
    var ids =
        JsonPath.<List<String>>read(view(), "$.lines[*].id").stream()
            .map(UUID::fromString)
            .toList();
    var board = read(inStore("/kitchen"), kitchen);
    assertThat(JsonPath.<String>read(board, "$[0].orderId")).isEqualTo(order.toString());
    assertThat(new HashSet<>(JsonPath.<List<String>>read(board, "$[*].roundId"))).hasSize(1);

    ok(put(decision(requestCancel(ids.get(0), 1))), kitchen, APPROVE);
    ok(put(lineStatus(ids.get(1))), kitchen, to("READY"));
    ok(put(ticket(order)), kitchen, to("READY", ids));
    ok(put(ticket(order)), kitchen, to("READY", ids));
    assertThat(JsonPath.<List<String>>read(view(), "$.lines[*].status"))
        .containsExactlyInAnyOrder("VOIDED", "READY", "READY", "READY");
    assertThat(changes(ids)).isEqualTo(3);

    var secondWaiter = member("WAITER", shop.store1());
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(ticket(order)), waiter, to("SERVED", ids)),
                () -> status(put(ticket(order)), secondWaiter, to("SERVED", ids))))
        .containsExactly(204, 204);
    assertThat(changes(ids)).isEqualTo(6);
  }

  @Test
  void aTicketIsRefusedAsAWhole() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var mine = lastLine();
    assertThat(status(put(ticket(order)), waiter, to("READY", List.of(mine)))).isEqualTo(403);
    assertThat(status(put(ticket(order)), kitchen, to("SERVED", List.of(mine)))).isEqualTo(403);
    assertThat(status(put(ticket(order)), manager, to("VOIDED", List.of(mine)))).isEqualTo(400);
    assertThat(status(put(ticket(order)), kitchen, to("READY", List.of()))).isEqualTo(400);
    assertThat(status(put(ticket(order)), kitchen, to("READY", List.of(mine, UUID.randomUUID()))))
        .isEqualTo(404);
    assertThat(status(put(ticket(UUID.randomUUID())), kitchen, to("READY", List.of(mine))))
        .isEqualTo(404);
    assertThat(
            status(
                put(ticket(order)), member("KITCHEN", shop.store2()), to("READY", List.of(mine))))
        .isEqualTo(404);
    assertThat(status(put(ticket(order)), openShop().owner(), to("READY", List.of(mine))))
        .isEqualTo(403);
    assertThat(JsonPath.<String>read(view(), "$.lines[0].status")).isEqualTo("SENT");
  }

  @Test
  void kitchenUndoesReadyButTheFoodStaysCooked() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    ok(put(lineStatus(line)), kitchen, to("PREPARING"));
    ok(put(lineStatus(line)), kitchen, to("READY"));
    var first = readyAt();
    assertThat(JsonPath.<Boolean>read(read(inStore("/kitchen"), kitchen), "$[0].canUndoReady"))
        .isTrue();
    assertThat(status(put(undo(line)), waiter, at(first))).isEqualTo(403);
    assertThat(status(put(undo(line)), member("CASHIER", shop.store1()), at(first))).isEqualTo(403);
    assertThat(status(put(undo(line)), kitchen, "{}")).isEqualTo(400);

    ok(put(undo(line)), kitchen, at(first));
    ok(put(undo(line)), kitchen, at(first)); // gửi lại
    var board = read(inStore("/kitchen"), kitchen);
    assertThat(JsonPath.<String>read(board, "$[0].status")).isEqualTo("PREPARING");
    assertThat(JsonPath.<Boolean>read(board, "$[0].canUndoReady")).isFalse();
    assertThat(inTenant(shop.id(), () -> count("order_event where kind = 'LINE_STATUS'")))
        .isEqualTo(3);

    // Lệnh hoàn tác cũ tới sau khi món đã được báo xong lần nữa.
    ok(put(lineStatus(line)), kitchen, to("READY"));
    assertThat(refusal(put(undo(line)), kitchen, at(first))).isEqualTo("409 LINE_CHANGED");
    ok(put(undo(line)), manager, at(readyAt()));

    var request = requestCancel(line, 1);
    assertThat(refusal(put(decision(request)), kitchen, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
    ok(put(decision(request)), manager, APPROVE);
    assertThat(JsonPath.<Boolean>read(view(), "$.lines[0].wasted")).isTrue();
    assertThat(refusal(put(undo(line)), kitchen, at(first))).isEqualTo("409 LINE_CHANGED");
  }

  @Test
  void readyCannotBeUndoneLateOrAfterServing() throws Exception {
    send(UUID.randomUUID(), line(pho, 1), line(pho, 1));
    var line = lastLine();
    ok(put(lineStatus(line)), kitchen, to("READY"));
    var ready = readyAt();
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update order_line set ready_at = ready_at - interval '2 minutes'").update());
    var board = read(inStore("/kitchen"), kitchen);
    assertThat(JsonPath.<List<Boolean>>read(board, "$[?(@.status=='READY')].canUndoReady"))
        .containsExactly(false);
    assertThat(refusal(put(undo(line)), kitchen, at(ready))).isEqualTo("409 UNDO_EXPIRED");
    ok(put(lineStatus(line)), waiter, to("SERVED"));
    assertThat(refusal(put(undo(line)), kitchen, at(ready))).isEqualTo("409 LINE_CHANGED");

    // Chưa báo xong lần nào thì không có gì để hoàn tác.
    assertThat(refusal(put(undo(lastLine())), kitchen, at(ready))).isEqualTo("409 LINE_CHANGED");
  }

  @Test
  void undoAndServeAtTheSameTimeLeaveOneClearResult() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    ok(put(lineStatus(line)), kitchen, to("READY"));
    var ready = readyAt();
    var results =
        overlap(
            "sales_order",
            order,
            () -> status(put(undo(line)), kitchen, at(ready)),
            () -> status(put(lineStatus(line)), waiter, to("SERVED")));
    // Mang ra luôn thắng ở kết quả cuối; hoàn tác chỉ kịp khi tới trước.
    assertThat(results.getLast()).isEqualTo(204);
    assertThat(results.getFirst()).isIn(204, 409);
    assertThat(JsonPath.<String>read(view(), "$.lines[0].status")).isEqualTo("SERVED");
  }

  @Test
  void staffWithTheSameNameAreShownWithTheirFullEmail() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    requestCancel(lastLine(), 1);
    var asked = "$[0].requestedBy";
    assertThat(JsonPath.<String>read(read(inStore("/cancel-requests"), manager), asked))
        .isEqualTo(waiter.toString());
    var namesake = member("WAITER", shop.store1());
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update membership set email = ? where user_id = ?")
                .params(waiter + "@khac.vn", namesake)
                .update());
    assertThat(JsonPath.<String>read(read(inStore("/cancel-requests"), manager), asked))
        .isEqualTo(waiter + "@x.vn");
  }

  @Test
  void movingKeepsEveryItemAndIsLogged() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    send(UUID.randomUUID(), line(pho, 2));
    open(UUID.randomUUID(), table2);
    var move = inStore("/sessions/" + session + "/table");
    assertThat(refusal(put(move), waiter, at(table2))).isEqualTo("409 TABLE_OCCUPIED");
    var free = addTable("Bàn 9");
    ok(put(move), waiter, at(free));
    ok(put(move), waiter, at(free));
    assertThat(number(view(), "$.total")).isEqualTo(150_000);
    assertThat(JsonPath.<String>read(view(), "$.label")).isEqualTo("Bàn 9");
    assertThat(
            inTenant(
                shop.id(), () -> count("order_event where kind = 'MOVED' and line_id is not null")))
        .isEqualTo(2);
    assertThat(open(UUID.randomUUID(), table1)).isNotEqualTo(order);
  }

  @Test
  void sessionClosesOnlyWhenNothingIsLeft() throws Exception {
    setting("SERVE_FIRST", 1);
    var close = inStore("/sessions/" + session + "/closed");
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    assertThat(refusal(put(close), waiter, null)).isEqualTo("409 NOT_ALL_SERVED");
    ok(put(lineStatus(line)), waiter, to("SERVED"));
    assertThat(refusal(put(close), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    var request = requestCancel(line, 1);
    assertThat(refusal(put(close), waiter, null)).isEqualTo("409 CANCEL_PENDING");
    ok(put(decision(request)), manager, APPROVE);
    ok(put(close), waiter, null);
    ok(put(close), waiter, null);
    assertThat(JsonPath.<String>read(view(), "$.status")).isEqualTo("CANCELLED");
    assertThat(refusal(put(round(UUID.randomUUID())), waiter, lines(line(pho, 1))))
        .isEqualTo("409 ORDER_CLOSED");
    assertThat(refusal(put(inStore("/sessions/" + session + "/table")), waiter, at(table2)))
        .isEqualTo("409 SESSION_CLOSED");
    assertThat(
            JsonPath.<List<Object>>read(
                read(inStore("/floor"), waiter), "$[?(@.sessionId != null)]"))
        .isEmpty();
  }

  @Test
  void tablesAreConfiguredByManagersOnly() throws Exception {
    var path = inStore("/tables/" + table2);
    assertThat(status(put(path), waiter, tableJson("X", true, 0))).isEqualTo(403);
    assertThat(refusal(put(path), manager, tableJson("bàn 1", true, 0)))
        .isEqualTo("409 TABLE_NAME_TAKEN");
    assertThat(refusal(put(path), manager, tableJson("Bàn 2b", true, 7)))
        .isEqualTo("409 EDIT_CONFLICT");
    ok(put(path), manager, tableJson("Bàn 2", true, 0));
    assertThat(refusal(put(inStore("/tables/" + table1)), manager, tableJson("Bàn 1", false, 0)))
        .isEqualTo("409 TABLE_OCCUPIED");
    ok(put(path), manager, tableJson("Bàn 2", false, 0));
    assertThat(status(put(inStore("/sessions/" + UUID.randomUUID())), waiter, at(table2)))
        .isEqualTo(404);
    assertThat(number(read(inStore("/tables"), manager), "$.length()")).isEqualTo(2);
    assertThat(number(read(inStore("/floor"), waiter), "$.length()")).isEqualTo(1);
  }

  @Test
  void otherStoresAndTenantsSeeNothing() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    var request = requestCancel(line, 1);
    var branch = shop.store1();
    // Chủ quán đi qua cửa hàng 2 để đụng vào đơn của cửa hàng 1.
    assertAllHidden("/api/v1/stores/" + shop.store2(), shop.owner(), line, request);
    var stranger = member("MANAGER", shop.store2());
    assertAllHidden("/api/v1/stores/" + branch, stranger, line, request);
    assertThat(status(get("/api/v1/stores/" + branch + "/kitchen"), stranger, null)).isEqualTo(404);
    shop = openShop();
    assertAllHidden("/api/v1/stores/" + branch, shop.owner(), line, request);
    assertAllHidden("/api/v1/stores/" + shop.store1(), shop.owner(), line, request);
    assertThat(inTenant(shop.id(), () -> count("order_line"))).isZero();
  }

  @Test
  void boardsDoNotQueryPerRow() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    requestCancel(lastLine(), 1);
    long floor = statementsFor(() -> read(inStore("/floor"), waiter));
    long kitchenBoard = statementsFor(() -> read(inStore("/kitchen"), kitchen));
    long requests = statementsFor(() -> read(inStore("/cancel-requests"), manager));
    for (int i = 10; i < 25; i++) {
      order = open(UUID.randomUUID(), addTable("Bàn " + i));
      send(UUID.randomUUID(), line(pho, 1), line(pho, 2));
      requestCancel(lastLine(), 1);
    }
    assertThat(statementsFor(() -> read(inStore("/floor"), waiter))).isEqualTo(floor);
    assertThat(statementsFor(() -> read(inStore("/kitchen"), kitchen))).isEqualTo(kitchenBoard);
    assertThat(statementsFor(() -> read(inStore("/cancel-requests"), manager))).isEqualTo(requests);
  }

  // Trợ giúp ----------------------------------------------------------------

  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  private void assertAllHidden(String store, UUID person, UUID line, UUID request)
      throws Exception {
    var orderPath = store + "/orders/" + order;
    assertThat(status(get(orderPath), person, null)).isEqualTo(404);
    assertThat(status(put(store + "/prints/" + UUID.randomUUID()), person, printing("BILL", order)))
        .isEqualTo(404);
    assertThat(status(put(orderPath + "/rounds/" + UUID.randomUUID()), person, lines(line(pho, 1))))
        .isEqualTo(404);
    assertThat(status(put(store + "/order-lines/" + line + "/status"), person, to("READY")))
        .isEqualTo(404);
    assertThat(
            status(
                put(store + "/order-lines/" + line + "/ready-undo"),
                person,
                at("2026-12-23T00:00:00Z")))
        .isEqualTo(404);
    assertThat(
            status(
                put(store + "/order-lines/" + line + "/cancel-requests/" + UUID.randomUUID()),
                person,
                cancelJson(1)))
        .isEqualTo(404);
    assertThat(status(put(store + "/cancel-requests/" + request + "/decision"), person, APPROVE))
        .isEqualTo(404);
    var sessionPath = store + "/sessions/" + session;
    assertThat(status(get(sessionPath), person, null)).isEqualTo(404);
    assertThat(status(put(sessionPath + "/closed"), person, null)).isEqualTo(404);
    assertThat(status(put(sessionPath + "/table"), person, at(table2))).isEqualTo(404);
    assertThat(status(put(store + "/sessions/" + UUID.randomUUID()), person, at(table1)))
        .isEqualTo(404);
  }

  private boolean canDecide(UUID person) throws Exception {
    return JsonPath.read(read(inStore("/cancel-requests"), person), "$[0].canDecide");
  }

  private UUID addTable(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        tableJson(name, true, 0).replace(", \"version\": 0", ""));
    return id;
  }

  private static String tableJson(String name, boolean active, int version) {
    return """
    {"area": "Tầng 1", "name": "%s", "position": 0, "active": %b, "version": %d}\
    """
        .formatted(name, active, version);
  }

  private UUID open(UUID id, UUID table) throws Exception {
    var body = ok(put(inStore("/sessions/" + id)), waiter, at(table));
    return UUID.fromString(JsonPath.read(body, "$.orderId"));
  }

  private String view() throws Exception {
    return read(inStore("/orders/" + order), waiter);
  }

  private UUID lastLine() throws Exception {
    return UUID.fromString(
        JsonPath.<List<String>>read(view(), "$.lines[?(@.status=='SENT')].id").getLast());
  }

  private String send(UUID round, String... wanted) throws Exception {
    return ok(put(round(round)), waiter, lines(wanted));
  }

  private String round(UUID round) {
    return inStore("/orders/" + order + "/rounds/" + round);
  }

  private String lineStatus(UUID line) {
    return inStore("/order-lines/" + line + "/status");
  }

  private String ticket(UUID orderId) {
    return inStore("/orders/" + orderId + "/line-statuses");
  }

  private static String to(String status, List<UUID> lines) {
    return "{\"status\": \"%s\", \"lineIds\": [%s]}"
        .formatted(
            status, lines.stream().map(l -> "\"" + l + "\"").collect(Collectors.joining(",")));
  }

  /** Số lần đổi chặng đã ghi, không kể hủy. */
  private long changes(List<UUID> lines) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "select count(*) from order_event where kind = 'LINE_STATUS' and line_id in (:ids)")
                .param("ids", lines)
                .query(Long.class)
                .single());
  }

  private String undo(UUID line) {
    return inStore("/order-lines/" + line + "/ready-undo");
  }

  private String readyAt() throws Exception {
    return JsonPath.<List<String>>read(
            read(inStore("/kitchen"), kitchen), "$[?(@.status=='READY')].readyAt")
        .getFirst();
  }

  private static String at(String readyAt) {
    return "{\"readyAt\": \"" + readyAt + "\"}";
  }

  private String cancel(UUID line, UUID request) {
    return inStore("/order-lines/" + line + "/cancel-requests/" + request);
  }

  private String decision(UUID request) {
    return inStore("/cancel-requests/" + request + "/decision");
  }

  private UUID requestCancel(UUID line, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(cancel(line, id)), waiter, cancelJson(quantity));
    return id;
  }

  private static String cancelJson(int quantity) {
    return "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity);
  }

  private static String at(UUID table) {
    return "{\"tableId\": \"" + table + "\"}";
  }

  private static String to(String status) {
    return "{\"status\": \"" + status + "\"}";
  }

  private static String lines(String... wanted) {
    return "{\"lines\": [" + String.join(",", wanted) + "]}";
  }

  private static String line(UUID item, int quantity, UUID... options) {
    var ids = new ArrayList<String>();
    for (var option : options) {
      ids.add("\"" + option + "\"");
    }
    return "{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": [%s]}"
        .formatted(item, quantity, String.join(",", ids));
  }

  @Test
  void theShopDecidesHowLongReadyCanBeUndone() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var line = lastLine();
    ok(put(lineStatus(line)), kitchen, to("READY"));
    setting("KITCHEN_UNDO", 0);
    assertThat(refusal(put(undo(line)), kitchen, at(readyAt()))).isEqualTo("409 UNDO_EXPIRED");
    setting("KITCHEN_UNDO", 5);
    ok(put(undo(line)), kitchen, at(readyAt()));
  }

  /** Mục "Hủy trước, duyệt sau" của docs/specs/DIN-1. */
  @Test
  void nobodyAnswersSoTheAskerCancelsFirstAndTheManagerDecidesLater() throws Exception {
    send(UUID.randomUUID(), line(pho, 1), line(pho, 1), line(pho, 1));
    var ids = JsonPath.<List<String>>read(view(), "$.lines[*].id");
    for (var id : ids) {
      ok(put(lineStatus(UUID.fromString(id))), kitchen, to("READY"));
    }
    var first = requestCancel(UUID.fromString(ids.get(0)), 1);
    assertThat(refusal(put(applied(first)), waiter, null)).isEqualTo("409 NEEDS_APPROVAL");
    setting("LATE_CANCEL", 1);
    setting("LATE_CANCEL_COUNT", 1);
    assertThat(refusal(put(applied(first)), waiter, null)).isEqualTo("409 TOO_EARLY");
    waited();
    assertThat(refusal(put(applied(first)), manager, null)).isEqualTo("409 NOT_YOUR_REQUEST");
    setting("LATE_CANCEL_AMOUNT", 10_000);
    assertThat(refusal(put(applied(first)), waiter, null)).isEqualTo("409 NEEDS_APPROVAL");
    setting("LATE_CANCEL_AMOUNT", 100_000);

    ok(put(applied(first)), waiter, null);
    ok(put(applied(first)), waiter, null); // gửi lại
    assertThat(number(view(), "$.total")).isEqualTo(100_000);
    assertThat(JsonPath.<Boolean>read(view(), "$.lines[0].wasted")).isTrue();

    var second = requestCancel(UUID.fromString(ids.get(1)), 1);
    waited();
    assertThat(refusal(put(applied(second)), waiter, null)).isEqualTo("409 TOO_MANY_LATE");
    assertThat(number(view(), "$.total")).as("bị từ chối thì không đổi gì").isEqualTo(100_000);

    assertThat(status(put(decision(first)), waiter, APPROVE)).isEqualTo(403);
    assertThat(refusal(put(decision(first)), kitchen, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
    assertThat(refusedToday()).as("còn chờ thì chưa tính").isZero();
    ok(put(decision(first)), manager, "{\"approve\": false}");
    assertThat(refusedToday()).isEqualTo(50_000);
    assertThat(number(view(), "$.total")).as("món đã bỏ không quay lại").isEqualTo(100_000);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count(
                        "audit_log where action in ('ITEM_CANCELLED_FIRST', 'ITEM_CANCEL_REJECTED')")))
        .isEqualTo(2);
  }

  /** docs/specs/TEN-9, AC11. */
  @Test
  void theShopMayKeepEveryCancellationFromTheKitchen() throws Exception {
    send(UUID.randomUUID(), line(pho, 1));
    var request = requestCancel(lastLine(), 1);
    setting("KITCHEN_CANCELS", 0);
    var waiting = read(inStore("/cancel-requests"), kitchen);
    assertThat(JsonPath.<List<Boolean>>read(waiting, "$[*].needsManager")).containsExactly(true);
    assertThat(refusal(put(decision(request)), kitchen, APPROVE)).isEqualTo("409 NEEDS_MANAGER");
    ok(put(decision(request)), manager, APPROVE);
    assertThat(number(view(), "$.total")).isZero();
  }

  @Test
  void afterTheGuestSawTheBillEveryCancellationWaits() throws Exception {
    setting("LATE_CANCEL", 1);
    send(UUID.randomUUID(), line(pho, 1));
    var request = requestCancel(lastLine(), 1);
    waited();
    inTenant(shop.id(), () -> jdbc.sql("update sales_order set bill_printed_at = now()").update());
    assertThat(refusal(put(applied(request)), waiter, null)).isEqualTo("409 NEEDS_APPROVAL");
  }

  private void waited() {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update cancel_request set requested_at = requested_at - interval '2 minutes'")
                .update());
  }

  private long refusedToday() throws Exception {
    return number(
        read(inStore("/days/" + BusinessDay.of(Instant.now())), manager), "$.sales.refusedCancels");
  }

  private String applied(UUID request) {
    return inStore("/cancel-requests/" + request + "/applied");
  }

  @Test
  void aShopThatDoesNotTrackServingClosesWithoutIt() throws Exception {
    var close = inStore("/sessions/" + session + "/closed");
    send(UUID.randomUUID(), line(pho, 1));
    assertThat(refusal(put(close), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    inTenant(shop.id(), () -> jdbc.sql("update sales_order set paid = 50000").update());
    ok(put(close), waiter, null);
    assertThat(JsonPath.<String>read(view(), "$.status")).isEqualTo("COMPLETED");
    assertThat(JsonPath.<String>read(view(), "$.lines[0].status")).isEqualTo("SERVED");
  }
}
