package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.assertj.core.api.SoftAssertions;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.TestPropertySource;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;

/**
 * Tắt một việc là đóng đúng các đường của việc đó (docs/specs/TEN-11, AC14, AC15). Thêm đường ghi
 * mới thì phải khai ở đây nó thuộc quyền nào, nếu không {@link #everyWritingPathIsDeclared} đỏ.
 */
@TestPropertySource(properties = "springdoc.api-docs.enabled=true")
class RightDoorsIT extends ShopIT {
  /**
   * {@code QUYỀN/VIỆC}: quyền có ở nhiều việc gốc nhưng đường này chỉ một việc dùng được. Mỗi
   * {@code {…}} trên đường dẫn và mỗi {@code $id} là một mã không có thật.
   */
  private static final String DOORS =
      """
      TABLE PUT /stores/{storeId}/sessions/{id} {"tableId": $id}
      TABLE PUT /stores/{storeId}/sessions/{id}/bills/{orderId}/closed
      TABLE PUT /stores/{storeId}/sessions/{id}/clocks/{clockId}/resumed
      TABLE PUT /stores/{storeId}/sessions/{id}/clocks/{clockId}/stopped
      TABLE PUT /stores/{storeId}/sessions/{id}/closed
      TABLE PUT /stores/{storeId}/sessions/{id}/guests {"guests": 2}
      TABLE PUT /stores/{storeId}/sessions/{id}/separated {"orderId": $id}
      TABLE PUT /stores/{storeId}/sessions/{id}/table {"tableId": $id}
      TABLE PUT /stores/{storeId}/sessions/{id}/tables/{tableId} {"oneBill": true}
      ORDER PUT /stores/{storeId}/orders/{id}/rounds/{roundId} {"lines": [$dish]}
      ORDER PUT /stores/{storeId}/orders/{id}/buffet-sales/{saleId} {"planId": $id, "tickets": [{"itemId": $id, "quantity": 1}], "guests": 1}
      ORDER PUT /stores/{storeId}/orders/{id}/buffet-changes/{changeId} {"planId": $id, "tickets": [{"itemId": $id, "quantity": 1}]}
      BUFFET_EXTEND PUT /stores/{storeId}/orders/{id}/buffet-extensions/{extensionId} {"minutes": 30, "reason": "Bếp chậm"}
      ORDER PUT /stores/{storeId}/takeaways/{id} {"lines": [$dish]}
      ORDER PUT /stores/{storeId}/takeaways/{id}/handed-over
      ORDER PUT /stores/{storeId}/deliveries/{id}/handed-over
      COUNTER PUT /stores/{storeId}/counter-sales/{id} {"lines": [$dish]}
      COUNTER PUT /stores/{storeId}/counter-sales/{id}/handed-over
      BILL PUT /stores/{storeId}/prints/{id} {"kind": "BILL", "documentId": $id}
      BILL PUT /stores/{storeId}/orders/{id}/moves/{moveId} {"lines": [{"lineId": $id, "quantity": 1}]}
      SERVED PUT /stores/{storeId}/order-lines/{id}/status {"status": "SERVED"}
      SERVED PUT /stores/{storeId}/orders/{id}/line-statuses {"lineIds": [$id], "status": "SERVED"}
      COOK PUT /stores/{storeId}/order-lines/{id}/status {"status": "PREPARING"}
      COOK PUT /stores/{storeId}/orders/{id}/line-statuses {"lineIds": [$id], "status": "READY"}
      COOK PUT /stores/{storeId}/order-lines/{id}/ready-undo {"readyAt": $now}
      GUEST_ROUND PUT /stores/{storeId}/guest-rounds/{id}/decision {"approve": true}
      GUEST_ROUND PUT /stores/{storeId}/table-calls/{id}/done
      WEB_ORDER PUT /stores/{storeId}/web-orders/{id}/accepted
      WEB_ORDER PUT /stores/{storeId}/web-orders/{id}/started
      WEB_ORDER PUT /stores/{storeId}/web-orders/{id}/rejected {"reason": "Hết hàng"}
      WEB_ORDER PUT /stores/{storeId}/web-orders/{id}/dispatched {"driverId": $id}
      WEB_ORDER GET /stores/{storeId}/web-orders/deliverers
      DELIVERED PUT /stores/{storeId}/web-orders/{id}/delivered
      DELIVERED PUT /stores/{storeId}/web-orders/{id}/returned {"reason": "Khách đi vắng"}
      SEAT PUT /stores/{storeId}/bookings/{id}/seated {"tableId": $id}
      BOOKING PUT /stores/{storeId}/bookings/{id} {"guestName": "Lan", "guests": 2, "startsAt": $soon, "minutes": 90}
      BOOKING PUT /stores/{storeId}/bookings/{id}/ended {}
      APPOINTMENT PUT /stores/{storeId}/appointments/{id} {"guestName": "Lan", "startsAt": $soon, "minutes": 60, "serviceIds": []}
      APPOINTMENT PUT /stores/{storeId}/appointments/{id}/arrived
      APPOINTMENT PUT /stores/{storeId}/appointments/{id}/ended {}
      QUOTE PUT /stores/{storeId}/quotes/{id} {"title": "Báo giá", "validUntil": $today, "lines": [{"itemId": $id, "quantity": 1}]}
      QUOTE PUT /stores/{storeId}/quotes/{id}/closed
      QUOTE/MANAGER PUT /stores/{storeId}/quotes/{id}/valid-until {"validUntil": $today}
      QUOTE GET /stores/{storeId}/quotes
      CANCEL_ASK PUT /stores/{storeId}/order-lines/{id}/cancel-requests/{requestId} {"quantity": 1, "reason": "WRONG_ORDER"}
      CANCEL_ASK PUT /stores/{storeId}/cancel-requests/{id}/applied
      CANCEL_DECIDE PUT /stores/{storeId}/cancel-requests/{id}/decision {"approve": true}
      CLOCK PUT /stores/{storeId}/sessions/{id}/clocks/{clockId}/ended {"endedAt": $now, "reason": "Quên bấm"}
      SHIFT PUT /stores/{storeId}/shifts/{id} {"drawerId": $id, "openingCash": 0}
      SHIFT PUT /stores/{storeId}/orders/{orderId}/payments/{id} {"amount": 1000, "tendered": 1000}
      SHIFT PUT /stores/{storeId}/orders/{orderId}/channel-payments/{id} {"amount": 1000}
      SHIFT PUT /stores/{storeId}/orders/{orderId}/courier-payments/{id} {"courierId": $id, "amount": 1000}
      SHIFT PUT /stores/{storeId}/orders/{orderId}/member {"customerId": $id}
      SHIFT PUT /stores/{storeId}/orders/{orderId}/points/{id} {"points": 1000, "phone": "0900000000"}
      SHIFT PUT /stores/{storeId}/orders/{orderId}/vouchers/{id} {"code": "GIAM10"}
      DAY GET /stores/{storeId}/days/$day
      DISCOUNT PUT /stores/{storeId}/orders/{id}/discounts/{discountId} {"percent": 1, "reason": "APOLOGY"}
      DISCOUNT PUT /stores/{storeId}/order-lines/{id}/gifts/{discountId} {"quantity": 1, "reason": "APOLOGY"}
      DISCOUNT PUT /stores/{storeId}/discounts/{id}/removed
      DISCOUNT_DECIDE PUT /stores/{storeId}/discounts/{id}/decision {"approve": true}
      SURCHARGE PUT /stores/{storeId}/orders/{id}/surcharge-waived {"reason": "Khách quen"}
      RETURN PUT /stores/{storeId}/payments/{paymentId}/refunds/{id} {"amount": 1000, "reason": "Món nguội"}
      RETURN PUT /stores/{storeId}/orders/{orderId}/returns/{id} {"lines": [{"lineId": $id, "quantity": 1, "condition": "RESELLABLE"}], "reason": "CHANGED_MIND", "amount": 1000, "exchange": []}
      CASH_MOVE PUT /stores/{storeId}/shifts/{shiftId}/movements/{id} {"kind": "PAY_OUT", "amount": 1000, "reason": "Mua đá"}
      MONEY_DECIDE PUT /stores/{storeId}/refunds/{id}/decision {"approve": true}
      MONEY_DECIDE PUT /stores/{storeId}/returns/{id}/decision {"approve": true}
      MONEY_DECIDE PUT /stores/{storeId}/cash-movements/{id}/decision {"approve": true}
      CREDIT PUT /stores/{storeId}/orders/{orderId}/credits/{id} {"customerId": $id, "amount": 1000}
      DEBT PUT /stores/{storeId}/shifts/{shiftId}/debt-payments/{id} {"customerId": $id, "amount": 1000}
      DEPOSIT PUT /stores/{storeId}/deposits/{id} {"guestName": "Lan", "amount": 1000}
      DEPOSIT PUT /stores/{storeId}/deposits/{id}/uses/{paymentId} {"orderId": $id, "amount": 1000}
      DEPOSIT PUT /stores/{storeId}/deposits/{id}/returns/{movementId} {"amount": 1000, "reason": "Khách hủy"}
      DEPOSIT_KEEP PUT /stores/{storeId}/deposits/{id}/kept {"amount": 1000, "reason": "Khách bỏ hẹn"}
      DRAWER PUT /stores/{storeId}/drawers/{id} {"name": "$name", "active": true}
      PAYOUT PUT /stores/{storeId}/channel-payouts/{id} {"courierId": $id, "orderIds": [$id], "owed": 1000, "received": 1000, "paidOn": $today}
      PAYOUT PUT /stores/{storeId}/channel-payouts/{id}/reversal {"reason": "Ghi nhầm"}
      PAYOUT GET /stores/{storeId}/channel-accounts
      CHANNEL_IMPORT PUT /stores/{storeId}/channel-imports/{id}/orders {"channel": "SHOPEE", "skipped": 0, "orders": [{"id": $id, "code": "A123", "orderedAt": $now, "voucher": 0, "lines": [{"listing": {"sku": "X"}, "quantity": 1, "amount": 1000}]}]}
      CHANNEL_IMPORT POST /stores/{storeId}/channel-imports/preview {"channel": "SHOPEE", "orders": [{"code": "A123", "orderedAt": $now}], "listings": []}
      INVOICE_ASK PUT /stores/{storeId}/invoices/{id} {"orderId": $id, "buyer": {"kind": "PERSON", "name": "Lan"}, "fromCustomer": false}
      INVOICE_ASK PUT /stores/{storeId}/invoices/{id}/cancelled {"reason": "Khách đổi ý"}
      INVOICE_ASK GET /stores/{storeId}/orders/{orderId}/invoice
      INVOICE PUT /stores/{storeId}/invoices/{id}/records/{recordId} {"invoice": {"symbol": "1C26TAA", "number": 1, "issuedOn": "2026-01-02"}}
      INVOICE POST /stores/{storeId}/invoices/export {"from": $today, "to": $today}
      BILL PUT /stores/{storeId}/orders/{orderId}/invoice-code
      SOLD_OUT PUT /stores/{storeId}/menu/items/{id}/sold-out {"soldOut": true}
      SOLD_OUT PUT /stores/{storeId}/menu/options/{id}/sold-out {"soldOut": true}
      MENU PUT /buffet-plans/{id} {"name": "$name", "minutes": 90, "lastOrderMinutes": 15, "categoryIds": [$id], "tickets": [{"itemId": $id, "name": "Vé", "price": 1000}], "active": true}
      MENU PUT /menu/categories/{id} {"name": "$name", "position": 0, "active": true}
      MENU PUT /menu/channel-listings {"itemIds": [$id], "channels": ["WEB"], "listed": true}
      MENU PUT /menu/channel-items/SHOPEE {"items": [{"code": "sku:A", "label": "Áo", "itemId": $id, "quantity": 1}]}
      MENU PUT /menu/items/{id} {"categoryId": $id, "name": "$name", "price": 1000, "position": 0, "active": true, "optionGroupIds": []}
      MENU PUT /menu/items/{id}/channel-prices/SHOPEE {"price": 1000}
      MENU PUT /menu/option-groups/{id} {"name": "$name", "minSelect": 0, "maxSelect": 1, "options": [{"id": $id, "name": "Lớn", "price": 0, "notSoldOn": []}]}
      MENU PUT /menu/price-groups/{id} {"name": "$name", "percent": 5, "prices": [], "active": true}
      MENU PUT /menu/price-schedules/{id} {"name": "$name", "percent": 5, "categoryIds": [$id], "days": [1], "online": false, "active": true}
      MENU PUT /menu/products/{id} {"categoryId": $id, "name": "$name", "position": 0, "active": true, "unit": "Cái", "axes": ["Màu"], "variants": [{"id": $id, "values": ["Đỏ"], "price": 1000, "barcodes": [], "active": true}]}
      STORE_PRICE PUT /stores/{storeId}/menu/items/{id}/price {"price": 1000}
      STORE_PRICE PUT /stores/{storeId}/menu/items/{id}/channel-prices/SHOPEE {"price": 1000}
      STORE_PRICE PUT /stores/{storeId}/menu/options/{id}/withheld {"withheld": true}
      STORE_PRICE PUT /stores/{storeId}/menu/channel-listings {"itemIds": [$id], "channels": ["WEB"], "listed": true}
      STOCK_IN PUT /stores/{storeId}/stock-documents/{id} {"kind": "COUNT", "lines": [$stock]}
      STOCK_IN PUT /stores/{storeId}/stock-batches/{id} {"stockItemId": $id, "quantity": 1, "expiresOn": $today}
      STOCK_IN PUT /stores/{storeId}/stock-transfers/{id} {"toStoreId": $store2, "lines": [$stock]}
      STOCK_IN/MANAGER PUT /stores/{storeId}/stock-transfers/{id}/cancellation
      STOCK_IN PUT /stores/{storeId}/stock-transfers/{id}/receipt {"lines": [$stock]}
      STOCK_OUT PUT /stores/{storeId}/stock-documents/{id} {"kind": "ISSUE", "reason": "BROKEN", "lines": [$stock]}
      STOCK_OUT/MANAGER PUT /stores/{storeId}/stock-batches/{id}/removal
      STOCK_VIEW GET /stores/{storeId}/stock/{id}/card
      STOCK_VIEW GET /stores/{storeId}/stock-report?from=$day&to=$day
      STOCK_DECIDE PUT /stores/{storeId}/stock-documents/{id}/decision {"approve": true}
      STOCK_DECIDE GET /stores/{storeId}/stock-approvals
      PURCHASE PUT /stores/{storeId}/purchase-orders/{id} {"supplierId": $id, "lines": [$stock]}
      PURCHASE PUT /stores/{storeId}/purchase-orders/{id}/cancellation
      PURCHASE PUT /stores/{storeId}/stock-documents/{id}/bills/{billId} {"supplierId": $id, "lines": [{"stockItemId": $id, "amount": 1000}]}
      PURCHASE PUT /stores/{storeId}/suppliers/{id}/payments/{paymentId} {"method": "TRANSFER", "amount": 1000}
      PURCHASE PUT /suppliers/{id} {"name": "$name", "active": true}
      RECIPE PUT /recipes/{id} {"target": "ITEM", "lines": [$stock]}
      RECIPE PUT /stock-items/{id} {"name": "$name", "unit": "g", "lowAt": 0, "active": true}
      RECIPE GET /recipes
      LOOKUP PUT /customers/{id}/enrolment {"name": "Lan", "phone": "$phone"}
      CUSTOMERS PUT /customers/{id} {"name": "Lan", "phone": "$phone", "marketing": false, "creditLimit": 0, "creditDays": 30}
      CUSTOMERS POST /customers/search {"query": ""}
      REPORTS GET /stores/{storeId}/sales-report?from=$day&to=$day
      REPORTS GET /stores/{storeId}/margin-report?from=$day&to=$day
      REPORTS GET /stores/{storeId}/stock-losses?from=$day&to=$day
      ALERTS PUT /stores/{storeId}/risk-alerts/{id}/conclusion {"outcome": "UNCLEAR"}
      ALERTS GET /stores/{storeId}/risk-alerts
      STAFF GET /members
      STAFF GET /invitations
      STAFF POST /invitations {"email": "$name@x.vn", "role": "KITCHEN", "storeIds": [$store1]}
      WORKER_PAY PUT /stores/{storeId}/worker-payments/{id} {"workerId": $id, "from": $today, "to": $today, "amount": 1000}
      WORKER_PAY PUT /stores/{storeId}/worker-payments/{id}/voided
      WORKER_PAY PUT /stores/{storeId}/workers/{id} {"name": "$name", "active": true}
      TABLE_SETUP PUT /stores/{storeId}/tables/{id} {"area": "A", "name": "$name", "position": 0, "active": true}
      TABLE_SETUP PUT /stores/{storeId}/tables/{id}/qr-code {}
      PRINT_SETUP PUT /stores/{storeId}/print-templates/BILL {"paper": "MM80", "hidden": [], "version": 0}
      DAY GET /stores/{storeId}/prints
      WEB_SHOP GET /stores/{storeId}/web-shop
      WEB_SHOP PUT /stores/{storeId}/web-shop {"accepting": false, "opensAt": 480, "closesAt": 1200, "pickup": true, "delivery": false, "leadMinutes": 30, "minTotal": 0, "checkStock": false, "booking": false, "zones": [], "feeBy": "ZONE", "distanceFees": []}
      WEB_SHOP POST /stores/{storeId}/web-shop/places {"text": "12 Lý Thường Kiệt"}
      WEB_SHOP POST /stores/{storeId}/web-shop/place {"placeId": "khong-co"}
      WEB_SHOP POST /stores/{storeId}/web-shop/distance-checks {"from": {"label": "Quán", "region": "Hà Nội", "latitude": 21000000, "longitude": 105000000}, "placeId": "khong-co"}
      WEB_SHOP PUT /stores/{storeId}/web-shop/code {"replaces": "khong-co"}
      WEB_SHOP PUT /couriers/{id} {"name": "$name", "active": true}
      """;

  /** Chỉ chủ quán, hoặc người của đại lý: không có công tắc. */
  private static final String NO_SWITCH =
      """
      /config-copies/preview
      /config-copies/{id}
      /config-restores/{id}
      /contact
      /customers/{id}/adjustments/{adjustmentId}
      /customers/{id}/erasure
      /day-close
      /logo
      /loyalty/members/{customerId}/adjustments/{id}
      /loyalty/program
      /loyalty/program/trial
      /partner/shops/{id}
      /partner/shops/{id}/notes/{noteId}
      /partner/shops/{id}/owner-invitation
      /partner/templates/{id}
      /reasons/{usedFor}
      /revenue-years/{year}
      /settings
      /shop-roles/{id}
      /stores/{id}
      /stores/{storeId}/cash-rounding
      /stores/{storeId}/discount-policy
      /stores/{storeId}/service-charge
      /stores/{storeId}/suppliers/{id}/adjustments/{adjustmentId}
      /support-access/{id}
      /support-access/{id}/ended
      /trade
      /training/{id}
      /training/{id}/stopped
      /vouchers/{id}
      /vouchers/{id}/stopped
      """;

  /** Không hỏi đúng một quyền ở dòng đầu, nên thử riêng ở các test dưới và ở ShopRoleIT. */
  private static final String TESTED_APART =
      """
      /customers/lookup
      /invitations/accept
      /invitations/{id}/renewal
      /invitations/{id}/revocation
      /members/{userId}/access
      /members/{userId}/disable
      /members/{userId}/name
      /members/{userId}/photo
      /members/{userId}/profile
      /photos
      /stores/{storeId}/order-lines/{id}/worker
      /stores/{storeId}/orders/{orderId}/warranties/{id}
      /stores/{storeId}/shifts/{id}/count
      /stores/{storeId}/stock-photos
      /stores/{storeId}/tips/{id}
      /stores/{storeId}/warranties/{id}/voided
      """;

  private static final Pattern HOLE = Pattern.compile("\\{(\\w+)}");

  private record Door(Right right, @Nullable Role only, String method, String path, String body) {
    static Door of(String line) {
      var parts = line.split(" ", 4);
      var whose = parts[0].split("/", 2);
      return new Door(
          Right.valueOf(whose[0]),
          whose.length < 2 ? null : Role.valueOf(whose[1]),
          parts[1],
          parts[2],
          parts.length < 4 ? null : parts[3]);
    }
  }

  private static List<Door> doors() {
    return DOORS.lines().map(Door::of).toList();
  }

  private static List<Door> doors(Right right) {
    return doors().stream().filter(d -> d.right() == right).toList();
  }

  @ParameterizedTest
  @EnumSource(Right.class)
  void turningOneDutyOffClosesItsDoorsAndNoOthers(Right off) throws Exception {
    assertThat(doors(off)).as("chưa có đường nào để thử").isNotEmpty();
    var check = new SoftAssertions();
    var closed = Right.withDependents(Set.of(off));
    for (var job : jobsWith(off)) {
      var full = member(job.name(), shop.store1(), shop.store2());
      // Tắt hết việc thì máy chủ không nhận, nên người chỉ có một việc được giao thêm việc bếp.
      boolean single = Stream.of(Right.values()).filter(r -> r.heldBy(Set.of(job))).count() == 1;
      var less = holder(single ? job + "\", \"KITCHEN" : job.name(), off.name());
      for (var door : doors(off)) {
        if (door.only() != null && door.only() != job) {
          continue;
        }
        check.assertThat(knock(check, door, full)).as(job + " đủ quyền: " + door).isNotEqualTo(403);
        check.assertThat(knock(check, door, less)).as(job + " đã tắt: " + door).isEqualTo(403);
      }
      for (var other : Right.values()) {
        if (other.heldBy(Set.of(job))) {
          var door = doors(other).getFirst();
          int answer = knock(check, door, less);
          if (closed.contains(other)) {
            check.assertThat(answer).as(job + ", kéo theo " + off + ": " + door).isEqualTo(403);
          } else {
            check
                .assertThat(answer)
                .as(job + ", vẫn còn khi tắt " + off + ": " + door)
                .isNotEqualTo(403);
          }
        }
      }
    }
    check.assertAll();
  }

  @Test
  void everyWritingPathIsDeclared() throws Exception {
    var docs =
        mvc.perform(get("/v3/api-docs"))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);
    Map<String, Map<String, Object>> paths = JsonPath.read(docs, "$.paths");
    var writing =
        paths.entrySet().stream()
            .filter(p -> !Set.of("get").containsAll(p.getValue().keySet()))
            .map(p -> p.getKey().replaceFirst("^/api/v1", ""))
            .filter(p -> !p.startsWith("/public/") && !p.startsWith("/platform/"))
            .collect(Collectors.toCollection(TreeSet::new));
    var declared =
        Stream.of(
                doors().stream()
                    .filter(d -> !d.method().equals("GET"))
                    .map(d ->
                        d.path()
                            .replace("/SHOPEE", "/{channel}")
                            .replace("/print-templates/BILL", "/print-templates/{kind}")),
                NO_SWITCH.lines(),
                TESTED_APART.lines())
            .flatMap(s -> s)
            .collect(Collectors.toCollection(TreeSet::new));
    assertThat(declared).containsExactlyElementsOf(writing);
  }

  /** Phần dùng chung của nhiều việc: còn một việc cần tới thì vẫn mở. */
  @Test
  void whatSeveralDutiesNeedStaysOpenUntilAllAreOff() throws Exception {
    var lookup = "{\"query\": \"0900000000\"}";
    for (var denied : List.of("LOOKUP", "LOOKUP,CREDIT", "LOOKUP,DEBT")) {
      assertThat(send("POST", "/api/v1/customers/lookup", holder("CASHIER", denied), lookup))
          .as(denied)
          .isEqualTo(200);
    }
    var none = holder("CASHIER", "LOOKUP,CREDIT,DEBT");
    assertThat(send("POST", "/api/v1/customers/lookup", none, lookup)).isEqualTo(403);

    var bookings = inStore("/bookings?date=" + BusinessDay.of(Instant.now()));
    assertThat(send("GET", bookings, holder("CASHIER", "SEAT"), null)).isEqualTo(200);
    assertThat(send("GET", bookings, holder("CASHIER", "SEAT,BOOKING"), null)).isEqualTo(403);

    var worker = inStore("/order-lines/" + UUID.randomUUID() + "/worker");
    var warranty = inStore("/warranties/" + UUID.randomUUID() + "/voided");
    assertThat(send("PUT", worker, holder("CASHIER", "COUNTER"), "{}")).isEqualTo(404);
    assertThat(send("PUT", worker, holder("CASHIER", "ORDER"), "{}")).isEqualTo(403);
    assertThat(send("PUT", warranty, holder("CASHIER", "COUNTER"), null)).isEqualTo(404);
    assertThat(send("PUT", warranty, holder("CASHIER", "ORDER"), null)).isEqualTo(403);
  }

  /** Dữ liệu việc khác cần thì vẫn đọc được (quy tắc 12). */
  @Test
  void whatOtherDutiesReadStaysReadable() throws Exception {
    var waiter = holder("WAITER", "TABLE,GUEST_ROUND,WEB_ORDER");
    for (var path : List.of("/floor", "/orders/open", "/web-orders", "/menu", "/guest-requests")) {
      assertThat(send("GET", inStore(path), waiter, null)).as(path).isEqualTo(200);
    }
    var keeper = holder("MANAGER", "STOCK_VIEW");
    ok(
        put("/api/v1/stock-items/" + UUID.randomUUID()),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    var stock = read(inStore("/stock"), keeper);
    assertThat(JsonPath.<Object>read(stock, "$[0].onHand")).as("đã tắt xem số tồn").isNull();
  }

  /** Tiêu chí 17: tắt quyền duyệt của quản lý thì yêu cầu không kẹt lại. */
  @Test
  void theOwnerDecidesWhatADeniedManagerCannot() throws Exception {
    var drawer = UUID.randomUUID();
    var shift = UUID.randomUUID();
    var request = UUID.randomUUID();
    var cashier = member("CASHIER", shop.store1());
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 1000000}".formatted(drawer));
    ok(
        put(inStore("/shifts/" + shift + "/movements/" + request)),
        cashier,
        "{\"kind\": \"PAY_OUT\", \"amount\": 900000, \"reason\": \"Mua đá\"}");
    var decision = inStore("/cash-movements/" + request + "/decision");
    var approve = "{\"approve\": true}";
    assertThat(send("PUT", decision, holder("MANAGER", "MONEY_DECIDE"), approve)).isEqualTo(403);
    assertThat(send("PUT", decision, shop.owner(), approve)).isLessThan(300);
  }

  /** Giá nhập, số sổ và nút duyệt trên một phiếu đi theo quyền của từng việc. */
  @Test
  void stockDocumentsShowWhatEachDutyNeeds() throws Exception {
    var beef = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + beef),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    var keeper = member("WAREHOUSE", shop.store1());
    for (var kind : List.of("RECEIPT", "COUNT")) {
      ok(
          put(inStore("/stock-documents/" + UUID.randomUUID())),
          keeper,
          "{\"kind\": \"%s\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 5}]}"
              .formatted(kind, beef));
    }
    var receipt = "$[?(@.kind == 'RECEIPT')]";
    var count = "$[?(@.kind == 'COUNT')]";

    var buyer = read(inStore("/stock-documents"), holder("MANAGER", "STOCK_VIEW,STOCK_DECIDE"));
    assertThat(JsonPath.<List<Boolean>>read(buyer, receipt + ".needsBill")).containsExactly(true);
    assertThat(JsonPath.<List<Object>>read(buyer, count + ".lines[0].book"))
        .as("không xem số tồn, không duyệt")
        .containsOnlyNulls();
    assertThat(JsonPath.<List<Boolean>>read(buyer, count + ".canDecide")).containsExactly(false);

    var checker = read(inStore("/stock-documents"), holder("MANAGER", "STOCK_VIEW,PURCHASE"));
    assertThat(JsonPath.<List<Boolean>>read(checker, receipt + ".needsBill"))
        .containsExactly(false);
    assertThat(JsonPath.<List<Integer>>read(checker, count + ".lines[0].book")).containsExactly(5);
    assertThat(JsonPath.<List<Boolean>>read(checker, count + ".canDecide")).containsExactly(true);

    var viewer = read(inStore("/stock-documents"), holder("MANAGER", "STOCK_DECIDE"));
    assertThat(JsonPath.<List<Boolean>>read(viewer, count + ".canDecide")).containsExactly(false);
  }

  // ---

  private static Set<Role> jobsWith(Right right) {
    var jobs = EnumSet.allOf(Role.class);
    jobs.removeIf(job -> !right.heldBy(Set.of(job)));
    return jobs;
  }

  private int knock(SoftAssertions check, Door door, UUID person) throws Exception {
    int answer =
        send(door.method(), "/api/v1" + fill(path(door.path())), person, fill(door.body()));
    check
        .assertThat(answer)
        .as("lời gọi phải đúng dạng: " + door)
        .isNotEqualTo(400)
        .isLessThan(500);
    return answer;
  }

  private int send(String method, String path, UUID person, String body) throws Exception {
    return status(request(HttpMethod.valueOf(method), path), person, body);
  }

  private String path(String template) {
    return HOLE.matcher(template)
        .replaceAll(hole ->
            switch (hole.group(1)) {
              case "storeId" -> shop.store1().toString();
              case "number" -> "1";
              default -> UUID.randomUUID().toString();
            });
  }

  private String fill(String text) {
    if (text == null) {
      return null;
    }
    var day = BusinessDay.of(Instant.now()).toString();
    var full =
        text.replace("$dish", "{\"itemId\": $id, \"optionIds\": [], \"quantity\": 1}")
            .replace("$stock", "{\"stockItemId\": $id, \"quantity\": 1}")
            .replace("$store1", quoted(shop.store1()))
            .replace("$store2", quoted(shop.store2()))
            .replace("$today", quoted(day))
            .replace("$day", day)
            .replace("$now", quoted(Instant.now()))
            .replace("$soon", quoted(Instant.now().plusSeconds(7200)))
            .replace("$name", "t" + UUID.randomUUID().toString().substring(0, 8))
            .replace("$phone", "09" + "%08d".formatted((int) (Math.random() * 100_000_000)));
    return Pattern.compile("\\$id")
        .matcher(full)
        .replaceAll(m -> Matcher.quoteReplacement(quoted(UUID.randomUUID())));
  }

  private static String quoted(Object value) {
    return "\"" + value + "\"";
  }

  /** Người làm ở cả hai cửa hàng với một việc gốc, đã tắt vài quyền. */
  private UUID holder(String job, String denied) throws Exception {
    var role = UUID.randomUUID();
    ok(
        put("/api/v1/shop-roles/" + role),
        shop.owner(),
        "{\"name\": \"%s\", \"roles\": [\"%s\"], \"denied\": [%s], \"active\": true}"
            .formatted(
                role,
                job,
                Stream.of(denied.split(",")).map(d -> quoted(d)).collect(Collectors.joining(","))));
    var person = member("WAITER", shop.store1(), shop.store2());
    ok(
        put("/api/v1/members/" + person + "/access"),
        shop.owner(),
        "{\"role\": \"WAITER\", \"shopRoleId\": \"%s\", \"storeIds\": [\"%s\", \"%s\"]}"
            .formatted(role, shop.store1(), shop.store2()));
    return person;
  }
}
