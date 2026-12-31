package vn.omnistock.appointment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC10 của docs/specs/SVC-1. */
class AppointmentIT extends ShopIT {
  private static final Instant SOON =
      Instant.now().plus(Duration.ofMinutes(5)).truncatedTo(ChronoUnit.SECONDS);
  private static final Instant LATER = SOON.plus(Duration.ofDays(2));

  UUID cashier;
  UUID category;
  UUID cut;
  UUID hoa;
  UUID minh;

  @BeforeEach
  void openSalon() throws Exception {
    cashier = member("CASHIER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Tóc\", \"position\": 0, \"active\": true}");
    cut = UUID.randomUUID();
    ok(put(item(cut)), shop.owner(), goods("Cắt tóc", true, null));
    hoa = addWorker("Hoa");
    minh = addWorker("Minh");
  }

  /** AC1. */
  @Test
  void anAppointmentIsSavedOnceAndEditedByVersion() throws Exception {
    var id = UUID.randomUUID();
    var made = ok(put(appointment(id)), cashier, body("Chị Lan", LATER, hoa, cut, null));
    assertThat(ok(put(appointment(id)), cashier, body("Chị Lan", LATER, hoa, cut, null)))
        .isEqualTo(made);
    assertThat(JsonPath.<String>read(made, "$.workerName")).isEqualTo("Hoa");
    assertThat(JsonPath.<String>read(made, "$.phone")).isEqualTo("0901234567");
    assertThat(JsonPath.<List<String>>read(made, "$.services[*].name")).containsExactly("Cắt tóc");

    var version = (int) number(made, "$.version");
    ok(put(appointment(id)), cashier, body("Chị Lan Anh", LATER, null, cut, version));
    assertThat(
            refusal(put(appointment(id)), cashier, body("Người khác", LATER, null, cut, version)))
        .isEqualTo("409 EDIT_CONFLICT");
    var day = day(LATER);
    assertThat(JsonPath.<List<String>>read(day, "$[*].guestName")).containsExactly("Chị Lan Anh");
    assertThat(JsonPath.<Object>read(day, "$[0].workerId")).isNull();
    assertThat(logs()).hasSize(2);
  }

  /** AC2. */
  @Test
  void oneWorkerNeverHasTwoGuestsAtOnce() throws Exception {
    assertThat(
            overlap(
                "service_worker",
                hoa,
                () -> status(put(appointment(UUID.randomUUID())), cashier, at(LATER, hoa)),
                () -> status(put(appointment(UUID.randomUUID())), shop.owner(), at(LATER, hoa))))
        .containsExactlyInAnyOrder(200, 409);
    var during = LATER.plus(Duration.ofMinutes(59));
    assertThat(refusal(put(appointment(UUID.randomUUID())), cashier, at(during, hoa)))
        .isEqualTo("409 WORKER_BUSY");
    book(during, minh);
    book(during, null);
    book(during, null);
    book(LATER.plus(Duration.ofMinutes(60)), hoa); // nối đuôi
  }

  /** AC3. */
  @Test
  void theTimeMustBeAhead() throws Exception {
    for (var bad :
        List.of(Instant.now().minusSeconds(60), Instant.now().plus(Duration.ofDays(181)))) {
      assertThat(refusal(put(appointment(UUID.randomUUID())), cashier, at(bad, hoa)))
          .isEqualTo("400 INVALID_TIME");
    }
    var id = book(SOON, hoa);
    var past = late(id);
    ok(put(appointment(id)), cashier, body("Chị Lan, trễ", past, hoa, cut, 0));
  }

  /** AC4. */
  @Test
  void onlyServicesAreBookedAndTheirNameIsKept() throws Exception {
    var shampoo = UUID.randomUUID();
    ok(put(item(shampoo)), shop.owner(), goods("Dầu gội", false, null));
    assertThat(
            refusal(
                put(appointment(UUID.randomUUID())),
                cashier,
                body("Chị Lan", LATER, hoa, shampoo, null)))
        .isEqualTo("409 NOT_A_SERVICE");
    var id = book(LATER, hoa);
    ok(put(item(cut)), shop.owner(), goods("Cắt và sấy", true, 0));
    ok(put(appointment(id)), cashier, body("Chị Lan Anh", LATER, hoa, cut, 0));
    assertThat(JsonPath.<List<String>>read(day(LATER), "$[0].services[*].name"))
        .containsExactly("Cắt tóc");
  }

  /** AC5, AC6. */
  @Test
  void anAppointmentEndsOnce() throws Exception {
    assertThat(refusal(put(appointment(book(LATER, hoa)) + "/arrived"), cashier, null))
        .isEqualTo("409 APPOINTMENT_NOT_TODAY");
    var today = book(Instant.now().plusSeconds(20), hoa);
    var arrived = ok(put(appointment(today) + "/arrived"), cashier, null);
    assertThat(ok(put(appointment(today) + "/arrived"), cashier, null)).isEqualTo(arrived);
    assertThat(JsonPath.<String>read(arrived, "$.status")).isEqualTo("ARRIVED");
    assertThat(refusal(put(appointment(today) + "/ended"), cashier, "{\"reason\": \"MISTAKE\"}"))
        .isEqualTo("409 APPOINTMENT_ENDED");

    var late = book(SOON.plus(Duration.ofHours(1)), minh);
    assertThat(refusal(put(appointment(late) + "/ended"), cashier, "{}"))
        .isEqualTo("409 APPOINTMENT_NOT_DUE");
    late(late);
    assertThat(
            JsonPath.<String>read(ok(put(appointment(late) + "/ended"), cashier, "{}"), "$.status"))
        .isEqualTo("NO_SHOW");
  }

  /** AC7. */
  @Test
  void thePhoneIsMaskedWhenDoneAndNeverLogged() throws Exception {
    var id = book(LATER, hoa);
    ok(put(appointment(id) + "/ended"), cashier, "{\"reason\": \"GUEST_CANCELLED\"}");
    assertThat(
            inTenant(
                shop.id(),
                () -> jdbc.sql("select phone from appointment").query(String.class).single()))
        .isEqualTo("•••567");
    assertThat(logs()).hasSize(2);
    assertThat(String.join("", logs())).doesNotContain("Lan", "0901", "da đầu");
    book(LATER, hoa); // chỗ đã nhả
  }

  /** AC8. */
  @Test
  void workersHaveTheirOwnNameAndLeaveAfterTheirGuests() throws Exception {
    var twin = "{\"name\": \"hoa\", \"active\": true}";
    assertThat(refusal(put(worker(UUID.randomUUID())), shop.owner(), twin))
        .isEqualTo("409 WORKER_NAME_TAKEN");
    var id = book(LATER, hoa);
    var gone = "{\"name\": \"Hoa\", \"active\": false, \"version\": 0}";
    assertThat(refusal(put(worker(hoa)), shop.owner(), gone)).isEqualTo("409 WORKER_BUSY");
    ok(put(appointment(id) + "/ended"), cashier, "{\"reason\": \"MISTAKE\"}");
    ok(put(worker(hoa)), shop.owner(), gone);
    ok(put(worker(UUID.randomUUID())), shop.owner(), twin);
    assertThat(status(put(appointment(UUID.randomUUID())), cashier, at(LATER, hoa))).isEqualTo(404);
    assertThat(status(put(worker(minh)), cashier, gone)).isEqualTo(403);
  }

  /** AC9. */
  /** SVC-4 AC9. */
  @Test
  void nobodyIsBookedOnTheirDayOff() throws Exception {
    var id = addWorker("Yến");
    var day = BusinessDay.of(LATER);
    var booked = book(LATER, id);
    var off = "{\"name\": \"Yến\", \"active\": true, \"version\": 0, %s}";
    var single = off.formatted("\"daysOff\": [\"%s\"]".formatted(day));
    var weekly = off.formatted("\"weeklyOff\": [%d]".formatted(day.getDayOfWeek().getValue()));
    for (var body : List.of(single, weekly)) {
      assertThat(refusal(put(worker(id)), shop.owner(), body)).isEqualTo("409 WORKER_BUSY");
    }
    ok(put(appointment(booked) + "/ended"), cashier, "{\"reason\": \"MISTAKE\"}");
    ok(put(worker(id)), shop.owner(), single);
    assertThat(refusal(put(appointment(UUID.randomUUID())), cashier, at(LATER, id)))
        .isEqualTo("409 WORKER_DAY_OFF");
    book(LATER, null);
    book(LATER.plus(Duration.ofDays(1)), id);
    assertThat(
            JsonPath.<List<String>>read(
                read(inStore("/workers"), cashier), "$[?(@.name == 'Yến')].daysOff[*]"))
        .as("thu ngân cần thấy để hẹn khách")
        .containsExactly(day.toString());
  }

  @Test
  void othersSeeNothing() throws Exception {
    var id = book(SOON, hoa);
    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE")) {
      var other = member(role, shop.store1());
      assertThat(status(get(days(SOON)), other, null)).as(role).isEqualTo(403);
      assertThat(status(get(inStore("/workers")), other, null)).as(role).isEqualTo(403);
    }
    var neighbour = member("MANAGER", shop.store2());
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/appointments/";
    assertThat(status(get(days(SOON)), neighbour, null)).isEqualTo(404);
    assertThat(status(put(elsewhere + id + "/arrived"), neighbour, null)).isEqualTo(404);
    assertThat(status(put(elsewhere + UUID.randomUUID()), neighbour, at(LATER, hoa)))
        .isEqualTo(404);
    for (var table : List.of("appointment", "service_worker")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql("delete from " + table).update()))
          .hasStackTraceContaining("permission denied");
    }
    var mine = appointment(id);
    shop = openShop();
    assertThat(status(put(mine + "/arrived"), shop.owner(), null)).isEqualTo(404);
    assertThat(inTenant(shop.id(), () -> count("appointment"))).isZero();
    assertThat(inTenant(shop.id(), () -> count("appointment_service"))).isZero();
  }

  /** AC11, AC12. */
  @Test
  void oneAppointmentIsBilledOnce() throws Exception {
    var id = book(Instant.now().plusSeconds(20), hoa);
    var first = UUID.randomUUID();
    assertThat(refusal(put(sale(first)), cashier, bill(id)))
        .isEqualTo("409 APPOINTMENT_NOT_ARRIVED");
    ok(put(appointment(id) + "/arrived"), cashier, null);
    ok(put(sale(first)), cashier, bill(id));
    ok(put(sale(first)), cashier, bill(id)); // gửi lại
    assertThat(refusal(put(sale(first)), cashier, bill(null))).isEqualTo("409 ORDER_REUSED");
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, bill(id)))
        .isEqualTo("409 APPOINTMENT_BILLED");
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isEqualTo(1);
    var today = day(Instant.now());
    assertThat(JsonPath.<String>read(today, "$[0].order.id")).isEqualTo(first.toString());
    assertThat(JsonPath.<String>read(today, "$[0].order.label")).startsWith("Quầy 1");

    var line = JsonPath.<String>read(read(inStore("/orders/" + first), cashier), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    if (!read(inStore("/orders/" + first), cashier).contains("VOIDED")) {
      ok(
          put(inStore("/cancel-requests/" + request + "/decision")),
          shop.owner(),
          "{\"approve\": true}");
    }
    ok(put(sale(first) + "/handed-over"), cashier, null);
    assertThat(JsonPath.<Object>read(day(Instant.now()), "$[0].order")).isNull();
    ok(put(sale(UUID.randomUUID())), cashier, bill(id)); // đơn cũ đã hủy
  }

  /** AC11. */
  @Test
  void twoCountersBillingTheSameGuestEndWithOneOrder() throws Exception {
    var id = book(Instant.now().plusSeconds(20), hoa);
    ok(put(appointment(id) + "/arrived"), cashier, null);
    assertThat(
            overlap(
                "appointment",
                id,
                () -> status(put(sale(UUID.randomUUID())), cashier, bill(id)),
                () -> status(put(sale(UUID.randomUUID())), shop.owner(), bill(id))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isEqualTo(1);
  }

  /** AC9: lịch của cửa hàng khác, tenant khác không gắn được vào đơn. */
  @Test
  void anAppointmentElsewhereIsNotBilledHere() throws Exception {
    var id = book(Instant.now().plusSeconds(20), hoa);
    ok(put(appointment(id) + "/arrived"), cashier, null);
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/counter-sales/" + UUID.randomUUID();
    assertThat(status(put(elsewhere), shop.owner(), bill(id))).isEqualTo(404);
    openShopWithService();
    assertThat(status(put(sale(UUID.randomUUID())), shop.owner(), bill(id))).isEqualTo(404);
  }

  /** AC10. */
  @Test
  void queriesDoNotGrowWithTheNumberOfAppointments() throws Exception {
    book(LATER, hoa);
    var soon = book(Instant.now().plusSeconds(20), null);
    ok(put(appointment(soon) + "/arrived"), cashier, null);
    ok(put(sale(UUID.randomUUID())), cashier, bill(soon));
    long one = statementsFor(() -> day(LATER));
    for (int i = 1; i < 5; i++) {
      book(LATER.plusSeconds(i), addWorker("Thợ " + i));
    }
    assertThat(statementsFor(() -> day(LATER))).isEqualTo(one);
  }

  // ---

  private void openShopWithService() throws Exception {
    shop = openShop();
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Tóc\", \"position\": 0, \"active\": true}");
    cut = UUID.randomUUID();
    ok(put(item(cut)), shop.owner(), goods("Cắt tóc", true, null));
  }

  private String sale(UUID id) {
    return inStore("/counter-sales/" + id);
  }

  private String bill(@Nullable UUID appointment) {
    return """
    {"appointmentId": %s, "lines": [{"itemId": "%s", "optionIds": [], "quantity": 1}]}\
    """
        .formatted(appointment == null ? null : "\"" + appointment + "\"", cut);
  }

  private String goods(String name, boolean service, @Nullable Integer version) {
    return """
    {"categoryId": "%s", "name": "%s", "price": 80000, "position": 0, "active": true,
     "optionGroupIds": [], "version": %s,
     "goods": {"unit": "lần", "barcodes": [], "service": %s}}\
    """
        .formatted(category, name, version, service);
  }

  private UUID addWorker(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(put(worker(id)), shop.owner(), "{\"name\": \"%s\", \"active\": true}".formatted(name));
    return id;
  }

  private UUID book(Instant startsAt, @Nullable UUID worker) throws Exception {
    var id = UUID.randomUUID();
    ok(put(appointment(id)), cashier, at(startsAt, worker));
    return id;
  }

  private String at(Instant startsAt, @Nullable UUID worker) {
    return body("Chị Lan", startsAt, worker, cut, null);
  }

  private static String body(
      String guest,
      Instant startsAt,
      @Nullable UUID worker,
      UUID service,
      @Nullable Integer version) {
    return """
    {"guestName": "%s", "phone": "0901 234 567", "startsAt": "%s", "minutes": 60,
     "workerId": %s, "serviceIds": ["%s"], "note": "da đầu nhạy cảm", "version": %s}\
    """
        .formatted(guest, startsAt, worker == null ? null : "\"" + worker + "\"", service, version);
  }

  /** Đẩy giờ hẹn về 10 phút trước, như khách đang trễ. */
  private Instant late(UUID id) {
    var past = SOON.minus(Duration.ofMinutes(15));
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update appointment set starts_at = ?, ends_at = ? where id = ?")
                .params(Timestamp.from(past), Timestamp.from(past.plusSeconds(3600)), id)
                .update());
    return past;
  }

  private List<String> logs() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select payload::text from audit_log where action like 'APPOINTMENT_%'")
                .query(String.class)
                .list());
  }

  private String day(Instant at) throws Exception {
    return read(days(at), cashier);
  }

  private String days(Instant at) {
    return inStore("/appointments?date=" + BusinessDay.of(at));
  }

  private String appointment(UUID id) {
    return inStore("/appointments/" + id);
  }

  private String worker(UUID id) {
    return inStore("/workers/" + id);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }
}
