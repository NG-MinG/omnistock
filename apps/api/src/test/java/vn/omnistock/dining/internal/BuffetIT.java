package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC21 của docs/specs/DIN-9. */
class BuffetIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final long ADULT = 299_000;
  private static final long CHILD = 149_000;

  private record Plan(UUID id, UUID adult, UUID child, UUID baby) {}

  private record Table(UUID id, UUID session, UUID bill) {}

  UUID waiter;
  UUID kitchen;
  UUID cashier;
  UUID manager;
  UUID grill;
  UUID drinks;
  UUID extra;
  UUID beef;
  UUID beer;
  UUID cheese;
  UUID cheesy;
  Plan plan;

  @BeforeEach
  void prepare() throws Exception {
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    setting("SHOW_BUFFET", 1);
    grill = category("Nướng", false);
    drinks = category("Đồ uống", false);
    extra = category("Hải sản", true);
    cheese = UUID.randomUUID();
    var toppings = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + toppings),
        shop.owner(),
        """
        {"name": "Thêm", "minSelect": 0, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Phô mai", "price": 20000}]}\
        """
            .formatted(cheese));
    beef = item(grill, "Ba chỉ bò", 89_000);
    cheesy = item(grill, "Sườn nướng", 99_000, toppings);
    beer = item(drinks, "Bia", 30_000);
    plan = plan("Buffet 299", 120, 15, ADULT, CHILD, grill);
  }

  /** AC1. */
  @Test
  void guestsPayForTicketsAndExtrasOnly() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    var table = open("Bàn 1");
    var sold = sell(table, plan, 4, 2, 6);
    assertThat(number(sold, "$.subtotal")).isEqualTo(4 * ADULT + 2 * CHILD);
    call(table, beef, 10);
    call(table, beer, 2);
    var bill = bill(table);
    assertThat(number(bill, "$.subtotal")).isEqualTo(1_554_000);
    assertThat(number(bill, "$.serviceFee")).isEqualTo(77_700);
    var dish = line(bill, "Ba chỉ bò");
    assertThat(dish.get("unitPrice")).isEqualTo(0);
    assertThat(dish.get("listPrice")).isEqualTo(89_000);
    assertThat(line(bill, "Vé người lớn").get("ticket")).isEqualTo(true);
    var seen = session(table);
    assertThat(number(seen, "$.guests")).isEqualTo(6);
    assertThat(number(seen, "$.buffet.tickets")).isEqualTo(6);
    assertThat(minutesLeft(seen)).isEqualTo(120);
    assertThat(JsonPath.<List<String>>read(read(inStore("/kitchen"), kitchen), "$[*].name"))
        .as("vé không xuống bếp")
        .containsExactly("Ba chỉ bò", "Bia");
  }

  /** AC2, AC3. */
  @Test
  void withoutTheRightTicketDishesCostTheirUsualPriceOrAreRefused() throws Exception {
    var crab = item(extra, "Cua", 250_000);
    var table = open("Bàn 1");
    call(table, beef, 1);
    assertThat(number(bill(table), "$.subtotal")).isEqualTo(89_000);
    assertThat(refusal(put(round(table)), waiter, lines(crab, 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");

    var big = plan("Buffet 399", 120, 15, 399_000, 199_000, grill, extra);
    var cheap = open("Bàn 2");
    sell(cheap, plan, 2, 0, 2);
    assertThat(refusal(put(round(cheap)), waiter, lines(crab, 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    category(extra, "Hải sản", false, 0);
    call(cheap, crab, 1);
    assertThat(number(bill(cheap), "$.subtotal")).isEqualTo(2 * ADULT + 250_000);

    var rich = open("Bàn 3");
    sell(rich, big, 2, 0, 2);
    call(rich, crab, 1);
    assertThat(number(bill(rich), "$.subtotal")).isEqualTo(2 * 399_000);
  }

  /** AC2, phía khách quét mã; AC8, phần gửi trước mà nhận sau; quy tắc 15. */
  @Test
  void guestsSeeWhatTheTicketCoversAndRoundsSentInTimeStillCount() throws Exception {
    var crab = item(extra, "Cua", 250_000);
    var table = open("Bàn 1");
    var code = code(table);
    var menu = guest(code, "/menu", null);
    assertThat(JsonPath.<List<String>>read(menu, "$.categories[*].name"))
        .contains("Nướng", "Hải sản")
        .doesNotContain("Buffet 299");
    assertThat(JsonPath.<List<Integer>>read(menu, "$.buffets[0].tickets[*].price"))
        .containsExactly((int) ADULT, (int) CHILD, 0);
    assertThat(guestRefusal(code, crab)).isEqualTo("409 ITEMS_UNAVAILABLE");
    assertThat(guestRefusal(code, plan.adult())).isEqualTo("409 ITEMS_UNAVAILABLE");

    sell(table, plan, 2, 0, 2);
    var round = UUID.randomUUID();
    var seen = guest(code, "/rounds/" + round, lines(beef, 3));
    assertThat(number(seen, "$.latestRound.total")).isZero();
    assertThat(JsonPath.<Boolean>read(seen, "$.latestRound.lines[0].inTicket")).isTrue();
    assertThat(number(seen, "$.buffet.tickets")).isEqualTo(2);

    endIn(table, 10);
    assertThat(refusal(put(round(table)), waiter, lines(beef, 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    sentEarlier(round, 10);
    ok(put(inStore("/guest-rounds/" + round + "/decision")), waiter, APPROVE);
    assertThat(line(bill(table), "Ba chỉ bò").get("amount")).isEqualTo(0);
    assertThat(guestRefusal(code, beef)).isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  /** Vé bị hủy hết trong lúc lượt của khách còn chờ thì món 0 ₫ không được nhận. */
  @Test
  void aWaitingRoundLosesItsFreePriceWithTheTickets() throws Exception {
    var table = open("Bàn 1");
    var code = code(table);
    sell(table, plan, 1, 0, 1);
    var round = UUID.randomUUID();
    guest(code, "/rounds/" + round, lines(beef, 3));
    cancel(lineId(table, "Vé người lớn"), 1, manager);
    assertThat(refusal(put(inStore("/guest-rounds/" + round + "/decision")), waiter, APPROVE))
        .isEqualTo("409 NO_TICKETS");
  }

  /** AC4, AC5. */
  @Test
  void priceComesFromTheServerAndPaidOptionsStillCost() throws Exception {
    var table = open("Bàn 1");
    var fake =
        """
        {"lines": [{"itemId": "%s", "quantity": 1, "optionIds": [], "unitPrice": 0,
                    "inTicket": true, "listPrice": 1}]}\
        """;
    call(put(round(table)), waiter, fake.formatted(beef));
    assertThat(JsonPath.<List<Integer>>read(bill(table), "$.lines[*].amount"))
        .allMatch(a -> a == 89_000);

    var other = open("Bàn 2");
    sell(other, plan, 1, 0, 1);
    ok(
        put(round(other)),
        waiter,
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": [\"%s\"]}]}"
            .formatted(cheesy, cheese));
    var line = line(bill(other), "Sườn nướng");
    assertThat(line.get("amount")).isEqualTo(20_000);
    assertThat(line.get("listPrice")).isEqualTo(99_000);
  }

  /** AC6. */
  @Test
  void aSaleSentTwiceCountsOnceAndTwoPlansCannotBothWin() throws Exception {
    var table = open("Bàn 1");
    var sale = inStore("/orders/" + table.bill() + "/buffet-sales/" + UUID.randomUUID());
    var body = sale(plan, 2, 0, 2);
    ok(put(sale), waiter, body);
    var before = session(table);
    ok(put(sale), waiter, body);
    var after = session(table);
    assertThat(number(after, "$.buffet.tickets")).isEqualTo(2);
    assertThat(JsonPath.<String>read(after, "$.buffet.endsAt"))
        .isEqualTo(JsonPath.<String>read(before, "$.buffet.endsAt"));
    assertThat(refusal(put(sale), waiter, sale(plan, 3, 0, 3))).isEqualTo("409 SALE_REUSED");

    var big = plan("Buffet 399", 120, 15, 399_000, 199_000, grill);
    var busy = open("Bàn 2");
    var answers =
        overlap(
            "sales_order",
            busy.bill(),
            () -> status(put(saleOf(busy)), waiter, sale(plan, 2, 0, 2)),
            () -> status(put(saleOf(busy)), cashier, sale(big, 2, 0, 2)));
    assertThat(answers).containsExactlyInAnyOrder(200, 409);
    assertThat(number(session(busy), "$.buffet.tickets")).isEqualTo(2);
  }

  /** AC7. */
  @Test
  void theFirstSaleNeedsGuestsAndLaterOnesDoNotMoveTheClock() throws Exception {
    var table = open("Bàn 1");
    assertThat(refusal(put(saleOf(table)), waiter, sale(plan, 2, 0, null)))
        .isEqualTo("400 GUESTS_REQUIRED");
    sell(table, plan, 2, 0, 2);
    endIn(table, 60);
    var ends = JsonPath.<String>read(session(table), "$.buffet.endsAt");
    ok(put(saleOf(table)), waiter, sale(plan, 1, 0, 3));
    var after = session(table);
    assertThat(JsonPath.<String>read(after, "$.buffet.endsAt")).isEqualTo(ends);
    assertThat(number(after, "$.buffet.tickets")).isEqualTo(3);
    assertThat(number(after, "$.guests")).isEqualTo(3);
    ok(put(saleOf(table)), waiter, sale(plan, 1, 0, null));
    assertThat(refusal(put(saleOf(table)), waiter, sale(plan, 1, 0, 1)))
        .isEqualTo("409 REASON_REQUIRED");
  }

  /** AC8, AC9. */
  @Test
  void afterLastOrderOnlyAnExtensionBringsTheTicketDishesBack() throws Exception {
    var table = open("Bàn 1");
    sell(table, plan, 2, 0, 2);
    endIn(table, 14);
    assertThat(refusal(put(round(table)), waiter, lines(beef, 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    call(table, beer, 1);

    var extension = extensionOf(table);
    var body = "{\"minutes\": 30, \"reason\": \"Bếp ra món chậm\"}";
    assertThat(status(put(extension), waiter, body)).isEqualTo(403);
    ok(put(extension), manager, body);
    ok(put(extension), manager, body);
    assertThat(number(session(table), "$.buffet.extendedMinutes")).as("gửi lại").isEqualTo(30);
    call(table, beef, 1);
    assertThat(audited("BUFFET_EXTENDED")).isEqualTo(1);

    endIn(table, -40);
    ok(put(extensionOf(table)), manager, body.replace("30", "60"));
    call(table, beef, 1); // hết giờ từ lâu vẫn gọi lại được
    assertThat(refusal(put(extensionOf(table)), manager, body.replace("30", "31")))
        .isEqualTo("409 TOO_LONG");
    ok(put(extensionOf(table)), manager, body);
    assertThat(status(put(extensionOf(table)), manager, body.replace("30", "61"))).isEqualTo(400);
  }

  /** AC10. */
  @Test
  void closingShortOfTicketsNeedsAReasonAndTellsTheOwner() throws Exception {
    openShift();
    var full = open("Bàn 1");
    ok(
        put(saleOf(full)),
        waiter,
        "{\"planId\": \"%s\", \"guests\": 6, \"tickets\": [%s, %s]}"
            .formatted(plan.id(), ticket(plan.adult(), 5), ticket(plan.baby(), 1)));
    pay(full);
    ok(put(closed(full)), waiter, null);

    var table = open("Bàn 2");
    sell(table, plan, 4, 0, 6);
    pay(table);
    assertThat(refusal(put(closed(table)), waiter, null)).isEqualTo("409 TICKETS_SHORT");
    assertThat(refusal(put(closed(table)), waiter, "{\"ticketsShortReason\": \" \"}"))
        .isEqualTo("409 TICKETS_SHORT");
    ok(put(closed(table)), cashier, "{\"ticketsShortReason\": \"Khách không ăn\"}");
    assertThat(audited("BUFFET_SHORT")).isEqualTo(1);
    var alerts =
        JsonPath.<List<Map<String, Object>>>read(
            read(inStore("/risk-alerts"), shop.owner()), "$[?(@.rule == 'TICKETS_SHORT')]");
    assertThat(alerts).hasSize(1);
    assertThat(alerts.getFirst())
        .containsEntry("amount", (int) (2 * CHILD))
        .containsEntry("hits", 2)
        .containsEntry("sample", 6);
  }

  /** AC11. */
  @Test
  void loweringGuestsNeedsAReasonAndDoesNotHideTheGap() throws Exception {
    openShift();
    var table = open("Bàn 1");
    guests(table, 6, null);
    guests(table, 5, null); // chưa có vé thì như docs/specs/DIN-7
    guests(table, 6, null);
    sell(table, plan, 4, 0, 6);
    var path = inStore("/sessions/" + table.session() + "/guests");
    assertThat(refusal(put(path), waiter, "{\"guests\": 4}")).isEqualTo("409 REASON_REQUIRED");
    assertThat(refusal(put(path), waiter, "{\"guests\": null}")).isEqualTo("409 GUESTS_REQUIRED");
    guests(table, 4, "Hai khách về trước");
    assertThat(audited("GUESTS_LOWERED")).isEqualTo(1);
    pay(table);
    ok(put(closed(table)), waiter, null);
    assertThat(alerts()).containsExactly((int) (2 * CHILD));
  }

  @Test
  void theOwnerMayRaiseTheLimitOrTurnTheAlertOff() throws Exception {
    openShift();
    setting("ALERT_TICKETS_SHORT_AMOUNT", 300_000);
    closeShort("Bàn 1");
    assertThat(alerts()).isEmpty();
    setting("ALERT_TICKETS_SHORT_AMOUNT", 100_000);
    setting("ALERT_TICKETS_SHORT", 0);
    closeShort("Bàn 2");
    assertThat(alerts()).isEmpty();
    setting("ALERT_TICKETS_SHORT", 1);
    closeShort("Bàn 3");
    assertThat(alerts()).hasSize(1);
  }

  /** AC12. */
  @Test
  void onlyManagersCancelTicketsAndTheLastOneStaysOnceDishesWereCalled() throws Exception {
    setting("LATE_CANCEL", 1);
    var table = open("Bàn 1");
    sell(table, plan, 2, 0, 2);
    var ticket = lineId(table, "Vé người lớn");
    var request = ask(ticket, 1);
    var decision = put(inStore("/cancel-requests/" + request + "/decision"));
    assertThat(status(decision, kitchen, APPROVE)).isEqualTo(403);
    assertThat(refusal(put(inStore("/cancel-requests/" + request + "/applied")), waiter, null))
        .isEqualTo("409 NEEDS_APPROVAL");
    approve(request, manager);
    assertThat(number(session(table), "$.buffet.tickets")).isEqualTo(1);

    call(table, beef, 1);
    var last = lineId(table, "Vé người lớn");
    var path = inStore("/order-lines/" + last + "/cancel-requests/" + UUID.randomUUID());
    assertThat(refusal(put(path), waiter, cancelJson(1))).isEqualTo("409 LAST_TICKET");

    var other = open("Bàn 2");
    sell(other, plan, 1, 0, 1);
    var pending = ask(lineId(other, "Vé người lớn"), 1);
    call(other, beef, 1);
    assertThat(refusal(put(inStore("/cancel-requests/" + pending + "/decision")), manager, APPROVE))
        .isEqualTo("409 LAST_TICKET");

    var none = open("Bàn 3");
    sell(none, plan, 1, 0, 1);
    cancel(lineId(none, "Vé người lớn"), 1, manager);
    assertThat(JsonPath.<Object>read(session(none), "$.buffet")).isNull();
    call(none, beef, 1);
    assertThat(number(bill(none), "$.subtotal")).isEqualTo(89_000);
    sell(none, plan, 1, 0, 1); // mua lại thì đồng hồ mới
    assertThat(minutesLeft(session(none))).isEqualTo(120);
  }

  /** AC13. */
  @Test
  void changingUpReplacesEveryTicketAndChangingDownIsRefused() throws Exception {
    var big = plan("Buffet 399", 90, 15, 399_000, 199_000, grill, drinks);
    var table = open("Bàn 1");
    sell(table, plan, 2, 1, 3);
    call(table, beef, 1);
    call(table, beer, 1);
    var started = JsonPath.<String>read(session(table), "$.buffet.startedAt");
    var change = changeOf(table);
    ok(put(change), waiter, change(big, 2, 1));
    ok(put(change), waiter, change(big, 2, 1));
    var after = session(table);
    assertThat(JsonPath.<String>read(after, "$.buffet.startedAt")).isEqualTo(started);
    assertThat(JsonPath.<String>read(after, "$.buffet.plan")).isEqualTo("Buffet 399");
    assertThat(minutesLeft(after)).isEqualTo(90);
    assertThat(number(after, "$.buffet.tickets")).isEqualTo(3);
    long tickets = 2 * 399_000 + 199_000;
    assertThat(number(bill(table), "$.subtotal")).as("bia cũ giữ giá").isEqualTo(tickets + 30_000);
    call(table, beer, 1);
    assertThat(number(bill(table), "$.subtotal")).isEqualTo(tickets + 30_000);

    assertThat(refusal(put(changeOf(table)), waiter, change(plan, 2, 1)))
        .isEqualTo("409 TICKETS_CHEAPER");
    assertThat(refusal(put(changeOf(table)), waiter, change(big, 3, 1)))
        .isEqualTo("409 SAME_TICKETS");
    var today = BusinessDay.of(Instant.now());
    assertThat(number(read(inStore("/days/" + today), manager), "$.sales.cancelledItems"))
        .as("đổi vé không phải hủy món")
        .isZero();
    assertThat(refusal(put(saleOf(table)), waiter, sale(plan, 1, 0, null)))
        .isEqualTo("409 OTHER_TICKETS");
  }

  /** AC14: chuyển và gộp bàn. */
  @Test
  void ticketsFollowTheGuestsWhenTablesMoveOrJoin() throws Exception {
    var table = open("Bàn 1");
    sell(table, plan, 2, 0, 2);
    var free = table("Bàn 2");
    ok(put(inStore("/sessions/" + table.session() + "/table")), waiter, at(free));
    table = new Table(free, table.session(), table.bill());
    assertThat(number(session(table), "$.buffet.tickets")).isEqualTo(2);

    var same = open("Bàn 3");
    sell(same, plan, 1, 0, 2);
    endIn(same, 50);
    ok(put(join(table, same)), waiter, joining(same, false));
    var joined = session(table);
    assertThat(number(joined, "$.buffet.tickets")).isEqualTo(3);
    assertThat(number(joined, "$.guests")).isEqualTo(4);
    assertThat(minutesLeft(joined)).as("bàn sớm hơn").isEqualTo(50);

    var big = plan("Buffet 399", 120, 15, 399_000, 199_000, grill);
    var other = open("Bàn 4");
    sell(other, big, 1, 0, 1);
    assertThat(refusal(put(join(table, other)), waiter, joining(other, true)))
        .isEqualTo("409 OTHER_TICKETS");
    var seated = open("Bàn 5");
    call(seated, beer, 1);
    assertThat(refusal(put(join(table, seated)), waiter, joining(seated, true)))
        .isEqualTo("409 OTHER_TICKETS");
    assertThat(refusal(put(join(seated, table)), waiter, joining(table, true)))
        .isEqualTo("409 OTHER_TICKETS");

    var empty = open("Bàn 6");
    ok(put(join(empty, other)), waiter, joining(other, true));
    var moved = session(empty);
    assertThat(JsonPath.<String>read(moved, "$.buffet.plan")).isEqualTo("Buffet 399");
    assertThat(number(moved, "$.buffet.tickets")).isEqualTo(1);
    assertThat(number(moved, "$.guests")).isEqualTo(1);
  }

  /** AC14: tách bàn. */
  @Test
  void aTableLeavingWithTicketsKeepsItsPlanAndClock() throws Exception {
    var table = open("Bàn 1");
    sell(table, plan, 3, 0, 4);
    var second = open("Bàn 2");
    sell(second, plan, 1, 0, 1);
    endIn(second, 70);
    ok(put(join(table, second)), waiter, joining(second, false));
    ok(
        put(inStore("/sessions/" + second.session() + "/separated")),
        waiter,
        "{\"orderId\": \"" + second.bill() + "\"}");
    var left = session(second);
    assertThat(number(left, "$.buffet.tickets")).isEqualTo(1);
    assertThat(number(left, "$.guests")).isEqualTo(1);
    assertThat(minutesLeft(left)).isEqualTo(70);
    var stayed = session(table);
    assertThat(number(stayed, "$.buffet.tickets")).isEqualTo(3);
    assertThat(number(stayed, "$.guests")).as("phần thiếu ở lại").isEqualTo(4);
    call(second, beef, 1);
    assertThat(number(bill(second), "$.subtotal")).isEqualTo(ADULT);

    var plain = open("Bàn 3");
    ok(put(join(table, plain)), waiter, joining(plain, true));
    ok(put(inStore("/sessions/" + plain.session() + "/separated")), waiter, "{}");
    var again = open(plain.id());
    assertThat(JsonPath.<Object>read(session(again), "$.buffet")).isNull();
  }

  /** AC14: tách bill với dữ liệu ngẫu nhiên, tổng cả bàn không đổi và món vẫn theo vé. */
  @Test
  void splittingBillsKeepsTheTotalAndTheTickets() throws Exception {
    var random = new Random(20_261_229);
    for (int n = 0; n < 6; n++) {
      var table = open("Bàn " + (n + 1));
      int adults = 1 + random.nextInt(5);
      int children = random.nextInt(4);
      sell(table, plan, adults, children, adults + children);
      call(table, beef, 1 + random.nextInt(9));
      call(table, beer, 1 + random.nextInt(5));
      long before = number(bill(table), "$.total");
      var lines = JsonPath.<List<Map<String, Object>>>read(bill(table), "$.lines");
      var taken = new ArrayList<String>();
      for (var line : lines) {
        int part = random.nextInt((Integer) line.get("quantity") + 1);
        boolean last = line == lines.getLast();
        if (last && taken.isEmpty()) {
          part = 1;
        }
        if (part > 0) {
          taken.add("{\"lineId\": \"%s\", \"quantity\": %d}".formatted(line.get("id"), part));
        }
      }
      var second = UUID.randomUUID();
      var moved =
          status(
              put(inStore("/orders/" + table.bill() + "/moves/" + second)),
              waiter,
              "{\"lines\": [" + String.join(",", taken) + "]}");
      if (moved == 409) {
        continue; // lấy hết mọi món thì không phải tách
      }
      assertThat(moved).isEqualTo(204);
      var split = read(inStore("/orders/" + second), waiter);
      assertThat(number(bill(table), "$.total") + number(split, "$.total")).isEqualTo(before);
      assertThat(number(session(table), "$.buffet.tickets")).isEqualTo(adults + children);
      ok(
          put(inStore("/orders/" + second + "/rounds/" + UUID.randomUUID())),
          waiter,
          lines(beef, 2));
      assertThat(number(read(inStore("/orders/" + second), waiter), "$.total"))
          .isEqualTo(number(split, "$.total"));
    }
  }

  /** AC15. */
  @Test
  void editingAPlanDoesNotTouchTablesAlreadyEating() throws Exception {
    var table = open("Bàn 1");
    sell(table, plan, 2, 0, 2);
    var ends = JsonPath.<String>read(session(table), "$.buffet.endsAt");
    var now = plans().getFirst();
    var tickets = JsonPath.<List<Map<String, Object>>>read(now, "$.tickets");
    ok(
        put("/api/v1/buffet-plans/" + plan.id()),
        shop.owner(),
        """
        {"name": "Buffet mới", "minutes": 60, "lastOrderMinutes": 30, "categoryIds": ["%s"],
         "tickets": [{"itemId": "%s", "name": "Vé người lớn", "price": 350000, "version": %s}],
         "active": true, "version": %s}\
        """
            .formatted(
                drinks,
                plan.adult(),
                tickets.getFirst().get("version"),
                JsonPath.<Object>read(now, "$.version")));
    assertThat(number(bill(table), "$.subtotal")).isEqualTo(2 * ADULT);
    assertThat(JsonPath.<String>read(session(table), "$.buffet.endsAt")).isEqualTo(ends);
    call(table, beef, 1);
    call(table, beer, 1);
    assertThat(number(bill(table), "$.subtotal")).isEqualTo(2 * ADULT + 30_000);
    assertThat(JsonPath.<List<?>>read(plans().getFirst(), "$.tickets")).hasSize(1);
    assertThat(refusal(put(saleOf(table)), waiter, sale(plan, 0, 1, null)))
        .as("vé đã bỏ")
        .isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  /** AC16. */
  @Test
  void ticketsFollowPriceSchedulesAtTheMomentOfSale() throws Exception {
    var clock = LocalTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).truncatedTo(ChronoUnit.MINUTES);
    var schedule = UUID.randomUUID();
    var body =
        """
        {"name": "Trưa", "amount": -50000, "categoryIds": ["%s"], "days": [1, 2, 3, 4, 5, 6, 7],
         "from": "%s", "to": "%s", "online": false, "active": %b, "version": %s}\
        """;
    ok(
        put("/api/v1/menu/price-schedules/" + schedule),
        shop.owner(),
        body.formatted(plan.id(), clock.minusHours(1), clock.plusHours(1), true, null));
    var table = open("Bàn 1");
    sell(table, plan, 1, 0, 1);
    assertThat(number(bill(table), "$.subtotal")).isEqualTo(ADULT - 50_000);
    ok(
        put("/api/v1/menu/price-schedules/" + schedule),
        shop.owner(),
        body.formatted(plan.id(), clock.minusHours(1), clock.plusHours(1), false, 0));
    sell(table, plan, 1, 0, 2);
    assertThat(number(bill(table), "$.subtotal")).isEqualTo(ADULT - 50_000 + ADULT);
  }

  /** AC17, AC18 và quy tắc 32. */
  @Test
  void stockMovesAsUsualAndReportsKeepTicketDishesApart() throws Exception {
    openShift();
    var meat = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + meat),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    ok(
        put("/api/v1/recipes/" + beef),
        shop.owner(),
        "{\"target\": \"ITEM\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 200}]}"
            .formatted(meat));
    var table = open("Bàn 1");
    sell(table, plan, 2, 0, 2);
    call(table, beef, 5);
    assertThat(onHand(meat)).isEqualTo(-1_000);
    cancel(lineId(table, "Ba chỉ bò"), 2, manager);
    assertThat(onHand(meat)).as("món chưa nấu thì trả kho").isEqualTo(-600);
    pay(table);
    ok(put(closed(table)), waiter, null);

    var today = BusinessDay.of(Instant.now());
    var range = "?from=" + today + "&to=" + today;
    var sales = read(inStore("/sales-report" + range), manager);
    assertThat(number(sales, "$.totals.discounted")).isZero();
    assertThat(number(sales, "$.buffets[0].tickets")).isEqualTo(2);
    assertThat(number(sales, "$.buffets[0].dishes")).isEqualTo(3);
    assertThat(number(sales, "$.buffets[0].amount")).isEqualTo(2 * ADULT);
    var margin = read(inStore("/margin-report" + range), manager);
    assertThat(number(margin, "$.inTicket.quantity")).isEqualTo(3);
    assertThat(
            JsonPath.<List<Integer>>read(margin, "$.items[?(@.itemId=='" + beef + "')].quantity"))
        .as("không tính lãi từng món theo vé")
        .allMatch(q -> q == 0);
  }

  /** AC19. */
  @Test
  void otherShopsStoresAndTheDatabaseRoleAreKeptOut() throws Exception {
    var table = open("Bàn 1");
    var elsewhere = member("WAITER", shop.store2());
    assertThat(status(put(saleOf(table)), elsewhere, sale(plan, 1, 0, 1))).isEqualTo(404);
    var sale = "/api/v1/stores/%s/orders/%s/buffet-sales/%s";
    assertThat(
            status(
                put(sale.formatted(shop.store2(), table.bill(), UUID.randomUUID())),
                shop.owner(),
                sale(plan, 1, 0, 1)))
        .isEqualTo(404);
    sell(table, plan, 1, 0, 1);

    var first = shop;
    shop = openShop();
    setting("SHOW_BUFFET", 1);
    var theirWaiter = member("WAITER", shop.store1());
    var theirs = open("Bàn 1", theirWaiter);
    assertThat(status(put(saleOf(theirs)), theirWaiter, sale(plan, 1, 0, 1))).isEqualTo(404);
    assertThat(status(put(saleOf(table)), theirWaiter, sale(plan, 1, 0, 1))).isEqualTo(404);
    assertThat(plans()).isEmpty();
    shop = first;

    for (var sql :
        List.of(
            "delete from buffet_plan",
            "delete from buffet_ticket",
            "delete from order_buffet",
            "update order_line set unit_price = 1",
            "update order_line set list_price = 1",
            "update order_line set buffet_plan_id = null")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasStackTraceContaining("permission denied");
    }
  }

  /** AC20: tắt thì không bán được, bàn đang ăn vẫn chạy tới lúc đóng. */
  @Test
  void turnedOffTheShopSeesNothingNewButOpenTablesFinish() throws Exception {
    var eating = open("Bàn 1");
    sell(eating, plan, 1, 0, 1);
    setting("SHOW_BUFFET", 0);
    var table = open("Bàn 2");
    assertThat(refusal(put(saleOf(table)), waiter, sale(plan, 1, 0, 1)))
        .isEqualTo("409 BUFFET_OFF");
    assertThat(JsonPath.<List<?>>read(guest(code(table), "/menu", null), "$.buffets")).isEmpty();
    call(eating, beef, 1);
    sell(eating, plan, 1, 0, 2);
    assertThat(number(bill(eating), "$.subtotal")).isEqualTo(2 * ADULT);
  }

  /** AC21. */
  @Test
  void theFloorCostsTheSameHoweverManyBuffetTables() throws Exception {
    sell(open("Bàn 0"), plan, 1, 0, 1);
    long one = statementsFor(() -> read(inStore("/floor"), waiter));
    for (int i = 1; i < 12; i++) {
      sell(open("Bàn " + i), plan, 1, 0, 1);
    }
    var floor = read(inStore("/floor"), waiter);
    assertThat(JsonPath.<List<Integer>>read(floor, "$[*].buffet.tickets")).hasSize(12);
    assertThat(statementsFor(() -> read(inStore("/floor"), waiter))).isEqualTo(one);
  }

  /** Quy tắc 2–5. */
  @Test
  void plansAreCheckedAndTicketsLiveOnlyInTheirPlan() throws Exception {
    assertThat(status(get("/api/v1/buffet-plans"), waiter, null)).isEqualTo(403);
    var id = UUID.randomUUID();
    var path = "/api/v1/buffet-plans/" + id;
    var good = planJson("Buffet 199", 60, 15, plan(id, 199_000, 99_000), grill);
    assertThat(status(put(path), waiter, good)).isEqualTo(403);
    assertThat(status(put(path), shop.owner(), good.replace("\"minutes\": 60", "\"minutes\": 29")))
        .isEqualTo(400);
    assertThat(
            status(
                put(path),
                shop.owner(),
                good.replace("\"minutes\": 60", "\"minutes\": 30")
                    .replace("\"lastOrderMinutes\": 15", "\"lastOrderMinutes\": 30")))
        .isEqualTo(400);
    assertThat(status(put(path), shop.owner(), good.replace("\"" + grill + "\"", "")))
        .isEqualTo(400);
    assertThat(status(put(path), shop.owner(), good.replace(grill.toString(), id.toString())))
        .isEqualTo(404);
    assertThat(
            refusal(put(path), shop.owner(), good.replace(grill.toString(), plan.id().toString())))
        .isEqualTo("400 TICKETS_NOT_DISHES");
    assertThat(status(put(path), shop.owner(), good)).isEqualTo(201);
    assertThat(status(put(path), shop.owner(), good)).as("gửi lại").isEqualTo(200);
    assertThat(refusal(put(path), shop.owner(), good.replace("199000", "198000")))
        .isEqualTo("409 EDIT_CONFLICT");
    assertThat(audited("BUFFET_PLAN_CREATED")).isEqualTo(2);

    var ticket = plan.adult();
    assertThat(ok(get("/api/v1/menu"), shop.owner(), null))
        .as("vé không lẫn vào thực đơn chung")
        .contains(grill.toString())
        .doesNotContain(ticket.toString(), plan.id().toString());
    assertThat(
            refusal(
                put("/api/v1/menu/items/" + ticket),
                shop.owner(),
                itemJson(grill, "Vé", 1_000, "")))
        .isEqualTo("409 BUFFET_TICKET");
    assertThat(
            refusal(
                put("/api/v1/menu/items/" + UUID.randomUUID()),
                shop.owner(),
                itemJson(plan.id(), "Món", 1_000, "")))
        .isEqualTo("409 BUFFET_TICKET");
    assertThat(
            refusal(
                put("/api/v1/menu/categories/" + plan.id()),
                shop.owner(),
                "{\"name\": \"X\", \"position\": 0, \"active\": false, \"version\": 0}"))
        .isEqualTo("409 BUFFET_TICKET");
    assertThat(
            refusal(
                put("/api/v1/menu/items/" + UUID.randomUUID()),
                shop.owner(),
                """
                {"categoryId": "%s", "name": "Combo", "price": 1, "position": 0, "active": true,
                 "optionGroupIds": [], "parts": [{"itemId": "%s", "quantity": 2}]}\
                """
                    .formatted(grill, ticket)))
        .startsWith("409");
    for (var door : List.of("/counter-sales/", "/takeaways/")) {
      assertThat(refusal(put(inStore(door + UUID.randomUUID())), cashier, lines(ticket, 1)))
          .as(door)
          .isEqualTo("409 ITEMS_UNAVAILABLE");
    }
    assertThat(refusal(put(round(open("Bàn 1"))), waiter, lines(ticket, 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  private UUID category(String name, boolean ticketOnly) throws Exception {
    return category(UUID.randomUUID(), name, ticketOnly, null);
  }

  private UUID category(UUID id, String name, boolean ticketOnly, Integer version)
      throws Exception {
    ok(
        put("/api/v1/menu/categories/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"position\": 0, \"active\": true, \"ticketOnly\": %b, \"version\": %s}"
            .formatted(name, ticketOnly, version));
    return id;
  }

  private UUID item(UUID category, String name, long price, UUID... groups) throws Exception {
    var id = UUID.randomUUID();
    var ids = Arrays.stream(groups).map(g -> "\"" + g + "\"").collect(Collectors.joining(","));
    ok(put("/api/v1/menu/items/" + id), shop.owner(), itemJson(category, name, price, ids));
    return id;
  }

  private static String itemJson(UUID category, String name, long price, String groups) {
    return """
    {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
     "optionGroupIds": [%s]}\
    """
        .formatted(category, name, price, groups);
  }

  private static String plan(UUID ignored, long adult, long child) {
    return ticketJson(UUID.randomUUID(), "Vé người lớn", adult)
        + ","
        + ticketJson(UUID.randomUUID(), "Vé trẻ em", child);
  }

  private static String ticketJson(UUID id, String name, long price) {
    return "{\"itemId\": \"%s\", \"name\": \"%s\", \"price\": %d}".formatted(id, name, price);
  }

  private static String planJson(
      String name, int minutes, int lastOrder, String tickets, UUID... categories) {
    var ids = Arrays.stream(categories).map(c -> "\"" + c + "\"").collect(Collectors.joining(","));
    return """
    {"name": "%s", "minutes": %d, "lastOrderMinutes": %d, "categoryIds": [%s], "tickets": [%s],
     "active": true}\
    """
        .formatted(name, minutes, lastOrder, ids, tickets);
  }

  private Plan plan(
      String name, int minutes, int lastOrder, long adult, long child, UUID... categories)
      throws Exception {
    var made = new Plan(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID());
    var tickets =
        String.join(
            ",",
            ticketJson(made.adult(), "Vé người lớn", adult),
            ticketJson(made.child(), "Vé trẻ em", child),
            ticketJson(made.baby(), "Trẻ dưới 1 m", 0));
    ok(
        put("/api/v1/buffet-plans/" + made.id()),
        shop.owner(),
        planJson(name, minutes, lastOrder, tickets, categories));
    return made;
  }

  private List<String> plans() throws Exception {
    return JsonPath.<List<Object>>read(read("/api/v1/buffet-plans", shop.owner()), "$").stream()
        .map(p -> JsonPath.parse(p).jsonString())
        .toList();
  }

  private UUID table(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"%s\", \"position\": 0, \"active\": true}".formatted(name));
    return id;
  }

  private Table open(String name) throws Exception {
    return open(name, waiter);
  }

  private Table open(String name, UUID who) throws Exception {
    return open(table(name), who);
  }

  private Table open(UUID table) throws Exception {
    return open(table, waiter);
  }

  private Table open(UUID table, UUID who) throws Exception {
    var session = UUID.randomUUID();
    var opened = ok(put(inStore("/sessions/" + session)), who, at(table));
    return new Table(table, session, UUID.fromString(JsonPath.read(opened, "$.orderId")));
  }

  private static String at(UUID table) {
    return "{\"tableId\": \"" + table + "\"}";
  }

  private String session(Table table) throws Exception {
    return read(inStore("/sessions/" + table.session()), waiter);
  }

  private String bill(Table table) throws Exception {
    return read(inStore("/orders/" + table.bill()), waiter);
  }

  private String saleOf(Table table) {
    return inStore("/orders/" + table.bill() + "/buffet-sales/" + UUID.randomUUID());
  }

  private String changeOf(Table table) {
    return inStore("/orders/" + table.bill() + "/buffet-changes/" + UUID.randomUUID());
  }

  private String extensionOf(Table table) {
    return inStore("/orders/" + table.bill() + "/buffet-extensions/" + UUID.randomUUID());
  }

  private String closed(Table table) {
    return inStore("/sessions/" + table.session() + "/closed");
  }

  private String round(Table table) {
    return inStore("/orders/" + table.bill() + "/rounds/" + UUID.randomUUID());
  }

  private String join(Table table, Table other) {
    return inStore("/sessions/" + table.session() + "/tables/" + other.id());
  }

  private static String joining(Table other, boolean oneBill) {
    return "{\"sessionId\": \"%s\", \"oneBill\": %b}".formatted(other.session(), oneBill);
  }

  private static String ticket(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"quantity\": %d}".formatted(item, quantity);
  }

  private static String tickets(Plan of, int adults, int children) {
    var wanted = new ArrayList<String>();
    if (adults > 0) {
      wanted.add(ticket(of.adult(), adults));
    }
    if (children > 0) {
      wanted.add(ticket(of.child(), children));
    }
    return String.join(",", wanted);
  }

  private static String sale(Plan of, int adults, int children, Integer guests) {
    return "{\"planId\": \"%s\", \"tickets\": [%s], \"guests\": %s}"
        .formatted(of.id(), tickets(of, adults, children), guests);
  }

  private static String change(Plan to, int adults, int children) {
    return "{\"planId\": \"%s\", \"tickets\": [%s]}"
        .formatted(to.id(), tickets(to, adults, children));
  }

  private String sell(Table table, Plan of, int adults, int children, int guests) throws Exception {
    return ok(put(saleOf(table)), waiter, sale(of, adults, children, guests));
  }

  private void call(Table table, UUID item, int quantity) throws Exception {
    ok(put(round(table)), waiter, lines(item, quantity));
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
        .formatted(item, quantity);
  }

  private void guests(Table table, int count, String reason) throws Exception {
    ok(
        put(inStore("/sessions/" + table.session() + "/guests")),
        waiter,
        "{\"guests\": %d, \"reason\": %s}"
            .formatted(count, reason == null ? null : "\"" + reason + "\""));
  }

  private static Map<String, Object> line(String bill, String name) {
    return JsonPath.<List<Map<String, Object>>>read(
            bill, "$.lines[?(@.name=='" + name + "' && @.status!='VOIDED')]")
        .getFirst();
  }

  private UUID lineId(Table table, String name) throws Exception {
    return UUID.fromString((String) line(bill(table), name).get("id"));
  }

  private static String cancelJson(int quantity) {
    return "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity);
  }

  private UUID ask(UUID line, int quantity) throws Exception {
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        waiter,
        cancelJson(quantity));
    return request;
  }

  private void approve(UUID request, UUID by) throws Exception {
    ok(put(inStore("/cancel-requests/" + request + "/decision")), by, APPROVE);
  }

  private void cancel(UUID line, int quantity, UUID by) throws Exception {
    approve(ask(line, quantity), by);
  }

  /** Dời đồng hồ của bàn, thay cho chờ thật. */
  private void endIn(Table table, int minutes) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "update order_buffet set ends_at = now() + make_interval(mins => ?)"
                        + " where order_id = ?")
                .params(minutes, table.bill())
                .update());
  }

  private void sentEarlier(UUID round, int minutes) {
    asAdmin()
        .sql(
            "update guest_round set created_at = created_at - make_interval(mins => ?)"
                + " where id = ?")
        .params(minutes, round)
        .update();
  }

  private static long minutesLeft(String session) {
    var now = Instant.parse(JsonPath.read(session, "$.buffet.now"));
    var ends = Instant.parse(JsonPath.read(session, "$.buffet.endsAt"));
    return Math.ceilDiv(ChronoUnit.SECONDS.between(now, ends), 60);
  }

  private long audited(String action) {
    return inTenant(shop.id(), () -> count("audit_log where action = '" + action + "'"));
  }

  private List<Integer> alerts() throws Exception {
    return JsonPath.read(
        read(inStore("/risk-alerts"), shop.owner()), "$[?(@.rule == 'TICKETS_SHORT')].amount");
  }

  private void closeShort(String name) throws Exception {
    var table = open(name);
    sell(table, plan, 1, 0, 2);
    pay(table);
    ok(put(closed(table)), waiter, "{\"ticketsShortReason\": \"Khách không ăn\"}");
  }

  private void openShift() throws Exception {
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private void pay(Table table) throws Exception {
    ok(
        put(inStore("/orders/" + table.bill() + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %1$d, \"tendered\": %1$d}".formatted(number(bill(table), "$.due")));
  }

  private long onHand(UUID item) throws Exception {
    return JsonPath.<List<Number>>read(
            read(inStore("/stock"), shop.owner()), "$[?(@.id=='" + item + "')].onHand")
        .getFirst()
        .longValue();
  }

  private String code(Table table) throws Exception {
    return JsonPath.read(
        ok(put(inStore("/tables/" + table.id() + "/qr-code")), shop.owner(), "{}"), "$.code");
  }

  private String guest(String code, String path, String json) throws Exception {
    var response = guestCall(code, path, json);
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private String guestRefusal(String code, UUID item) throws Exception {
    var response = guestCall(code, "/rounds/" + UUID.randomUUID(), lines(item, 1));
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    return response.getStatus() + " " + JsonPath.<String>read(body, "$.code");
  }

  private MockHttpServletResponse guestCall(String code, String path, String json)
      throws Exception {
    var url = "/api/v1/public" + path;
    var request = json == null ? get(url) : put(url);
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request.header("X-Table-Code", code).header("X-Guest-Key", "a".repeat(43)))
        .andReturn()
        .getResponse();
  }
}
