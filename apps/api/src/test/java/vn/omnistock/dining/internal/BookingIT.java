package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC12 của docs/specs/DIN-4. */
class BookingIT extends ShopIT {
  private static final Instant SOON =
      Instant.now().plus(Duration.ofMinutes(5)).truncatedTo(ChronoUnit.SECONDS);
  private static final Instant LATER = SOON.plus(Duration.ofDays(2));

  UUID cashier;
  UUID waiter;
  UUID table1;
  UUID table2;

  @BeforeEach
  void addTables() throws Exception {
    cashier = member("CASHIER", shop.store1());
    waiter = member("WAITER", shop.store1());
    table1 = addTable("Bàn 1");
    table2 = addTable("Bàn 2");
  }

  @Test
  void aBookingIsSavedOnceAndEditedByVersion() throws Exception {
    var id = UUID.randomUUID();
    var made = ok(put(booking(id)), cashier, body("Chị Lan", LATER, table1, null));
    assertThat(ok(put(booking(id)), cashier, body("Chị Lan", LATER, table1, null))).isEqualTo(made);
    assertThat(JsonPath.<String>read(made, "$.phone")).isEqualTo("0901234567");
    assertThat(JsonPath.<String>read(made, "$.tableName")).isEqualTo("Bàn 1");
    assertThat(number(made, "$.minutes")).isEqualTo(120);

    var version = (int) number(made, "$.version");
    var changed = ok(put(booking(id)), cashier, body("Chị Lan Anh", LATER, null, version));
    assertThat(JsonPath.<Object>read(changed, "$.tableId")).isNull();
    assertThat(refusal(put(booking(id)), cashier, body("Người khác", LATER, null, version)))
        .isEqualTo("409 EDIT_CONFLICT");
    assertThat(JsonPath.<List<String>>read(day(LATER, cashier), "$[*].guestName"))
        .containsExactly("Chị Lan Anh");
    assertThat(logged()).isEqualTo(2);
  }

  @Test
  void twoPeopleCannotHoldOneTableForTheSameHours() throws Exception {
    assertThat(
            overlap(
                "dining_table",
                table1,
                () -> status(put(booking(UUID.randomUUID())), cashier, at(LATER, table1)),
                () -> status(put(booking(UUID.randomUUID())), shop.owner(), at(LATER, table1))))
        .containsExactlyInAnyOrder(200, 409);
    var half = LATER.plus(Duration.ofMinutes(119));
    assertThat(refusal(put(booking(UUID.randomUUID())), cashier, at(half, table1)))
        .isEqualTo("409 TABLE_BOOKED");
    ok(put(booking(UUID.randomUUID())), cashier, at(half, table2));
    ok(
        put(booking(UUID.randomUUID())),
        cashier,
        at(LATER.plus(Duration.ofMinutes(120)), table1)); // nối đuôi
  }

  @Test
  void theTimeMustBeAheadButALateBookingCanStillBeEdited() throws Exception {
    for (var bad :
        List.of(Instant.now().minusSeconds(60), Instant.now().plus(Duration.ofDays(181)))) {
      assertThat(refusal(put(booking(UUID.randomUUID())), cashier, at(bad, table1)))
          .isEqualTo("400 INVALID_TIME");
    }
    var id = book(SOON, table1);
    var past = late(id);
    ok(put(booking(id)), cashier, body("Chị Lan, trễ 10 phút", past, table1, 0));
  }

  @Test
  void theGuestIsSeatedOnce() throws Exception {
    var id = book(SOON, table1);
    ok(put(inStore("/sessions/" + UUID.randomUUID())), waiter, table(table1));
    assertThat(refusal(put(booking(id) + "/seated"), waiter, table(table1)))
        .isEqualTo("409 TABLE_OCCUPIED");
    var seated = ok(put(booking(id) + "/seated"), waiter, table(table2));
    assertThat(ok(put(booking(id) + "/seated"), waiter, table(table2))).isEqualTo(seated);
    assertThat(JsonPath.<String>read(seated, "$.status")).isEqualTo("SEATED");
    var session = JsonPath.<String>read(seated, "$.sessionId");
    assertThat(
            JsonPath.<List<String>>read(
                read(inStore("/floor"), waiter), "$[?(@.name=='Bàn 2')].sessionId"))
        .containsExactly(session);
    assertThat(inTenant(shop.id(), () -> count("table_session"))).isEqualTo(2);
  }

  @Test
  void aGuestSeatedWithoutTheBookingCanBeLinkedAfterwards() throws Exception {
    var id = book(SOON, table1);
    var here = "{\"tableId\": \"%s\", \"alreadySeated\": true}".formatted(table2);
    assertThat(refusal(put(booking(id) + "/seated"), waiter, here)).isEqualTo("409 TABLE_EMPTY");
    var session = UUID.randomUUID();
    ok(put(inStore("/sessions/" + session)), waiter, table(table2));
    var linked = ok(put(booking(id) + "/seated"), waiter, here);
    assertThat(ok(put(booking(id) + "/seated"), waiter, here)).isEqualTo(linked);
    assertThat(JsonPath.<String>read(linked, "$.sessionId")).isEqualTo(session.toString());
    assertThat(JsonPath.<String>read(linked, "$.tableName")).isEqualTo("Bàn 2");
    assertThat(inTenant(shop.id(), () -> count("table_session"))).isEqualTo(1);
    assertThat(refusal(put(booking(book(SOON, null)) + "/seated"), waiter, here))
        .isEqualTo("409 TABLE_ALREADY_LINKED");
  }

  @Test
  void linkingATableOpenedLongAgoNeedsAManager() throws Exception {
    var id = book(SOON, null);
    var session = UUID.randomUUID();
    ok(put(inStore("/sessions/" + session)), waiter, table(table1));
    asAdmin()
        .sql("update table_session set opened_at = opened_at - interval '31 minutes' where id = ?")
        .param(session)
        .update();
    var here = "{\"tableId\": \"%s\", \"alreadySeated\": true}".formatted(table1);
    for (var staff : List.of(waiter, cashier)) {
      assertThat(refusal(put(booking(id) + "/seated"), staff, here))
          .isEqualTo("409 TABLE_OPENED_LONG_AGO");
    }
    ok(put(booking(id) + "/seated"), shop.owner(), here);
  }

  @Test
  void anotherDayCannotBeSeatedToday() throws Exception {
    assertThat(refusal(put(booking(book(LATER, table1)) + "/seated"), waiter, table(table1)))
        .isEqualTo("409 BOOKING_NOT_TODAY");
  }

  @Test
  void anEndedBookingStaysEnded() throws Exception {
    var id = book(SOON, table1);
    assertThat(refusal(put(booking(id) + "/ended"), cashier, "{}"))
        .isEqualTo("409 BOOKING_NOT_DUE");
    late(id);
    var ended = ok(put(booking(id) + "/ended"), cashier, "{}");
    assertThat(JsonPath.<String>read(ended, "$.status")).isEqualTo("NO_SHOW");
    assertThat(ok(put(booking(id) + "/ended"), cashier, "{}")).isEqualTo(ended);
    for (var path : List.of("/ended", "/seated")) {
      assertThat(
              refusal(
                  put(booking(id) + path),
                  cashier,
                  path.equals("/ended") ? "{\"reason\": \"MISTAKE\"}" : table(table1)))
          .isEqualTo("409 BOOKING_ENDED");
    }
    assertThat(refusal(put(booking(id)), cashier, body("Khác", LATER, table1, 1)))
        .isEqualTo("409 BOOKING_ENDED");
    book(SOON, table1); // chỗ đã nhả
  }

  @Test
  void thePhoneIsMaskedWhenDoneAndNeverLogged() throws Exception {
    var id = book(LATER, table1);
    ok(put(booking(id) + "/ended"), cashier, "{\"reason\": \"GUEST_CANCELLED\"}");
    assertThat(
            inTenant(
                shop.id(),
                () -> jdbc.sql("select phone from table_booking").query(String.class).single()))
        .isEqualTo("•••567");
    var log =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select payload::text from audit_log where action like 'BOOKING_%'")
                    .query(String.class)
                    .list());
    assertThat(log).hasSize(2);
    assertThat(String.join("", log)).doesNotContain("Lan", "0901", "ghế trẻ em");
  }

  @Test
  void waitersSeeTheDayWithoutPhonesAndOthersSeeNothing() throws Exception {
    var id = book(LATER, table1);
    assertThat(JsonPath.<String>read(day(LATER, waiter), "$[0].phone")).isEqualTo("•••567");
    assertThat(status(put(booking(UUID.randomUUID())), waiter, at(LATER, table2))).isEqualTo(403);
    assertThat(status(put(booking(id) + "/ended"), waiter, "{\"reason\": \"MISTAKE\"}"))
        .isEqualTo(403);
    for (var role : List.of("KITCHEN", "WAREHOUSE")) {
      assertThat(status(get(days(LATER)), member(role, shop.store1()), null)).isEqualTo(403);
    }
  }

  @Test
  void theFloorShowsGuestsComingSoon() throws Exception {
    book(LATER, table2);
    var id = book(SOON, table1);
    assertThat(coming()).containsExactly("Chị Lan");
    ok(put(booking(id) + "/ended"), cashier, "{\"reason\": \"GUEST_CANCELLED\"}");
    assertThat(coming()).isEmpty();
  }

  @Test
  void aBookedTableCannotBeRetired() throws Exception {
    var id = book(LATER, table1);
    var retired =
        """
        {"area": "Tầng 1", "name": "Bàn 1", "position": 1, "active": false, "version": 0}\
        """;
    assertThat(refusal(put(inStore("/tables/" + table1)), shop.owner(), retired))
        .isEqualTo("409 TABLE_BOOKED");
    ok(put(booking(id) + "/ended"), cashier, "{\"reason\": \"MISTAKE\"}");
    ok(put(inStore("/tables/" + table1)), shop.owner(), retired);
  }

  @Test
  void otherStoresAndShopsFindNothing() throws Exception {
    var id = book(SOON, table1);
    var other = member("MANAGER", shop.store2());
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/bookings/" + id;
    assertThat(status(get(days(SOON)), other, null)).isEqualTo(404);
    assertThat(status(put(elsewhere + "/seated"), other, table(table1))).isEqualTo(404);
    assertThat(
            status(
                put("/api/v1/stores/" + shop.store2() + "/bookings/" + UUID.randomUUID()),
                other,
                at(LATER, table1)))
        .isEqualTo(404);
    assertThatThrownBy(
            () -> inTenant(shop.id(), () -> jdbc.sql("delete from table_booking").update()))
        .hasStackTraceContaining("permission denied");
    var mine = booking(id);
    shop = openShop();
    assertThat(status(put(mine + "/ended"), shop.owner(), "{\"reason\": \"MISTAKE\"}"))
        .isEqualTo(404);
    assertThat(inTenant(shop.id(), () -> count("table_booking"))).isZero();
  }

  @Test
  void queriesDoNotGrowWithTheNumberOfBookings() throws Exception {
    book(LATER, table1);
    long one = statementsFor(() -> day(LATER, cashier));
    for (int i = 1; i < 5; i++) {
      book(LATER.plusSeconds(i), addTable("Bàn thêm " + i));
    }
    assertThat(statementsFor(() -> day(LATER, cashier))).isEqualTo(one);
  }

  // ---

  private UUID addTable(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        "{\"area\": \"Tầng 1\", \"name\": \"%s\", \"position\": 1, \"active\": true}"
            .formatted(name));
    return id;
  }

  private UUID book(Instant startsAt, UUID table) throws Exception {
    var id = UUID.randomUUID();
    ok(put(booking(id)), cashier, at(startsAt, table));
    return id;
  }

  /** Đẩy giờ hẹn về 10 phút trước, như khách đang trễ. */
  private Instant late(UUID id) {
    var past = SOON.minus(Duration.ofMinutes(15));
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    update table_booking set starts_at = starts_at - interval '15 minutes',
                      ends_at = ends_at - interval '15 minutes' where id = :id\
                    """)
                .param("id", id)
                .update());
    return past;
  }

  private List<String> coming() throws Exception {
    return JsonPath.read(
        read(inStore("/floor"), waiter), "$[?(@.booking != null)].booking.guestName");
  }

  private long logged() {
    return inTenant(shop.id(), () -> count("audit_log where action like 'BOOKING_%'"));
  }

  private String days(Instant at) {
    return inStore("/bookings?date=" + BusinessDay.of(at));
  }

  private String day(Instant at, UUID person) throws Exception {
    return read(days(at), person);
  }

  private String booking(UUID id) {
    return inStore("/bookings/" + id);
  }

  private static String table(UUID id) {
    return "{\"tableId\": \"" + id + "\"}";
  }

  private static String at(Instant startsAt, UUID table) {
    return body("Chị Lan", startsAt, table, null);
  }

  private static String body(String guest, Instant startsAt, UUID table, Integer version) {
    return """
    {"guestName": "%s", "phone": "+84 901 234 567", "guests": 4, "startsAt": "%s",
     "minutes": 120, "tableId": %s, "note": "2 ghế trẻ em", "version": %s}\
    """
        .formatted(guest, startsAt, table == null ? "null" : "\"" + table + "\"", version);
  }
}
