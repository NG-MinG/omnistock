package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;
import vn.omnistock.tenancy.PublicCode;

/** Tiêu chí AC1–AC11, AC13 của docs/specs/DIN-2. AC12 nằm ở RequestLimitIT. */
class GuestOrderingIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID waiter;
  UUID kitchen;
  UUID table;
  String code;
  UUID pho;
  final String phone = newPhone();

  @BeforeEach
  void printCode() throws Exception {
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    table = addTable("Bàn 1");
    code = newCode(table, null);
    pho = addItem("Phở", 50_000);
  }

  /** docs/specs/TEN-6. */
  @Test
  void guestSeesTheProfileOfTheirOwnStoreOnly() throws Exception {
    var photo = UUID.randomUUID();
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "insert into photo (tenant_id, id, created_by, created_at) values (?, ?, ?, now())")
                .params(shop.id(), photo, shop.owner())
                .update());
    ok(put("/api/v1/logo"), shop.owner(), "{\"photoId\": \"" + photo + "\"}");
    var profile =
        "{\"name\": \"CH\", \"address\": \"%s\", \"phone\": \"0901234567\", \"version\": 0}";
    ok(put("/api/v1/stores/" + shop.store2()), shop.owner(), profile.formatted("Nơi khác"));

    var before = see(phone);
    assertThat(JsonPath.<String>read(before, "$.logoId")).isEqualTo(photo.toString());
    assertThat(JsonPath.<String>read(before, "$.address")).isNull();
    assertThat(JsonPath.<String>read(before, "$.phone")).isNull();

    ok(put("/api/v1/stores/" + shop.store1()), shop.owner(), profile.formatted("12 Nguyễn Trãi"));
    var after = see(phone);
    assertThat(JsonPath.<String>read(after, "$.address")).isEqualTo("12 Nguyễn Trãi");
    assertThat(JsonPath.<String>read(after, "$.phone")).isEqualTo("0901234567");
  }

  /** AC8 của docs/specs/DIN-5. */
  @Test
  void guestSeesTheServiceChargeBeforeOrderingAndOnTheBill() throws Exception {
    assertThat(number(see(phone), "$.servicePercent")).isZero();
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    assertThat(number(see(phone), "$.servicePercent")).isEqualTo(5);
    confirm(phone);
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 10}");
    var after = see(phone);
    assertThat(number(after, "$.servicePercent")).as("mức lúc mở bàn").isEqualTo(5);
    assertThat(number(after, "$.order.serviceFee")).isEqualTo(2_500);
    assertThat(number(after, "$.order.total")).isEqualTo(52_500);
  }

  /** AC8 của docs/specs/DIN-5-phu-thu-ban. */
  @Test
  void guestSeesTheTableSurchargeBeforeOrderingAndOnTheBill() throws Exception {
    assertThat(number(see(phone), "$.surcharge")).isZero();
    inTenant(shop.id(), () -> jdbc.sql("update dining_table set surcharge = 30000").update());
    assertThat(number(see(phone), "$.surcharge")).isEqualTo(30_000);
    confirm(phone);
    var after = see(phone);
    assertThat(number(after, "$.surcharge")).isEqualTo(30_000);
    assertThat(number(after, "$.order.surcharge")).isEqualTo(30_000);
    assertThat(number(after, "$.order.total")).isEqualTo(80_000);
  }

  /** Quy tắc 13 của docs/specs/DIN-5-tinh-gio. */
  @Test
  void guestSeesTheHourlyPriceFirstAndTheClockOnceConfirmed() throws Exception {
    assertThat(number(see(phone), "$.hourlyRate")).isZero();
    inTenant(
        shop.id(),
        () -> jdbc.sql("update dining_table set hourly_rate = 60000, minute_step = 15").update());
    var before = see(phone);
    assertThat(number(before, "$.hourlyRate")).isEqualTo(60_000);
    assertThat(number(before, "$.minuteStep")).isEqualTo(15);
    assertThat(JsonPath.<List<?>>read(before, "$.clocks")).isEmpty();
    confirm(phone);
    var after = see(phone);
    assertThat(JsonPath.<List<Integer>>read(after, "$.clocks[*].amount")).containsExactly(15_000);
    assertThat(number(after, "$.order.timeCharge")).as("còn chạy thì chưa vào bill").isZero();
    assertThat(JsonPath.<List<?>>read(see("0123456789abcdef0123456789abcdef"), "$.clocks"))
        .as("điện thoại chưa được nhận")
        .isEmpty();
  }

  /** AC9 của docs/specs/DIN-6. */
  @Test
  void guestSeesWhenTheHourlyPriceWillChange() throws Exception {
    inTenant(shop.id(), () -> jdbc.sql("update dining_table set hourly_rate = 60000").update());
    assertThat(JsonPath.<Object>read(see(phone), "$.nextRate")).isNull();
    var soon = ZonedDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusHours(1);
    var clock = DateTimeFormatter.ofPattern("HH:mm");
    ok(
        put("/api/v1/menu/price-schedules/" + UUID.randomUUID()),
        shop.owner(),
        """
        {"name": "Giờ đông", "percent": 50, "categoryIds": [], "days": [1, 2, 3, 4, 5, 6, 7],
         "from": "%s", "to": "%s", "online": false, "tableTime": true, "active": true}\
        """
            .formatted(clock.format(soon), clock.format(soon.plusHours(2))));
    var table = see(phone);
    assertThat(number(table, "$.hourlyRate")).isEqualTo(60_000);
    assertThat(number(table, "$.nextRate.hourlyRate")).isEqualTo(90_000);
    assertThat(Instant.parse(JsonPath.read(table, "$.nextRate.at")))
        .isEqualTo(soon.truncatedTo(ChronoUnit.MINUTES).toInstant());
  }

  /** AC8 của docs/specs/CAT-6. */
  @Test
  void guestsCannotOrderOutsideServingHoursButStaffCan() throws Exception {
    var waiting = UUID.randomUUID();
    send(phone, waiting, line(pho, 1));

    var now = ZonedDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    var range =
        now.plusHours(2).toLocalTime().toString().substring(0, 5)
            + "\", \"to\": \""
            + now.plusHours(3).toLocalTime().toString().substring(0, 5);
    serve("{\"from\": \"" + range + "\", \"days\": [1, 2, 3, 4, 5, 6, 7]}", 0);
    var menu = ok(guestGet("/menu", phone));
    assertThat(JsonPath.<Boolean>read(menu, "$.categories[0].serving")).isFalse();
    assertThat(JsonPath.<String>read(menu, "$.categories[0].hours")).contains("–");
    var refused = guestPut("/rounds/" + UUID.randomUUID(), newPhone(), lines(line(pho, 1)));
    assertThat(refusal(refused)).isEqualTo("409 ITEMS_UNAVAILABLE");
    assertThat(body(refused)).contains("Phở chỉ bán ");

    ok(put(decision(waiting)), waiter, APPROVE); // khách gọi lúc còn giờ
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), phone, lines(line(pho, 1)))))
        .as("bàn đã nhận cũng không gọi được")
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    ok(put(inStore("/takeaways/" + UUID.randomUUID())), waiter, lines(line(pho, 1)));

    serve("null", 1);
    assertThat(state(send(phone, UUID.randomUUID(), line(pho, 1)))).isEqualTo("ACCEPTED");
  }

  /** AC16 của docs/specs/CHN-0. */
  @Test
  void guestsDoNotSeeWhatThisStoreDoesNotSell() throws Exception {
    var here = "{\"itemIds\": [\"%s\"], \"channels\": [\"DIRECT\"], \"listed\": %b}";
    ok(put(inStore("/menu/channel-listings")), shop.owner(), here.formatted(pho, false));
    assertThat(ok(guestGet("/menu", phone))).doesNotContain("Phở");
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), phone, lines(line(pho, 1)))))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    ok(put(inStore("/menu/channel-listings")), shop.owner(), here.formatted(pho, true));
    assertThat(ok(guestGet("/menu", phone))).contains("Phở");
  }

  /** AC20 của docs/specs/CHN-0. */
  @Test
  void staffSellWhatGuestsAreNotShown() throws Exception {
    var listing = "{\"itemIds\": [\"%s\"], \"channels\": [\"QR\"], \"listed\": %b}";
    ok(put(inStore("/menu/channel-listings")), shop.owner(), listing.formatted(pho, false));
    assertThat(ok(guestGet("/menu", phone))).doesNotContain("Phở");
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), phone, lines(line(pho, 1)))))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    var takeaway = inStore("/takeaways/" + UUID.randomUUID());
    var byStaff = lines(line(pho, 1));
    assertThat(
            refusal(
                put(takeaway), shop.owner(), byStaff.replaceFirst("\\{", "{\"channel\": \"QR\", ")))
        .isEqualTo("400 QR_ONLY");
    ok(put(takeaway), shop.owner(), byStaff);
    assertThat(
            refusal(
                put("/api/v1/menu/items/" + pho + "/channel-prices/QR"),
                shop.owner(),
                "{\"price\": 1000}"))
        .isEqualTo("400 NOT_A_CHANNEL");
    ok(put(inStore("/menu/channel-listings")), shop.owner(), listing.formatted(pho, true));
    assertThat(ok(guestGet("/menu", phone))).contains("Phở");
  }

  /** AC21 của docs/specs/CHN-0. */
  @Test
  void guestsSeeOnlyTheOptionsMeantForThem() throws Exception {
    var group = UUID.randomUUID();
    var plain = UUID.randomUUID();
    var strong = UUID.randomUUID();
    var direct = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + group),
        shop.owner(),
        """
        {"name": "Kiểu pha", "minSelect": 1, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Pha thường", "price": 0},
                     {"id": "%s", "name": "Pha rượu", "price": 9000, "notSoldOn": ["QR"]},
                     {"id": "%s", "name": "Pha bán web", "price": 0, "notSoldOn": ["DIRECT"]}]}\
        """
            .formatted(plain, strong, direct));
    var coffee = addItem("Cà phê", 20_000, group);
    assertThat(ok(guestGet("/menu", phone)))
        .contains("Pha thường")
        .doesNotContain("Pha rượu", "Pha bán web");
    var asked = "{\"itemId\": \"%s\", \"optionIds\": [\"%s\"], \"quantity\": 1}";
    assertThat(
            refusal(
                guestPut(
                    "/rounds/" + UUID.randomUUID(), phone, lines(asked.formatted(coffee, strong)))))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    ok(
        put(inStore("/takeaways/" + UUID.randomUUID())),
        shop.owner(),
        lines(asked.formatted(coffee, strong)));

    // Thứ duy nhất khách chọn được vừa hết: món hiện là hết, dù nhân viên vẫn bán được.
    ok(put(inStore("/menu/options/" + plain + "/sold-out")), shop.owner(), "{\"soldOut\": true}");
    var item = "$.categories[*].items[?(@.id == '" + coffee + "')].soldOut";
    assertThat(JsonPath.<List<Boolean>>read(ok(guestGet("/menu", phone)), item))
        .containsExactly(true);
    assertThat(JsonPath.<List<Boolean>>read(read(inStore("/menu"), shop.owner()), item))
        .containsExactly(false);
  }

  /** AC4 của docs/specs/CAT-10. */
  @Test
  void guestsPayTheOrdinaryPriceHoweverManyTheyOrder() throws Exception {
    var water = UUID.randomUUID();
    var category = JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.categories[0].id");
    ok(
        put("/api/v1/menu/items/" + water),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Nước suối", "price": 10000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "chai", "barcodes": [],
           "tiers": [{"from": 12, "price": 9000}]}}\
        """
            .formatted(category));
    var byStaff =
        ok(put(inStore("/takeaways/" + UUID.randomUUID())), shop.owner(), lines(line(water, 12)));
    assertThat(byStaff).contains("108000");
    confirm(phone);
    send(phone, UUID.randomUUID(), line(water, 12));
    assertThat(ok(guestGet("/table", phone))).contains("120000").doesNotContain("108000");
  }

  /** AC10 của docs/specs/CAT-12. */
  @Test
  void guestsCannotOrderWhatMustBeWeighed() throws Exception {
    var crab = addItem("Cua hấp", 480_000);
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("UPDATE menu_item SET measure = 'KILOGRAM' WHERE id = :id")
                .param("id", crab)
                .update());
    assertThat(ok(guestGet("/menu", phone))).doesNotContain("Cua hấp").contains("Phở");
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), phone, lines(line(crab, 1)))))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  /** AC7, AC8 của docs/specs/CAT-8. */
  @Test
  void theGuestPaysThePriceSeenWhenOrdering() throws Exception {
    happyHour(true);
    var menu = ok(guestGet("/menu", phone));
    assertThat(number(menu, "$.categories[0].items[0].price")).isEqualTo(40_000);
    assertThat(number(menu, "$.categories[0].items[0].usualPrice")).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(menu, "$.categories[0].items[0].schedule"))
        .isEqualTo("Giờ vàng");
    var round = UUID.randomUUID();
    ok(guestPut("/rounds/" + round, phone, withTotal(80_000)));

    happyHour(false);
    var late = UUID.randomUUID();
    var stale = guestPut("/rounds/" + late, newPhone(), withTotal(80_000));
    assertThat(refusal(stale)).isEqualTo("409 TOTAL_CHANGED");
    ok(put(decision(round)), waiter, APPROVE);
    assertThat(number(see(phone), "$.order.total")).as("giá lúc bấm gửi").isEqualTo(80_000);

    assertThat(refusal(guestPut("/rounds/" + late, phone, withTotal(80_000))))
        .isEqualTo("409 TOTAL_CHANGED");
    assertThat(number(see(phone), "$.order.total")).as("không món nào vào bếp").isEqualTo(80_000);
    ok(guestPut("/rounds/" + late, phone, withTotal(100_000)));
    assertThat(number(see(phone), "$.order.total")).isEqualTo(180_000);
  }

  private String withTotal(long total) {
    return lines(line(pho, 2)).replaceFirst("\\}$", ", \"total\": " + total + "}");
  }

  private void happyHour(boolean on) throws Exception {
    ok(
        put("/api/v1/menu/price-schedules/6e1c1c9e-0c1b-4a55-9d3b-5f0f6d2f7a11"),
        shop.owner(),
        """
        {"name": "Giờ vàng", "percent": -20, "categoryIds": [], "days": [1, 2, 3, 4, 5, 6, 7],
         "online": false, "active": %s, "version": 0}\
        """
            .formatted(on));
  }

  private void serve(String hours, int version) throws Exception {
    var category = one("select id from menu_category");
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Món\", \"position\": 0, \"active\": true, \"hours\": %s, \"version\": %d}"
            .formatted(hours, version));
  }

  @Test
  void firstRoundWaitsForStaffWhoseApprovalOpensTheTable() throws Exception {
    var seen = see(phone);
    assertThat(JsonPath.<Boolean>read(seen, "$.open")).isFalse();
    assertThat(JsonPath.<String>read(seen, "$.tableName")).isEqualTo("Bàn 1");
    assertThat(JsonPath.<String>read(seen, "$.storeName")).isEqualTo("Quán, CH");

    var round = UUID.randomUUID();
    var sent = send(phone, round, line(pho, 2).replace("}", ", \"price\": 1, \"amount\": 1}"));
    assertThat(JsonPath.<String>read(sent, "$.latestRound.state")).isEqualTo("WAITING");
    assertThat(read(inStore("/kitchen"), kitchen)).isEqualTo("[]");
    assertThat(sessions()).isZero();

    var waiting = read(inStore("/guest-requests"), waiter);
    assertThat(JsonPath.<String>read(waiting, "$.rounds[0].tableName")).isEqualTo("Bàn 1");
    assertThat(number(waiting, "$.rounds[0].total")).isEqualTo(100_000);

    ok(put(decision(round)), waiter, APPROVE);
    assertThat(JsonPath.<String>read(read(inStore("/kitchen"), kitchen), "$[0].orderLabel"))
        .isEqualTo("Bàn 1");
    var after = see(phone);
    assertThat(JsonPath.<Boolean>read(after, "$.confirmed")).isTrue();
    assertThat(number(after, "$.order.total")).isEqualTo(100_000);
    assertThat(JsonPath.<String>read(after, "$.latestRound.state")).isEqualTo("ACCEPTED");
    assertThat(read(inStore("/guest-requests"), waiter)).contains("\"rounds\":[]");
    assertThat(senderOf(round)).isEqualTo(waiter);
  }

  @Test
  void confirmedPhoneOrdersDirectlyAndOthersStillWait() throws Exception {
    confirm(phone);
    var direct = UUID.randomUUID();
    assertThat(number(send(phone, direct, line(pho, 1)), "$.order.total")).isEqualTo(100_000);
    assertThat(senderOf(direct)).isNull();
    assertThat(number(read(inStore("/kitchen"), kitchen), "$.length()")).isEqualTo(2);

    var friend = newPhone();
    var seen = send(friend, UUID.randomUUID(), line(pho, 1));
    assertThat(JsonPath.<String>read(seen, "$.latestRound.state")).isEqualTo("WAITING");
    assertThat(JsonPath.<Boolean>read(seen, "$.confirmed")).isFalse();
    assertThat(JsonPath.<Object>read(seen, "$.order")).isNull();
    assertThat(number(see(phone), "$.order.lines.length()")).isEqualTo(2);
  }

  @Test
  void unusualRoundsWaitInsteadOfBeingRefused() throws Exception {
    confirm(phone);
    var gold = addItem("Tôm hùm", 600_000);
    assertWaits(line(pho, 6), line(pho, 5)); // cộng lại là 11 phần của một món
    assertWaits(line(gold, 2));
    assertThat(state(send(phone, UUID.randomUUID(), line(pho, 10)))).isEqualTo("ACCEPTED");
    for (int i = 0; i < 4; i++) {
      assertThat(state(send(phone, UUID.randomUUID(), line(pho, 1)))).isEqualTo("ACCEPTED");
    }
    assertWaits(line(pho, 1)); // lượt thứ sáu trong mười phút
    assertThat(status(guestPut("/rounds/" + UUID.randomUUID(), phone, "{\"lines\": []}")))
        .isEqualTo(400);
    assertThat(status(guestPut("/rounds/" + UUID.randomUUID(), phone, lines(line(pho, 100)))))
        .isEqualTo(400);
  }

  @Test
  void afterTheBillIsPrintedRoundsWait() throws Exception {
    confirm(phone);
    ok(put(newPrint()), waiter, printing("BILL", order()));
    assertWaits(line(pho, 1));
  }

  @Test
  void onePhoneAndOneTableCanOnlyKeepSoManyRoundsWaiting() throws Exception {
    send(phone, UUID.randomUUID(), line(pho, 1));
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), phone, lines(line(pho, 1)))))
        .isEqualTo("409 ROUND_WAITING");
    for (int i = 0; i < 4; i++) {
      send(newPhone(), UUID.randomUUID(), line(pho, 1));
    }
    var sixth = newPhone();
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), sixth, lines(line(pho, 1)))))
        .isEqualTo("409 TABLE_BUSY");
    age("31 minutes");
    assertThat(read(inStore("/guest-requests"), waiter)).contains("\"rounds\":[]");
    send(sixth, UUID.randomUUID(), line(pho, 1));
  }

  @Test
  void resendingIsHarmlessButReusingAnIdIsRefused() throws Exception {
    var round = UUID.randomUUID();
    send(phone, round, line(pho, 1));
    send(phone, round, line(pho, 1));
    var path = "/rounds/" + round;
    assertThat(refusal(guestPut(path, phone, lines(line(pho, 2))))).isEqualTo("409 ROUND_REUSED");
    assertThat(refusal(guestPut(path, newPhone(), lines(line(pho, 1)))))
        .isEqualTo("409 ROUND_REUSED");
    ok(put(decision(round)), waiter, APPROVE);
    assertThat(number(send(phone, round, line(pho, 1)), "$.order.total")).isEqualTo(50_000);

    var direct = UUID.randomUUID();
    send(phone, direct, line(pho, 1));
    assertThat(number(send(phone, direct, line(pho, 1)), "$.order.total")).isEqualTo(100_000);
  }

  @Test
  void twoCopiesArrivingTogetherBecomeOneRound() throws Exception {
    var first = UUID.randomUUID();
    assertThat(together("dining_table", table, first)).containsExactly(200, 200);
    assertThat(inTenant(shop.id(), () -> count("guest_round"))).isEqualTo(1);
    ok(put(decision(first)), waiter, APPROVE);
    assertThat(together("table_session", session(), UUID.randomUUID())).containsExactly(200, 200);
    assertThat(number(see(phone), "$.order.total")).isEqualTo(100_000);
  }

  @Test
  void twoStaffApprovingTogetherSendTheFoodOnce() throws Exception {
    var round = UUID.randomUUID();
    send(phone, round, line(pho, 1));
    var other = member("CASHIER", shop.store1());
    assertThat(
            overlap(
                "dining_table",
                table,
                () -> status(put(decision(round)), waiter, APPROVE),
                () -> status(put(decision(round)), other, APPROVE)))
        .containsExactly(204, 204);
    assertThat(sessions()).isEqualTo(1);
    assertThat(number(see(phone), "$.order.lines.length()")).isEqualTo(1);
    assertThat(refusal(put(decision(round)), other, REJECT)).isEqualTo("409 ALREADY_DECIDED");
  }

  @Test
  void rejectedPhoneMayTryAgainAndStillWaits() throws Exception {
    var round = UUID.randomUUID();
    send(phone, round, line(pho, 1));
    ok(put(decision(round)), waiter, REJECT);
    ok(put(decision(round)), waiter, REJECT);
    assertThat(state(see(phone))).isEqualTo("REJECTED");
    assertThat(sessions()).isZero();
    assertThat(state(send(phone, UUID.randomUUID(), line(pho, 1)))).isEqualTo("WAITING");
  }

  @Test
  void closingTheTableEndsEveryPhoneAndEveryWaitingRound() throws Exception {
    confirm(phone);
    var late = newPhone();
    var waiting = UUID.randomUUID();
    send(late, waiting, line(pho, 1));
    ok(guestPut("/calls/BILL", phone, null));
    closeEmptied();

    var seen = see(phone);
    assertThat(JsonPath.<Boolean>read(seen, "$.confirmed")).isFalse();
    assertThat(JsonPath.<Object>read(seen, "$.order")).isNull();
    assertThat(state(see(late))).isEqualTo("EXPIRED");
    assertThat(refusal(put(decision(waiting)), waiter, APPROVE)).isEqualTo("409 ROUND_EXPIRED");
    assertThat(read(inStore("/guest-requests"), waiter)).contains("\"calls\":[]", "\"rounds\":[]");

    // Khách sau ngồi vào cùng bàn: điện thoại cũ không gọi thẳng được vào bàn của họ.
    openByStaff(table);
    assertThat(state(send(phone, UUID.randomUUID(), line(pho, 1)))).isEqualTo("WAITING");
    assertThat(JsonPath.<Object>read(see(phone), "$.order")).isNull();
  }

  @Test
  void roundSentBeforeStaffOpenedTheTableJoinsThatSession() throws Exception {
    var round = UUID.randomUUID();
    send(phone, round, line(pho, 1));
    var session = openByStaff(table);
    ok(put(decision(round)), waiter, APPROVE);
    assertThat(session()).isEqualTo(session);
    assertThat(sessions()).isEqualTo(1);
    assertThat(number(see(phone), "$.order.total")).isEqualTo(50_000);
  }

  @Test
  void confirmedPhoneFollowsItsGroupToAnotherTable() throws Exception {
    confirm(phone);
    var next = addTable("Bàn 2");
    ok(
        put(inStore("/sessions/" + session() + "/table")),
        waiter,
        "{\"tableId\": \"" + next + "\"}");
    var sent = send(phone, UUID.randomUUID(), line(pho, 1));
    assertThat(JsonPath.<String>read(sent, "$.tableName")).isEqualTo("Bàn 2");
    assertThat(number(sent, "$.order.total")).isEqualTo(100_000);
    ok(guestPut("/calls/STAFF", phone, null));
    assertThat(
            JsonPath.<String>read(read(inStore("/guest-requests"), waiter), "$.calls[0].tableName"))
        .isEqualTo("Bàn 2");

    // Nhóm mới ngồi vào bàn cũ không thấy gì của nhóm trước.
    var newcomer = see(newPhone());
    assertThat(JsonPath.<String>read(newcomer, "$.tableName")).isEqualTo("Bàn 1");
    assertThat(JsonPath.<Boolean>read(newcomer, "$.open")).isFalse();
  }

  @Test
  void replacingACodeKillsTheOldOneAndRepeatingIsHarmless() throws Exception {
    confirm(phone);
    var old = code;
    var fresh = newCode(table, old);
    assertThat(fresh).isNotEqualTo(old);
    assertThat(newCode(table, old)).isEqualTo(fresh);
    assertThat(refusal(guestGet("/table", phone))).isEqualTo("404 TABLE_CODE_INVALID");
    code = fresh;
    see(phone);
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'TABLE_QR_CHANGED'")))
        .isEqualTo(2);
    assertThat(
            inTenant(
                shop.id(), () -> count("audit_log where payload::text like '%" + fresh + "%'")))
        .isZero();
  }

  @Test
  void everyBadCodeGetsTheSameAnswer() throws Exception {
    var good = guest(get("/api/v1/public/table"), phone);
    assertThat(good.getStatus()).isEqualTo(200);
    var answers =
        List.of(
            with("", phone),
            with("khong-phai-ma", phone),
            with(new PublicCode(shop.id(), PublicCode.newSecret()).text(), phone),
            with(new PublicCode(UUID.randomUUID(), PublicCode.newSecret()).text(), phone),
            with(code, "ngan"),
            offTable(),
            suspended());
    for (var answer : answers) {
      assertThat(answer.getStatus()).isEqualTo(404);
      assertThat(JsonPath.<String>read(body(answer), "$.code")).isEqualTo("TABLE_CODE_INVALID");
      assertThat(JsonPath.<String>read(body(answer), "$.detail"))
          .isEqualTo(JsonPath.<String>read(body(answers.getFirst()), "$.detail"));
    }
    assertThat(mvc.perform(get("/api/v1/public/table")).andReturn().getResponse().getStatus())
        .isEqualTo(404);
  }

  @Test
  void itemSoldOutWhileWaitingIsNamedToStaff() throws Exception {
    var round = UUID.randomUUID();
    send(phone, round, line(pho, 1));
    ok(put(inStore("/menu/items/" + pho + "/sold-out")), kitchen, "{\"soldOut\": true}");
    var refused = call(put(decision(round)), waiter, APPROVE);
    assertThat(refused.getStatus()).isEqualTo(409);
    assertThat(body(refused)).contains("Phở đã hết");
    assertThat(sessions()).isZero(); // không mở bàn dở dang
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), newPhone(), lines(line(pho, 1)))))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  @Test
  void theCodeOpensNothingBeyondItsTable() throws Exception {
    ok(put(inStore("/menu/items/" + pho + "/price")), shop.owner(), "{\"price\": 70000}");
    var menu = body(guest(get("/api/v1/public/menu"), phone));
    assertThat(menu).contains("70000").doesNotContain("50000", "sharedPrice", "hasStorePrice");
    confirm(phone);
    assertThat(see(phone)).doesNotContain(waiter.toString(), "actor", "createdBy", "billPrints");
    for (var path : List.of("/floor", "/menu", "/tables", "/guest-requests", "/table-codes")) {
      assertThat(guest(get(inStore(path)), phone).getStatus()).as(path).isEqualTo(401);
    }
    assertThatThrownBy(
            () -> inTenant(shop.id(), () -> jdbc.sql("delete from guest_round").update()))
        .hasStackTraceContaining("permission denied");
    assertThatThrownBy(
            () -> inTenant(shop.id(), () -> jdbc.sql("update guest_round set total = 1").update()))
        .hasStackTraceContaining("permission denied");
  }

  @Test
  void callsNeedAnOpenTableAndAreNotDuplicated() throws Exception {
    assertThat(refusal(guestPut("/calls/STAFF", phone, null))).isEqualTo("409 TABLE_NOT_OPEN");
    assertThat(status(guestPut("/calls/PIZZA", phone, null))).isEqualTo(400);
    openByStaff(table);
    ok(guestPut("/calls/STAFF", phone, null));
    ok(guestPut("/calls/STAFF", newPhone(), null));
    ok(guestPut("/calls/BILL", phone, null));
    var waiting = read(inStore("/guest-requests"), waiter);
    assertThat(number(waiting, "$.calls.length()")).isEqualTo(2);
    var call = JsonPath.<String>read(waiting, "$.calls[0].id");
    ok(put(inStore("/table-calls/" + call + "/done")), waiter, null);
    ok(put(inStore("/table-calls/" + call + "/done")), waiter, null);
    assertThat(JsonPath.<List<String>>read(see(phone), "$.calls")).containsExactly("BILL");
    ok(guestPut("/calls/STAFF", phone, null));
    assertThat(number(read(inStore("/guest-requests"), waiter), "$.calls.length()")).isEqualTo(2);
  }

  @Test
  void onlyTheRightStaffOfThisStoreDecide() throws Exception {
    var round = UUID.randomUUID();
    send(phone, round, line(pho, 1));
    openByStaff(table);
    ok(guestPut("/calls/STAFF", phone, null));
    var call = JsonPath.<String>read(read(inStore("/guest-requests"), waiter), "$.calls[0].id");
    for (var person : List.of(kitchen, member("WAREHOUSE", shop.store1()))) {
      assertThat(status(get(inStore("/guest-requests")), person, null)).isEqualTo(403);
      assertThat(status(put(decision(round)), person, APPROVE)).isEqualTo(403);
      assertThat(status(put(inStore("/table-calls/" + call + "/done")), person, null))
          .isEqualTo(403);
    }
    assertThat(status(get(inStore("/table-codes")), waiter, null)).isEqualTo(403);
    assertThat(status(put(inStore("/tables/" + table + "/qr-code")), waiter, "{}")).isEqualTo(403);

    assertHidden("/api/v1/stores/" + shop.store2(), shop.owner(), round, call);
    var branch = "/api/v1/stores/" + shop.store1();
    assertHidden(branch, member("MANAGER", shop.store2()), round, call);
    shop = openShop();
    assertHidden(branch, shop.owner(), round, call);
    assertHidden("/api/v1/stores/" + shop.store1(), shop.owner(), round, call);
    assertThat(inTenant(shop.id(), () -> count("guest_round"))).isZero();
    assertThat(inTenant(shop.id(), () -> count("table_call"))).isZero();
  }

  @Test
  void waitingListDoesNotQueryPerRow() throws Exception {
    send(phone, UUID.randomUUID(), line(pho, 1));
    openByStaff(table);
    ok(guestPut("/calls/STAFF", phone, null));
    long one = statementsFor(() -> read(inStore("/guest-requests"), waiter));
    for (int i = 10; i < 20; i++) {
      var another = addTable("Bàn " + i);
      code = newCode(another, null);
      send(phone, UUID.randomUUID(), line(pho, 1));
      openByStaff(another);
      ok(guestPut("/calls/STAFF", phone, null));
    }
    assertThat(statementsFor(() -> read(inStore("/guest-requests"), waiter))).isEqualTo(one);
  }

  // Trợ giúp ----------------------------------------------------------------

  private static String newPhone() {
    return UUID.randomUUID().toString();
  }

  private void assertWaits(String... wanted) throws Exception {
    var round = UUID.randomUUID();
    assertThat(state(send(phone, round, wanted))).isEqualTo("WAITING");
    ok(put(decision(round)), waiter, REJECT);
  }

  private void assertHidden(String store, UUID person, UUID round, String call) throws Exception {
    assertThat(status(put(store + "/guest-rounds/" + round + "/decision"), person, APPROVE))
        .isEqualTo(404);
    assertThat(status(put(store + "/table-calls/" + call + "/done"), person, null)).isEqualTo(404);
    assertThat(status(put(store + "/tables/" + table + "/qr-code"), person, "{}")).isEqualTo(404);
  }

  private List<Integer> together(String lockedTable, UUID lockedId, UUID round) throws Exception {
    var path = "/rounds/" + round;
    var json = lines(line(pho, 1));
    return overlap(
        lockedTable,
        lockedId,
        () -> status(guestPut(path, phone, json)),
        () -> status(guestPut(path, phone, json)));
  }

  private void confirm(String who) throws Exception {
    var round = UUID.randomUUID();
    send(who, round, line(pho, 1));
    ok(put(decision(round)), waiter, APPROVE);
  }

  private UUID openByStaff(UUID where) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/sessions/" + id)), waiter, "{\"tableId\": \"" + where + "\"}");
    return id;
  }

  /** Hủy hết món rồi đóng, khỏi phải thu tiền. */
  private void closeEmptied() throws Exception {
    var session = session();
    var lines =
        JsonPath.<List<String>>read(
            read(inStore("/orders/" + order()), waiter), "$.lines[?(@.status=='SENT')].id");
    for (var line : lines) {
      var request = UUID.randomUUID();
      ok(
          put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
          waiter,
          "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
      ok(put(inStore("/cancel-requests/" + request + "/decision")), kitchen, APPROVE);
    }
    ok(put(inStore("/sessions/" + session + "/closed")), waiter, null);
  }

  private UUID session() {
    return one("select id from table_session where closed_at is null");
  }

  private UUID order() {
    return one("select order_id from table_session where closed_at is null");
  }

  private UUID senderOf(UUID round) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select created_by from order_round where id = ?")
                .param(round)
                .query((row, i) -> Optional.ofNullable(row.getObject(1, UUID.class)))
                .single()
                .orElse(null));
  }

  private UUID one(String sql) {
    return inTenant(shop.id(), () -> jdbc.sql(sql).query(UUID.class).single());
  }

  private long sessions() {
    return inTenant(shop.id(), () -> count("table_session"));
  }

  /** Lùi giờ gửi bằng role sở hữu schema; role ứng dụng không được sửa cột này. */
  private void age(String interval) throws Exception {
    DB.execInContainer(
        "psql",
        "-U",
        DB.getUsername(),
        "-d",
        "omnistock",
        "-c",
        "update guest_round set created_at = created_at - interval '"
            + interval
            + "' where tenant_id = '"
            + shop.id()
            + "'");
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

  private String newCode(UUID where, String replaces) throws Exception {
    var body =
        ok(
            put(inStore("/tables/" + where + "/qr-code")),
            shop.owner(),
            replaces == null ? "{}" : "{\"replaces\": \"" + replaces + "\"}");
    return JsonPath.read(body, "$.code");
  }

  private MockHttpServletResponse offTable() throws Exception {
    var off = addTable("Bàn bỏ");
    var dead = newCode(off, null);
    inTenant(
        shop.id(),
        () -> jdbc.sql("update dining_table set active = false where id = ?").param(off).update());
    return with(dead, phone);
  }

  private MockHttpServletResponse suspended() throws Exception {
    DB.execInContainer(
        "psql",
        "-U",
        DB.getUsername(),
        "-d",
        "omnistock",
        "-c",
        "update tenant set status = 'SUSPENDED' where id = '" + shop.id() + "'");
    return with(code, phone);
  }

  private String decision(UUID round) {
    return inStore("/guest-rounds/" + round + "/decision");
  }

  private String see(String who) throws Exception {
    return ok(guestGet("/table", who));
  }

  private String send(String who, UUID round, String... wanted) throws Exception {
    return ok(guestPut("/rounds/" + round, who, lines(wanted)));
  }

  private static String state(String table) {
    return JsonPath.read(table, "$.latestRound.state");
  }

  private MockHttpServletResponse guestGet(String path, String who) throws Exception {
    return guest(get("/api/v1/public" + path), who);
  }

  private MockHttpServletResponse guestPut(String path, String who, String json) throws Exception {
    var request = put("/api/v1/public" + path);
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return guest(request, who);
  }

  private MockHttpServletResponse guest(MockHttpServletRequestBuilder request, String who)
      throws Exception {
    return mvc.perform(request.header("X-Table-Code", code).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private MockHttpServletResponse with(String anyCode, String who) throws Exception {
    return mvc.perform(
            get("/api/v1/public/table").header("X-Table-Code", anyCode).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private static String body(MockHttpServletResponse response) throws Exception {
    return response.getContentAsString(StandardCharsets.UTF_8);
  }

  private static String ok(MockHttpServletResponse response) throws Exception {
    assertThat(response.getStatus()).as(body(response)).isEqualTo(200);
    return body(response);
  }

  private static int status(MockHttpServletResponse response) {
    return response.getStatus();
  }

  private static String refusal(MockHttpServletResponse response) throws Exception {
    return response.getStatus() + " " + JsonPath.<String>read(body(response), "$.code");
  }

  private static String lines(String... wanted) {
    return "{\"lines\": [" + String.join(",", wanted) + "]}";
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}".formatted(item, quantity);
  }

  @Test
  void theShopMayAskStaffToSeeEveryRoundOrTakeNoneByPhone() throws Exception {
    confirm(phone);
    setting("QR_DIRECT", 0);
    var waiting = UUID.randomUUID();
    send(phone, waiting, line(pho, 1));
    assertThat(JsonPath.<String>read(see(phone), "$.latestRound.state")).isEqualTo("WAITING");
    assertThat(JsonPath.<Boolean>read(see(phone), "$.ordering")).isTrue();
    assertThat(JsonPath.<Boolean>read(see(phone), "$.direct")).isFalse();

    setting("QR_ORDER", 0);
    assertThat(JsonPath.<Boolean>read(see(phone), "$.ordering")).isFalse();
    assertThat(refusal(guestPut("/rounds/" + UUID.randomUUID(), newPhone(), lines(line(pho, 1)))))
        .isEqualTo("409 QR_ORDER_OFF");
  }
}
