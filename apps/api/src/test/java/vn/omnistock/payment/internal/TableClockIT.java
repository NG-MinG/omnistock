package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí của docs/specs/DIN-5-tinh-gio. Trang khách ở GuestOrderingIT. */
class TableClockIT extends ShopIT {
  UUID waiter;
  UUID cashier;
  UUID manager;
  UUID pho;

  @BeforeEach
  void openShift() throws Exception {
    waiter = member("WAITER", shop.store1());
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    pho = addItem("Phở", 100_000);
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  @Test
  void timeIsRoundedUpAndPaidWithTheBill() throws Exception {
    charge(5);
    var room = open("Phòng 1", 120_000, 15);
    send(room.order(), pho, 1);
    sat(room, 95);
    assertThat(number(session(room), "$.clocks[0].amount")).as("tạm tính").isEqualTo(210_000);
    assertThat(total(room.order())).as("chưa dừng thì chưa vào bill").isEqualTo(105_000);
    serveAll(room.order());
    assertThat(refusal(put(closed(room)), waiter, null)).isEqualTo("409 CLOCK_RUNNING");

    stop(room, 0);
    var after = session(room);
    assertThat(number(after, "$.clocks[0].minutes")).isEqualTo(105);
    var bill = view(room.order());
    assertThat(number(bill, "$.timeCharge")).isEqualTo(210_000);
    assertThat(number(bill, "$.surcharge")).isZero();
    assertThat(number(bill, "$.total")).isEqualTo(315_000);
    pay(room.order(), 105_000);
    assertThat(refusal(put(closed(room)), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    pay(room.order(), 210_000);
    ok(put(closed(room)), waiter, null);
  }

  @Test
  void theLastBillCannotCloseWhileTheClockRuns() throws Exception {
    var room = open("Phòng 1", 120_000, 1);
    sat(room, 30);
    var bill = inStore("/sessions/" + room.session() + "/bills/" + room.order() + "/closed");
    assertThat(refusal(put(bill), waiter, null)).isEqualTo("409 CLOCK_RUNNING");
    assertThat(state(room.order())).isEqualTo("OPEN");
  }

  @Test
  void aTableOpenedByMistakeCostsNothing() throws Exception {
    var stopped = open("Phòng 1", 120_000, 60);
    sat(stopped, 4);
    stop(stopped, 0);
    assertThat(total(stopped.order())).isZero();
    ok(put(closed(stopped)), waiter, null);
    assertThat(state(stopped.order())).isEqualTo("CANCELLED");

    var closed = open("Phòng 2", 120_000, 60);
    sat(closed, 4);
    ok(put(closed(closed)), waiter, null);
    assertThat(state(closed.order())).isEqualTo("CANCELLED");

    var used = open("Phòng 3", 120_000, 60);
    sat(used, 6);
    stop(used, 0);
    assertThat(total(used.order())).isEqualTo(120_000);
  }

  @Test
  void aRunningClockKeepsItsPrice() throws Exception {
    var room = open("Phòng 1", 60_000, 1);
    ok(put(inStore("/tables/" + room.table())), manager, tableJson("Phòng 1", "120000", "60", 0));
    sat(room, 30);
    stop(room, 0);
    assertThat(total(room.order())).isEqualTo(30_000);
  }

  @Test
  void movingChargesEachTableForItsOwnTime() throws Exception {
    var room = open("Phòng 1", 60_000, 60);
    var same = table("Phòng 2", 60_000, 60);
    var better = table("Phòng 3", 120_000, 60);
    var plain = table("Bàn 4", 0, 1);
    sat(room, 40);
    moveTo(room, same);
    assertThat(clocks(room)).hasSize(1);
    assertThat(total(room.order())).isZero();
    moveTo(room, better);
    moveTo(room, better); // bấm lại
    assertThat(clocks(room)).hasSize(2);
    assertThat(total(room.order())).as("đúng 40 phút, không tròn lên").isEqualTo(40_000);
    ok(put(clock(room, 0, "resumed")), waiter, null);
    assertThat(clocks(room)).as("đồng hồ mới còn chạy thì không đổi gì").hasSize(2);
    satAt(room, 0, 50); // đoạn đầu vẫn phải bắt đầu trước đoạn sau
    satAt(room, 1, 50);
    stop(room, 1);
    assertThat(total(room.order())).isEqualTo(160_000);
    assertThat(refusal(put(clock(room, 0, "resumed")), waiter, null)).isEqualTo("409 CLOCK_MOVED");
    moveTo(room, plain);
    assertThat(clocks(room)).hasSize(2);
    assertThat(total(room.order())).isEqualTo(160_000);
  }

  @Test
  void joinedTablesEachKeepTheirOwnClock() throws Exception {
    var main = open("Bida 1", 60_000, 1);
    sat(main, 60);
    var empty = table("Bida 2", 60_000, 1);
    join(main, empty);
    assertThat(clocks(main)).hasSize(2);
    satAt(main, 1, 30);
    var joined = JsonPath.<String>read(session(main), "$.joined[0].sessionId");
    age(joined, 30);
    stop(main, 0);
    assertThat(total(main.order())).isEqualTo(60_000);
    ok(put(inStore("/sessions/" + joined + "/separated")), waiter, "{}");
    assertThat(total(main.order())).as("tiền bàn rời đi ở lại bill").isEqualTo(90_000);
    assertThat(clocks(main)).hasSize(2);
    pay(main.order(), 90_000);
    ok(put(closed(main)), waiter, null);
  }

  @Test
  void pressingTwiceChargesOnce() throws Exception {
    var room = open("Phòng 1", 60_000, 1);
    sat(room, 60);
    stop(room, 0);
    stop(room, 0);
    assertThat(total(room.order())).isEqualTo(60_000);
    assertThat(stops()).isEqualTo(1);
  }

  @Test
  void twoPeopleStoppingTogetherChargeOnce() throws Exception {
    var room = open("Phòng 1", 60_000, 1);
    sat(room, 60);
    var path = clock(room, 0, "stopped");
    assertThat(
            overlap(
                "table_session",
                room.session(),
                () -> status(put(path), waiter, null),
                () -> status(put(path), cashier, null)))
        .containsOnly(200);
    assertThat(total(room.order())).isEqualTo(60_000);
    assertThat(stops()).isEqualTo(1);
  }

  @Test
  void resumingGoesBackToTheStartUnlessAlreadyPaid() throws Exception {
    var room = open("Phòng 1", 60_000, 1);
    sat(room, 60);
    stop(room, 0);
    ok(put(clock(room, 0, "resumed")), waiter, null);
    ok(put(clock(room, 0, "resumed")), waiter, null);
    assertThat(clocks(room)).hasSize(1);
    assertThat(total(room.order())).isZero();
    stop(room, 0);
    pay(room.order(), 60_000);

    var first = clock(room, 0, "resumed");
    ok(put(first), waiter, null);
    ok(put(first), waiter, null);
    assertThat(clocks(room)).hasSize(2);
    assertThat(total(room.order())).isEqualTo(60_000);
    satAt(room, 1, 30);
    stop(room, 1);
    assertThat(total(room.order())).isEqualTo(90_000);
  }

  @Test
  void onlyAManagerMovesTheEndEarlier() throws Exception {
    var room = open("Phòng 1", 60_000, 1);
    sat(room, 180);
    stop(room, 0);
    var path = clock(room, 0, "ended");
    var start = startedAt(room);
    for (var person : List.of(waiter, cashier)) {
      assertThat(status(put(path), person, ended(start.plusSeconds(3600)))).isEqualTo(403);
    }
    assertThat(
            status(put(path), manager, "{\"endedAt\": \"%s\", \"reason\": \" \"}".formatted(start)))
        .isEqualTo(400);
    for (var wrong : List.of(start.minusSeconds(60), Instant.now().plusSeconds(60))) {
      assertThat(refusal(put(path), manager, ended(wrong))).isEqualTo("400 CLOCK_END_INVALID");
    }
    ok(put(path), manager, ended(start.plusSeconds(3600)));
    ok(put(path), manager, ended(start.plusSeconds(3600)));
    assertThat(total(room.order())).isEqualTo(60_000);
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'TABLE_CLOCK_CORRECTED'")))
        .isEqualTo(1);

    pay(room.order(), 60_000);
    assertThat(refusal(put(path), manager, ended(start))).isEqualTo("409 REFUND_FIRST");
    ok(put(closed(room)), waiter, null);
    assertThat(refusal(put(path), manager, ended(start))).isEqualTo("409 ORDER_CLOSED");

    var free = open("Phòng 2", 60_000, 60);
    sat(free, 90);
    ok(put(clock(free, 0, "ended")), manager, ended(startedAt(free)));
    assertThat(total(free.order())).as("dừng và bỏ tiền giờ cùng lúc").isZero();
    ok(put(closed(free)), waiter, null);
  }

  /** AC4, AC5 của docs/specs/DIN-6. */
  @Test
  void aScheduleChangesNewClocksButNotRunningOnes() throws Exception {
    var before = open("Phòng 1", 60_000, 1);
    var id = UUID.randomUUID();
    schedule(id, -50, true, null, true, null);
    schedule(UUID.randomUUID(), 100, true, shop.store2(), true, null);
    var cheap = open("Phòng 2", 60_000, 1);
    schedule(id, -50, true, null, false, 0);
    schedule(UUID.randomUUID(), -90, false, null, true, null); // lịch của món
    var after = open("Phòng 3", 60_000, 1);
    send(cheap.order(), pho, 1);
    assertThat(total(cheap.order())).as("món theo lịch của món").isEqualTo(10_000);

    for (var room : List.of(before, cheap, after)) {
      sat(room, 60);
      stop(room, 0);
    }
    assertThat(total(before.order())).isEqualTo(60_000);
    assertThat(total(cheap.order())).isEqualTo(40_000);
    assertThat(total(after.order())).isEqualTo(60_000);

    ok(put(clock(cheap, 0, "resumed")), waiter, null);
    stop(cheap, 0);
    assertThat(total(cheap.order())).as("chạy tiếp vẫn giá đã chụp").isEqualTo(40_000);
  }

  @Test
  void theFloorShowsThePriceOfThisHour() throws Exception {
    table("Phòng 1", 60_000, 1);
    table("Bàn 2", 0, 1);
    schedule(UUID.randomUUID(), 50, true, null, true, null);
    assertThat(JsonPath.<List<Integer>>read(read(inStore("/floor"), waiter), "$[*].hourlyRate"))
        .containsExactlyInAnyOrder(90_000, 0);
  }

  /** AC1, AC7 của docs/specs/DIN-6: khách ngồi 90 phút, giá đổi sau phút thứ 60. */
  @Test
  void sittingThroughAPriceTurnPaysEachPart() throws Exception {
    var room = open("Phòng 1", 60_000, 1);
    sat(room, 90);
    admin()
        .sql(
            """
            update table_clock set rates = jsonb_build_array(
              jsonb_build_object('at', to_char(started_at at time zone 'UTC',
                'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'hourlyRate', 60000),
              jsonb_build_object('at', to_char((started_at + interval '60 min') at time zone 'UTC',
                'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'hourlyRate', 90000))
            where session_id = ?\
            """)
        .param(room.session())
        .update();
    stop(room, 0);
    assertThat(total(room.order())).isEqualTo(105_000);
    var after = session(room);
    assertThat(JsonPath.<List<Integer>>read(after, "$.clocks[0].parts[*].minutes"))
        .containsExactly(60, 30);
    assertThat(JsonPath.<List<Integer>>read(after, "$.clocks[0].parts[*].hourlyRate"))
        .containsExactly(60_000, 90_000);

    ok(put(clock(room, 0, "ended")), manager, ended(startedAt(room).plusSeconds(80 * 60)));
    assertThat(total(room.order())).isEqualTo(90_000);
  }

  private void schedule(
      UUID id, int percent, boolean tableTime, UUID store, boolean active, Integer version)
      throws Exception {
    ok(
        put("/api/v1/menu/price-schedules/" + id),
        shop.owner(),
        """
        {"name": "Lịch", "percent": %d, "categoryIds": [], "days": [1, 2, 3, 4, 5, 6, 7],
         "storeId": %s, "online": false, "tableTime": %b, "active": %b, "version": %s}\
        """
            .formatted(
                percent, store == null ? null : "\"" + store + "\"", tableTime, active, version));
  }

  @Test
  void timeAloneIsASaleAndEveryReportAgrees() throws Exception {
    var room = open("Bida 1", 60_000, 1);
    sat(room, 90);
    stop(room, 0);
    pay(room.order(), 90_000);
    ok(put(closed(room)), waiter, null);
    assertThat(state(room.order())).isEqualTo("COMPLETED");

    var today = BusinessDay.of(Instant.now());
    var report = read(inStore("/sales-report?from=" + today + "&to=" + today), manager);
    assertThat(number(report, "$.totals.sales")).isEqualTo(90_000);
    assertThat(number(report, "$.totals.timeCharges")).isEqualTo(90_000);
    assertThat(number(report, "$.totals.surcharges")).isZero();
    for (var rows : List.of("days", "hours", "kinds", "staff")) {
      assertThat(number(report, "$." + rows + "[0].sales")).as(rows).isEqualTo(90_000);
    }
    var day = read(inStore("/days/" + today), manager);
    assertThat(number(day, "$.sales.sales")).isEqualTo(90_000);
    assertThat(number(day, "$.sales.timeCharges")).isEqualTo(90_000);
    assertThat(number(day, "$.sales.hours[0].sales")).isEqualTo(90_000);
    assertThat(number(read("/api/v1/revenue-years/" + today.getYear(), shop.owner()), "$.sales"))
        .isEqualTo(90_000);
  }

  @Test
  void otherShopsAndOlderClientsChangeNothing() throws Exception {
    var room = open("Phòng 1", 60_000, 15);
    sat(room, 30);
    var stranger = openShop();
    var path = clock(room, 0, "stopped");
    assertThat(status(put(path), stranger.owner(), null)).isEqualTo(403);
    for (var store : List.of(shop.store2(), stranger.store1())) {
      var elsewhere = path.replace(shop.store1().toString(), store.toString());
      assertThat(status(put(elsewhere), shop.owner(), null)).isEqualTo(404);
    }
    var other = open("Phòng 2", 60_000, 15);
    var mixed = path.replace(room.session().toString(), other.session().toString());
    assertThat(status(put(mixed), waiter, null)).as("đồng hồ của bàn khác").isEqualTo(404);

    for (var bad : List.of("7", "0", "-15")) {
      assertThat(
              status(
                  put(inStore("/tables/" + room.table())),
                  manager,
                  tableJson("Phòng 1", "60000", bad, 0)))
          .as(bad)
          .isEqualTo(400);
    }
    ok(put(inStore("/tables/" + room.table())), manager, tableJson("Phòng lớn", "null", "null", 0));
    var floor = read(inStore("/floor"), waiter);
    assertThat(JsonPath.<List<Integer>>read(floor, "$[?(@.name == 'Phòng lớn')].hourlyRate"))
        .containsExactly(60_000);
    assertThat(JsonPath.<List<Integer>>read(floor, "$[?(@.name == 'Phòng lớn')].clock.amount"))
        .containsExactly(30_000);
  }

  private record Table(UUID table, UUID session, UUID order) {}

  private UUID table(String name, long rate, int step) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        tableJson(name, String.valueOf(rate), String.valueOf(step), null));
    return id;
  }

  private static String tableJson(String name, String rate, String step, Integer version) {
    return """
    {"area": "A", "name": "%s", "position": 0, "active": true, "hourlyRate": %s, "minuteStep": %s,
     "version": %s}\
    """
        .formatted(name, rate, step, version);
  }

  @Test
  void stoppingTheClockLongBeforeTheTableClosesAddsUp() throws Exception {
    leaveAfterStop("Phòng 1", waiter, 40);
    leaveAfterStop("Phòng 2", waiter, 40);
    leaveAfterStop("Phòng 3", waiter, 29);
    assertThat(alerts(shop.owner())).as("hai lượt, lượt thứ ba dưới 30 phút").isEqualTo("[]");
    leaveAfterStop("Phòng 4", waiter, 45);

    var list = alerts(shop.owner());
    assertThat(JsonPath.<List<String>>read(list, "$[*].rule"))
        .containsExactly("CLOCK_STOPPED_EARLY");
    assertThat(number(list, "$[0].hits")).isEqualTo(3);
    assertThat(number(list, "$[0].sample")).isEqualTo(4);
    assertThat(number(list, "$[0].amount")).as("40 + 40 + 45 phút").isEqualTo(250_000);
    assertThat(JsonPath.<List<String>>read(list, "$[0].people")).containsExactly(waiter.toString());

    leaveAfterStop("Phòng 5", waiter, 30);
    list = alerts(shop.owner());
    assertThat(number(list, "$.length()")).as("cập nhật, không thêm").isEqualTo(1);
    assertThat(number(list, "$[0].hits")).isEqualTo(4);
    ok(
        put(inStore("/risk-alerts/" + JsonPath.read(list, "$[0].id") + "/conclusion")),
        shop.owner(),
        "{\"outcome\": \"FALSE_ALARM\", \"note\": \"Khách ngồi ăn thêm\"}");
    leaveAfterStop("Phòng 6", waiter, 40);
    list = alerts(shop.owner());
    assertThat(number(list, "$.length()")).as("không nhắc lại trong 7 ngày").isEqualTo(1);
    assertThat(JsonPath.<String>read(list, "$[0].conclusion.outcome")).isEqualTo("FALSE_ALARM");
  }

  @Test
  void aBusyPersonIsJudgedByShareNotByCount() throws Exception {
    for (int i = 1; i <= 28; i++) {
      leaveAfterStop("Bàn " + i, waiter, 0);
    }
    for (int i = 1; i <= 3; i++) {
      leaveAfterStop("Phòng " + i, waiter, 60);
    }
    assertThat(alerts(shop.owner())).as("3 trên 31 lượt, chưa tới 10%").isEqualTo("[]");
    leaveAfterStop("Phòng 4", waiter, 60);
    assertThat(number(alerts(shop.owner()), "$[0].sample")).isEqualTo(32);
  }

  @Test
  void ownersAreNotReportedAndManagersDoNotSeeThemselves() throws Exception {
    for (int i = 1; i <= 3; i++) {
      leaveAfterStop("Phòng " + i, shop.owner(), 60);
    }
    assertThat(alerts(shop.owner())).isEqualTo("[]");
    for (int i = 4; i <= 6; i++) {
      leaveAfterStop("Phòng " + i, manager, 60);
    }
    assertThat(alerts(manager)).isEqualTo("[]");
    assertThat(number(alerts(shop.owner()), "$.length()")).isEqualTo(1);
  }

  @Test
  void movingToAnUntimedTableIsNotStoppingEarly() throws Exception {
    for (int i = 1; i <= 3; i++) {
      var room = open("Phòng " + i, 120_000, 15);
      moveTo(room, table("Bàn " + i, 0, 1));
      stoppedAgo(room, 60);
      ok(put(closed(room)), waiter, null);
    }
    assertThat(alerts(shop.owner())).isEqualTo("[]");
  }

  /** Dừng giờ, {@code minutes} phút sau mới đóng bàn. Dừng ngay lúc mở nên không phải thu tiền. */
  private void leaveAfterStop(String name, UUID by, int minutes) throws Exception {
    var room = open(name, 120_000, 15);
    ok(put(clock(room, 0, "stopped")), by, null);
    stoppedAgo(room, minutes);
    ok(put(closed(room)), waiter, null);
  }

  private void stoppedAgo(Table table, int minutes) {
    admin()
        .sql(
            """
            update table_clock set started_at = started_at - make_interval(mins => ?),
              stopped_at = stopped_at - make_interval(mins => ?) where session_id = ?\
            """)
        .params(minutes, minutes, table.session())
        .update();
  }

  private String alerts(UUID person) throws Exception {
    return read(inStore("/risk-alerts"), person);
  }

  private Table open(String name, long rate, int step) throws Exception {
    var table = table(name, rate, step);
    var session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), waiter, "{\"tableId\": \"%s\"}".formatted(table));
    return new Table(table, session, UUID.fromString(JsonPath.read(opened, "$.orderId")));
  }

  private void moveTo(Table from, UUID table) throws Exception {
    ok(
        put(inStore("/sessions/" + from.session() + "/table")),
        waiter,
        "{\"tableId\": \"%s\"}".formatted(table));
  }

  private void join(Table into, UUID table) throws Exception {
    ok(
        put(inStore("/sessions/" + into.session() + "/tables/" + table)),
        waiter,
        "{\"sessionId\": null, \"oneBill\": true}");
  }

  /** Khách đã ngồi từng này phút: lùi giờ bằng quyền quản trị, vì ứng dụng không sửa được. */
  private void sat(Table table, int minutes) throws Exception {
    age(table.session().toString(), minutes);
    satAt(table, 0, minutes);
  }

  private void satAt(Table table, int index, int minutes) throws Exception {
    admin()
        .sql(
            "update table_clock set started_at = started_at - make_interval(mins => ?) where id = ?")
        .params(minutes, UUID.fromString(clocks(table).get(index)))
        .update();
  }

  private void age(String session, int minutes) {
    admin()
        .sql(
            "update table_session set opened_at = opened_at - make_interval(mins => ?) where id = ?")
        .params(minutes, UUID.fromString(session))
        .update();
  }

  private static JdbcClient admin() {
    return JdbcClient.create(
        new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
  }

  private String session(Table table) throws Exception {
    return read(inStore("/sessions/" + table.session()), waiter);
  }

  private List<String> clocks(Table table) throws Exception {
    return JsonPath.read(session(table), "$.clocks[*].id");
  }

  private Instant startedAt(Table table) throws Exception {
    return Instant.parse(JsonPath.read(session(table), "$.clocks[0].startedAt"));
  }

  private String clock(Table table, int index, String action) throws Exception {
    return inStore(
        "/sessions/" + table.session() + "/clocks/" + clocks(table).get(index) + "/" + action);
  }

  private void stop(Table table, int index) throws Exception {
    ok(put(clock(table, index, "stopped")), waiter, null);
  }

  private long stops() {
    return inTenant(shop.id(), () -> count("audit_log where action = 'TABLE_CLOCK_STOPPED'"));
  }

  private static String ended(Instant at) {
    return "{\"endedAt\": \"%s\", \"reason\": \"Quên bấm dừng\"}".formatted(at);
  }

  private long total(UUID order) throws Exception {
    return number(view(order), "$.total");
  }

  private String state(UUID order) throws Exception {
    return JsonPath.read(view(order), "$.status");
  }

  private void charge(int percent) throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), percent(String.valueOf(percent)));
  }

  private static String percent(String value) {
    return "{\"percent\": " + value + "}";
  }

  private void send(UUID order, UUID item, int quantity) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
        waiter,
        lines(item, quantity));
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
        .formatted(item, quantity);
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), waiter);
  }

  private void serveAll(UUID order) throws Exception {
    for (var id : JsonPath.<List<String>>read(view(order), "$.lines[*].id")) {
      ok(put(inStore("/order-lines/" + id + "/status")), waiter, "{\"status\": \"SERVED\"}");
    }
  }

  private void pay(UUID order, long amount) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %1$d, \"tendered\": %1$d}".formatted(amount));
  }

  private String closed(Table table) {
    return inStore("/sessions/" + table.session() + "/closed");
  }
}
