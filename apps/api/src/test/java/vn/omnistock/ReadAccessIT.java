package vn.omnistock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.util.UriComponentsBuilder;
import vn.omnistock.ordering.BusinessDay;

/**
 * Ai đọc được gì, trên mọi đường đọc của API. Thêm đường mới cho nhân viên thì phải khai ở đây;
 * đường không có tên là chỉ chủ quán, quản lý, nên quên kiểm quyền thì test này đỏ. Bảng quyền cho
 * người dùng: docs/08-nghiep-vu-chuan.md, mục 9.
 */
@TestPropertySource(properties = "springdoc.api-docs.enabled=true")
class ReadAccessIT extends ShopIT {
  private static final List<String> STAFF =
      List.of("CASHIER", "WAITER", "KITCHEN", "WAREHOUSE", "DRIVER");

  private static final String OPEN_TO_STAFF =
      """
      /api/v1/couriers CASHIER WAITER
      /api/v1/me/tenants EVERYONE
      /api/v1/price-groups CASHIER
      /api/v1/reasons EVERYONE
      /api/v1/stores EVERYONE
      /api/v1/stores/{id} EVERYONE
      /api/v1/stores/{storeId}/appointments CASHIER
      /api/v1/stores/{storeId}/bookings CASHIER WAITER
      /api/v1/stores/{storeId}/bookings/requested CASHIER WAITER
      /api/v1/stores/{storeId}/cancel-requests KITCHEN
      /api/v1/stores/{storeId}/cash-rounding CASHIER
      /api/v1/stores/{storeId}/deposits CASHIER
      /api/v1/stores/{storeId}/deposits/bookings CASHIER WAITER
      /api/v1/stores/{storeId}/discount-policy CASHIER
      /api/v1/stores/{storeId}/drawers CASHIER
      /api/v1/stores/{storeId}/floor CASHIER WAITER
      /api/v1/stores/{storeId}/guest-requests CASHIER WAITER
      /api/v1/stores/{storeId}/kitchen KITCHEN
      /api/v1/stores/{storeId}/menu EVERYONE
      /api/v1/stores/{storeId}/orders CASHIER
      /api/v1/stores/{storeId}/orders/open CASHIER WAITER
      /api/v1/stores/{storeId}/orders/search CASHIER
      /api/v1/stores/{storeId}/orders/{id} CASHIER WAITER
      /api/v1/stores/{storeId}/orders/{orderId}/invoice CASHIER
      /api/v1/stores/{storeId}/orders/{orderId}/member CASHIER
      /api/v1/stores/{storeId}/orders/{orderId}/payments CASHIER
      /api/v1/stores/{storeId}/orders/{orderId}/returns CASHIER
      /api/v1/stores/{storeId}/orders/{orderId}/warranties CASHIER
      /api/v1/stores/{storeId}/print-templates EVERYONE
      /api/v1/stores/{storeId}/purchase-orders WAREHOUSE
      /api/v1/stores/{storeId}/quotes CASHIER
      /api/v1/stores/{storeId}/quotes/{id} CASHIER
      /api/v1/stores/{storeId}/rules EVERYONE
      /api/v1/stores/{storeId}/service-charge CASHIER WAITER
      /api/v1/stores/{storeId}/sessions/{id} CASHIER WAITER
      /api/v1/stores/{storeId}/shifts/mine CASHIER
      /api/v1/stores/{storeId}/stock KITCHEN WAREHOUSE
      /api/v1/stores/{storeId}/stock-barcodes KITCHEN WAREHOUSE
      /api/v1/stores/{storeId}/stock-batches KITCHEN WAREHOUSE
      /api/v1/stores/{storeId}/stock-documents KITCHEN WAREHOUSE
      /api/v1/stores/{storeId}/stock-transfers WAREHOUSE
      /api/v1/stores/{storeId}/suppliers CASHIER WAREHOUSE
      /api/v1/stores/{storeId}/web-orders CASHIER WAITER DRIVER
      /api/v1/stores/{storeId}/web-orders/deliverers CASHIER WAITER
      /api/v1/stores/{storeId}/workers CASHIER
      """;

  @Test
  void staffReadOnlyWhatIsListedHere() throws Exception {
    var people = new LinkedHashMap<String, UUID>();
    for (var role : STAFF) {
      people.put(role, member(role, shop.store1()));
    }
    var open = new TreeMap<String, String>();
    int asked = 0;
    for (var path : readablePaths().entrySet()) {
      var request = request(path.getKey(), path.getValue());
      var allowed = new StringBuilder();
      for (var person : people.entrySet()) {
        int status = status(get(request), person.getValue(), null);
        // 400 là hỏi sai chứ không phải câu trả lời về quyền.
        assertThat(status).as(request).isIn(200, 403, 404);
        if (status != 403) {
          allowed.append(' ').append(person.getKey());
        }
      }
      asked++;
      if (!allowed.isEmpty()) {
        open.put(path.getKey(), allowed.toString().strip());
      }
    }
    assertThat(asked).isGreaterThan(80);
    assertThat(open).containsExactlyInAnyOrderEntriesOf(expected());
  }

  private static Map<String, String> expected() {
    return OPEN_TO_STAFF
        .lines()
        .map(l -> l.split(" ", 2))
        .collect(
            Collectors.toMap(
                l -> l[0], l -> l[1].replace("EVERYONE", String.join(" ", STAFF)).strip()));
  }

  /** Trang của khách không cần đăng nhập, xét ở test riêng. */
  private Map<String, Object> readablePaths() throws Exception {
    var docs =
        mvc.perform(get("/v3/api-docs"))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);
    Map<String, Map<String, Object>> paths = JsonPath.read(docs, "$.paths");
    return paths.entrySet().stream()
        .filter(p -> p.getValue().containsKey("get"))
        .filter(p -> !p.getKey().startsWith("/api/v1/public/"))
        .collect(Collectors.toMap(Map.Entry::getKey, p -> p.getValue().get("get")));
  }

  /** Mã cửa hàng là thật, mã khác không có thật: người có quyền nhận 404, không có thì 403. */
  private String request(String path, Object operation) {
    var uri = UriComponentsBuilder.fromPath(path);
    var values = new HashMap<String, Object>();
    List<Map<String, Object>> parameters = JsonPath.read(operation, "$..parameters[*]");
    for (var p : parameters) {
      var name = (String) p.get("name");
      if (p.get("in").equals("path")) {
        boolean store = path.startsWith("/api/v1/stores/{" + name + "}");
        values.put(name, store ? shop.store1() : sample(p));
      } else if (p.get("in").equals("query") && Boolean.TRUE.equals(p.get("required"))) {
        uri.queryParam(name, sample(p));
      }
    }
    return uri.buildAndExpand(values).toUriString();
  }

  private static Object sample(Map<String, Object> parameter) {
    Map<String, Object> schema = JsonPath.read(parameter, "$.schema");
    if (schema.get("enum") instanceof List<?> values) {
      return values.getFirst();
    }
    if ("integer".equals(schema.get("type"))) {
      return 1;
    }
    return switch (String.valueOf(schema.get("format"))) {
      case "uuid" -> UUID.randomUUID();
      case "date" -> BusinessDay.of(Instant.now());
      default -> "thu";
    };
  }
}
