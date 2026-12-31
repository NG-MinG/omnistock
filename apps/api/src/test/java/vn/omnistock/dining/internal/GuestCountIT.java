package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC6 của docs/specs/DIN-7. */
class GuestCountIT extends ShopIT {
  UUID waiter;
  UUID cashier;
  UUID table1;
  UUID table2;
  UUID pho;

  @BeforeEach
  void prepare() throws Exception {
    waiter = member("WAITER", shop.store1());
    cashier = member("CASHIER", shop.store1());
    table1 = addTable("Bàn 1");
    table2 = addTable("Bàn 2");
    pho = addItem("Phở", 50_000);
    setting("SERVE_FIRST", 0);
    var drawer = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        shop.owner(),
        "{\"name\": \"Quầy\", \"active\": true, \"version\": null}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  /** AC1, AC2. */
  @Test
  void theCountIsOptionalAndCanBeChangedWhileTheTableIsOpen() throws Exception {
    var session = open(table1);
    assertThat(guestsAt(session)).isNull();
    var counted = ok(put(guests(session)), waiter, people(4));
    assertThat(ok(put(guests(session)), waiter, people(4))).isEqualTo(counted);
    assertThat(guestsAt(session)).isEqualTo(4);
    assertThat(onFloor("Bàn 1")).containsExactly(4);
    assertThat(onFloor("Bàn 2")).containsExactly((Integer) null);
    ok(put(guests(session)), cashier, people(null));
    assertThat(guestsAt(session)).isNull();

    for (var bad : List.of(0, 201)) {
      assertThat(status(put(guests(session)), waiter, people(bad))).isEqualTo(400);
    }
    for (var role : List.of("KITCHEN", "WAREHOUSE")) {
      var other = member(role, shop.store1());
      assertThat(status(put(guests(session)), other, people(2))).isEqualTo(403);
    }
    assertThat(
            status(
                put("/api/v1/stores/" + shop.store2() + "/sessions/" + session + "/guests"),
                shop.owner(),
                people(2)))
        .isEqualTo(404);
    assertThat(status(put(guests(session)), openShop().owner(), people(2))).isIn(403, 404);
    ok(put(inStore("/sessions/" + session + "/closed")), waiter, null);
    assertThat(refusal(put(guests(session)), waiter, people(2))).isEqualTo("409 SESSION_CLOSED");
  }

  /** AC3. */
  @Test
  void aBookingBringsItsOwnCountButNeverReplacesOne() throws Exception {
    var seated = seat(book(6), table1, false);
    assertThat(guestsAt(UUID.fromString(JsonPath.read(seated, "$.sessionId")))).isEqualTo(6);

    var session = open(table2);
    ok(put(guests(session)), waiter, people(5));
    seat(book(8), table2, true);
    assertThat(guestsAt(session)).isEqualTo(5);

    var table3 = addTable("Bàn 3");
    var uncounted = open(table3);
    seat(book(3), table3, true);
    assertThat(guestsAt(uncounted)).isEqualTo(3);
  }

  /** AC4. */
  @Test
  void joiningAddsTheGuestsAndSeparatingLeavesThemAtTheMainTable() throws Exception {
    var main = open(table1);
    var other = open(table2);
    var empty = addTable("Bàn 3");
    ok(put(guests(main)), waiter, people(4));
    ok(put(guests(other)), waiter, people(2));
    var bill = billOf(other);
    send(bill, 1);
    join(main, table2, other);
    join(main, empty, null);
    assertThat(guestsAt(main)).isEqualTo(6);
    assertThat(onFloor("Bàn 1")).containsExactly(6);
    assertThat(onFloor("Bàn 2")).containsExactly((Integer) null);
    // Sửa ở bàn gộp là sửa cho cả nhóm.
    ok(put(guests(other)), waiter, people(7));
    assertThat(guestsAt(main)).isEqualTo(7);

    ok(
        put(inStore("/sessions/" + other + "/separated")),
        waiter,
        "{\"orderId\": \"%s\"}".formatted(bill));
    assertThat(guestsAt(main)).isEqualTo(7);
    assertThat(guestsAt(other)).isNull();
  }

  /** AC5, AC6. */
  @Test
  void theReportCountsATableOnceHoweverManyBills() throws Exception {
    var counted = open(table1);
    ok(put(guests(counted)), waiter, people(2));
    var main = billOf(counted);
    send(main, 4);
    var line = JsonPath.<String>read(read(inStore("/orders/" + main), waiter), "$.lines[0].id");
    var second = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + main + "/moves/" + second)),
        waiter,
        "{\"lines\": [{\"lineId\": \"%s\", \"quantity\": 1}]}".formatted(line));
    pay(main, 150_000);
    pay(second, 50_000);
    ok(put(inStore("/sessions/" + counted + "/closed")), waiter, null);

    var uncounted = open(table2);
    send(billOf(uncounted), 1);
    pay(billOf(uncounted), 50_000);
    ok(put(inStore("/sessions/" + uncounted + "/closed")), waiter, null);

    var stillEating = open(table1);
    ok(put(guests(stillEating)), waiter, people(9));
    send(billOf(stillEating), 1);
    var cancelled = open(table2);
    ok(put(guests(cancelled)), waiter, people(9));
    ok(put(inStore("/sessions/" + cancelled + "/closed")), waiter, null);
    var takeaway = UUID.randomUUID();
    ok(put(inStore("/takeaways/" + takeaway)), waiter, lines(1));
    pay(takeaway, 50_000);
    ok(put(inStore("/takeaways/" + takeaway + "/handed-over")), waiter, null);

    var today = BusinessDay.of(Instant.now());
    var report = read(inStore("/sales-report?from=" + today + "&to=" + today), shop.owner());
    assertThat(JsonPath.<Map<String, Object>>read(report, "$.guests"))
        .isEqualTo(Map.of("tables", 2, "counted", 1, "guests", 2, "sales", 200_000));
    var before = today.minusDays(3);
    assertThat(
            JsonPath.<Map<String, Object>>read(
                read(inStore("/sales-report?from=" + before + "&to=" + before), shop.owner()),
                "$.guests"))
        .isEqualTo(Map.of("tables", 0, "counted", 0, "guests", 0, "sales", 0));
  }

  private UUID addTable(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        "{\"area\": \"Trong nhà\", \"name\": \"%s\", \"position\": 0, \"active\": true}"
            .formatted(name));
    return id;
  }

  private UUID open(UUID table) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/sessions/" + id)), waiter, "{\"tableId\": \"%s\"}".formatted(table));
    return id;
  }

  private void join(UUID main, UUID table, @Nullable UUID seen) throws Exception {
    ok(
        put(inStore("/sessions/" + main + "/tables/" + table)),
        waiter,
        "{\"sessionId\": %s, \"oneBill\": false}"
            .formatted(seen == null ? null : "\"" + seen + "\""));
  }

  private UUID book(int guests) throws Exception {
    var id = UUID.randomUUID();
    // Gần cuối ngày kinh doanh thì "một tiếng nữa" đã là hôm sau.
    var now = Instant.now();
    var soon = now.plus(Duration.ofHours(1));
    var startsAt = BusinessDay.of(soon).equals(BusinessDay.of(now)) ? soon : now.plusSeconds(60);
    ok(
        put(inStore("/bookings/" + id)),
        cashier,
        "{\"guestName\": \"Chị Lan\", \"guests\": %d, \"startsAt\": \"%s\", \"minutes\": 90}"
            .formatted(guests, startsAt));
    return id;
  }

  private String seat(UUID booking, UUID table, boolean alreadySeated) throws Exception {
    return ok(
        put(inStore("/bookings/" + booking + "/seated")),
        waiter,
        "{\"tableId\": \"%s\", \"alreadySeated\": %s}".formatted(table, alreadySeated));
  }

  private void send(UUID order, int quantity) throws Exception {
    ok(put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())), waiter, lines(quantity));
  }

  private String lines(int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
        .formatted(pho, quantity);
  }

  private void pay(UUID order, long amount) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount));
  }

  private UUID billOf(UUID session) throws Exception {
    return UUID.fromString(JsonPath.read(session(session), "$.orderId"));
  }

  private @Nullable Integer guestsAt(UUID session) throws Exception {
    return JsonPath.read(session(session), "$.guests");
  }

  private String session(UUID id) throws Exception {
    return read(inStore("/sessions/" + id), waiter);
  }

  private List<Integer> onFloor(String table) throws Exception {
    return JsonPath.read(
        read(inStore("/floor"), waiter), "$[?(@.name=='%s')].guests".formatted(table));
  }

  private String guests(UUID session) {
    return inStore("/sessions/" + session + "/guests");
  }

  private static String people(@Nullable Integer count) {
    return "{\"guests\": %d}".formatted(count);
  }
}
