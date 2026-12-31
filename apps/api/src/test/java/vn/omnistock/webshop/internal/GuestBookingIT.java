package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC10 của docs/specs/DIN-4-khach-tu-dat-ban. */
class GuestBookingIT extends ShopIT {
  private static final Instant LATER =
      Instant.now().plus(Duration.ofDays(2)).truncatedTo(ChronoUnit.MINUTES);

  UUID cashier;
  UUID waiter;
  UUID table;
  String code;
  final String phone = newPhone();

  @BeforeEach
  void openShopFront() throws Exception {
    cashier = member("CASHIER", shop.store1());
    waiter = member("WAITER", shop.store1());
    table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"T1\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    code = JsonPath.read(settings(true, null), "$.code");
  }

  @Test
  void theShopMustOfferBookings() throws Exception {
    assertThat(JsonPath.<Boolean>read(ok(guest(get(FRONT), phone)), "$.booking")).isTrue();
    settings(false, 0);
    assertThat(refusal(send(UUID.randomUUID(), phone, LATER))).isEqualTo("409 BOOKING_NOT_OFFERED");
    code = "x".repeat(43);
    assertThat(refusal(send(UUID.randomUUID(), phone, LATER))).startsWith("404");
  }

  @Test
  void sendingTwiceMakesOneRequest() throws Exception {
    var id = UUID.randomUUID();
    var made = ok(send(id, phone, LATER));
    assertThat(JsonPath.<String>read(made, "$.state")).isEqualTo("WAITING");
    assertThat(ok(send(id, phone, LATER))).isEqualTo(made);
    assertThat(refusal(send(id, phone, LATER.plusSeconds(1800)))).isEqualTo("409 BOOKING_REUSED");
    assertThat(refusal(send(id, newPhone(), LATER))).startsWith("409");
    assertThat(ok(guest(get(FRONT + "/bookings"), newPhone()))).isEqualTo("[]");
    assertThat(JsonPath.<List<String>>read(ok(guest(get(FRONT + "/bookings"), phone)), "$[*].id"))
        .containsExactly(id.toString());
  }

  @Test
  void timeAndNumberAreLimited() throws Exception {
    for (var bad : List.of(Duration.ofMinutes(50), Duration.ofDays(31))) {
      assertThat(refusal(send(UUID.randomUUID(), phone, Instant.now().plus(bad))))
          .isEqualTo("409 TIME_NOT_AVAILABLE");
    }
    ok(send(UUID.randomUUID(), phone, LATER));
    ok(send(UUID.randomUUID(), phone, LATER));
    for (var who : List.of(phone, newPhone())) { // đổi máy nhưng cùng số điện thoại
      assertThat(refusal(send(UUID.randomUUID(), who, LATER))).isEqualTo("409 TOO_MANY_WAITING");
    }
  }

  @Test
  void aRequestHoldsNothingUntilTheShopAnswers() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, LATER));
    assertThat(day(LATER)).isEqualTo("[]");
    var waiting = read(inStore("/bookings/requested"), waiter);
    assertThat(JsonPath.<String>read(waiting, "$[0].phone")).isEqualTo("•••567");
    assertThat(refusal(put(booking(id) + "/seated"), cashier, "{\"tableId\": \"" + table + "\"}"))
        .isEqualTo("409 BOOKING_ENDED");
    assertThat(refusal(put(booking(id) + "/ended"), cashier, "{}")).isEqualTo("409 BOOKING_ENDED");

    var walkIn = UUID.randomUUID();
    ok(put(booking(walkIn)), cashier, answer(LATER, null));
    assertThat(refusal(put(booking(id)), cashier, answer(LATER, 0))).isEqualTo("409 TABLE_BOOKED");
    assertThat(state(id)).isEqualTo("WAITING");
    ok(put(booking(walkIn) + "/ended"), cashier, "{\"reason\": \"MISTAKE\"}");

    assertThat(
            overlap(
                "table_booking",
                id,
                () -> status(put(booking(id)), cashier, answer(LATER, 0)),
                () -> status(put(booking(id)), shop.owner(), answer(LATER.plusSeconds(60), 0))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(state(id)).isEqualTo("CONFIRMED");
    assertThat(read(inStore("/bookings/requested"), waiter)).isEqualTo("[]");
    assertThat(ok(guest(get(FRONT + "/bookings"), phone))).doesNotContain("Bàn 1", "tableId");
  }

  @Test
  void aRefusedGuestIsToldAndForgotten() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, LATER));
    assertThat(status(put(booking(id) + "/ended"), waiter, "{\"reason\": \"SHOP_CANNOT\"}"))
        .isEqualTo(403);
    var ended = ok(put(booking(id) + "/ended"), cashier, "{\"reason\": \"SHOP_CANNOT\"}");
    assertThat(JsonPath.<String>read(ended, "$.phone")).isEqualTo("•••567");
    assertThat(state(id)).isEqualTo("REJECTED");

    asOwner(
        "update table_booking set starts_at = starts_at - interval '40 days', ends_at = ends_at"
            + " - interval '40 days' where id = '"
            + id
            + "'");
    ok(send(UUID.randomUUID(), phone, LATER));
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            "select guest_name || coalesce(note, '') from table_booking where id = ?")
                        .param(id)
                        .query(String.class)
                        .single()))
        .isEqualTo("Đã xóa tên");
  }

  @Test
  void theGuestCanGiveTheTableBack() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, LATER));
    ok(put(booking(id)), cashier, answer(LATER, 0));
    assertThat(withdraw(id, newPhone()).getStatus()).isEqualTo(404);
    var gone = ok(withdraw(id, phone));
    assertThat(JsonPath.<String>read(gone, "$.state")).isEqualTo("CANCELLED");
    assertThat(ok(withdraw(id, phone))).isEqualTo(gone);
    ok(put(booking(UUID.randomUUID())), cashier, answer(LATER, null)); // chỗ đã nhả

    var late = UUID.randomUUID();
    ok(send(late, phone, LATER));
    asOwner(
        "update table_booking set starts_at = now() - interval '1 minute' where id = '"
            + late
            + "'");
    assertThat(state(late)).isEqualTo("EXPIRED");
    assertThat(refusal(withdraw(late, phone))).isEqualTo("409 BOOKING_ENDED");
  }

  @Test
  void otherShopsStoresAndRolesStayOut() throws Exception {
    var id = UUID.randomUUID();
    ok(send(id, phone, LATER));
    for (var role : List.of("KITCHEN", "WAREHOUSE", "DRIVER")) {
      assertThat(status(get(inStore("/bookings/requested")), member(role, shop.store1()), null))
          .isEqualTo(403);
    }
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/bookings/" + id;
    assertThat(status(put(elsewhere + "/ended"), shop.owner(), "{\"reason\": \"MISTAKE\"}"))
        .isEqualTo(404);
    var mine = booking(id);
    shop = openShop();
    assertThat(status(put(mine + "/ended"), shop.owner(), "{\"reason\": \"MISTAKE\"}"))
        .isEqualTo(404);
  }

  // ---

  private static final String FRONT = "/api/v1/public/shop";

  private String settings(boolean booking, Integer version) throws Exception {
    return ok(
        put(inStore("/web-shop")),
        shop.owner(),
        """
        {"accepting": false, "opensAt": 0, "closesAt": 1440, "pickup": false, "delivery": false,
         "leadMinutes": 30, "minTotal": 0, "checkStock": false, "booking": %s, "zones": [],
         "feeBy": "ZONE", "distanceFees": [],
         "version": %s}\
        """
            .formatted(booking, version));
  }

  private String answer(Instant startsAt, Integer version) {
    return """
    {"guestName": "Chị Lan", "phone": "0901234567", "guests": 4, "startsAt": "%s",
     "minutes": 120, "tableId": "%s", "version": %s}\
    """
        .formatted(startsAt, table, version);
  }

  private String state(UUID id) throws Exception {
    return JsonPath.<List<String>>read(
            ok(guest(get(FRONT + "/bookings"), phone)), "$[?(@.id == '" + id + "')].state")
        .getFirst();
  }

  private String booking(UUID id) {
    return inStore("/bookings/" + id);
  }

  private String day(Instant at) throws Exception {
    return read(inStore("/bookings?date=" + BusinessDay.of(at)), cashier);
  }

  private MockHttpServletResponse send(UUID id, String who, Instant startsAt) throws Exception {
    return guest(
        put(FRONT + "/bookings/" + id)
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                """
                {"name": "Chị Lan", "phone": "090 123 4567", "guests": 4, "startsAt": "%s",
                 "note": "ghế trẻ em"}\
                """
                    .formatted(startsAt)),
        who);
  }

  private MockHttpServletResponse withdraw(UUID id, String who) throws Exception {
    return guest(put(FRONT + "/bookings/" + id + "/cancelled"), who);
  }

  private MockHttpServletResponse guest(MockHttpServletRequestBuilder request, String who)
      throws Exception {
    return mvc.perform(request.header("X-Shop-Code", code).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  /** Dời giờ bằng quyền quản trị database; role ứng dụng đi qua API. */
  private void asOwner(String sql) throws Exception {
    DB.execInContainer("psql", "-U", DB.getUsername(), "-d", "omnistock", "-c", sql);
  }

  private static String newPhone() {
    return UUID.randomUUID().toString();
  }

  private static String ok(MockHttpServletResponse response) throws Exception {
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private static String refusal(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }
}
