package vn.omnistock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManagerFactory;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ordering.BusinessDay;

/** Một cửa hàng hai cửa hàng để thử API như người dùng thật. */
public abstract class ShopIT extends PostgresIT {
  public record Shop(UUID id, UUID owner, UUID store1, UUID store2) {}

  @Autowired private EntityManagerFactory entityManagerFactory;

  protected Shop shop;

  @BeforeEach
  void openFirstShop() {
    shop = openShop();
  }

  protected Shop openShop() {
    var tenant = UUID.randomUUID();
    var store1 = UUID.randomUUID();
    var store2 = UUID.randomUUID();
    inTenant(
        tenant,
        () -> {
          jdbc.sql("insert into tenant (id, name, tax_code) values (?, 'Quán', ?)")
              .params(tenant, randomTaxCode())
              .update();
          for (var store : List.of(store1, store2)) {
            jdbc.sql("insert into store (tenant_id, id, name) values (?, ?, 'CH')")
                .params(tenant, store)
                .update();
          }
          return null;
        });
    return new Shop(tenant, addMember(tenant, "OWNER"), store1, store2);
  }

  protected UUID member(String role, UUID... stores) {
    return addMember(shop.id(), role, stores);
  }

  private UUID addMember(UUID tenant, String role, UUID... stores) {
    var user = UUID.randomUUID();
    inTenant(
        tenant,
        () -> {
          jdbc.sql("insert into membership (tenant_id, user_id, email, role) values (?, ?, ?, ?)")
              .params(tenant, user, user + "@x.vn", role)
              .update();
          for (var store : stores) {
            jdbc.sql("insert into membership_store (tenant_id, user_id, store_id) values (?, ?, ?)")
                .params(tenant, user, store)
                .update();
          }
          return null;
        });
    return user;
  }

  /** Hàng bán theo phần, chung một nhóm. Có nhóm tùy chọn thì là combo, vì chỉ combo mang được. */
  protected UUID addItem(String name, long price, UUID... optionGroups) throws Exception {
    var category = UUID.nameUUIDFromBytes(shop.id().toString().getBytes(StandardCharsets.UTF_8));
    status(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true, \"version\": 0}");
    var id = UUID.randomUUID();
    var groups =
        List.of(optionGroups).stream()
            .map(g -> "\"" + g + "\"")
            .collect(Collectors.joining(",", "[", "]"));
    var kind =
        optionGroups.length == 0
            ? "\"goods\": {\"unit\": \"phần\", \"barcodes\": []}"
            : "\"parts\": [{\"itemId\": \"%s\", \"quantity\": 2}]"
                .formatted(addItem("Phần trong " + name, price));
    assertThat(
            status(
                put("/api/v1/menu/items/" + id),
                shop.owner(),
                """
                {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
                 "optionGroupIds": %s, %s}\
                """
                    .formatted(category, name, price, groups, kind)))
        .isEqualTo(201);
    return id;
  }

  /** Đơn mang đi còn trống, để từng bài tự thêm hàng. */
  protected UUID openOrder(UUID person) {
    return openOrder(person, shop.store1());
  }

  protected UUID openOrder(UUID person, UUID store) {
    var id = UUID.randomUUID();
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    with next as (
                      insert into order_number (tenant_id, store_id, business_date, last)
                      values (:tenant, :store, :day, 1)
                      on conflict (tenant_id, store_id, business_date)
                        do update set last = order_number.last + 1
                      returning last)
                    insert into sales_order (tenant_id, id, store_id, label, status, business_date,
                      paid, refunded, opened_by, opened_at, bill_prints, version, kind, channel,
                      number)
                    select :tenant, :id, :store, 'Mang đi ' || last, 'OPEN', :day, 0, 0, :person,
                      now(), 0, 0, 'TAKEAWAY', 'DIRECT', last from next\
                    """)
                .param("tenant", shop.id())
                .param("store", store)
                .param("day", BusinessDay.of(Instant.now()))
                .param("id", id)
                .param("person", person)
                .update());
    return id;
  }

  protected String inStore(String path) {
    return "/api/v1/stores/" + shop.store1() + path;
  }

  protected String newPrint() {
    return inStore("/prints/" + UUID.randomUUID());
  }

  protected static String printing(String kind, UUID document) {
    return "{\"kind\": \"%s\", \"documentId\": \"%s\"}".formatted(kind, document);
  }

  protected MockHttpServletResponse call(
      MockHttpServletRequestBuilder request, UUID person, String json) throws Exception {
    request.header("X-Tenant-ID", shop.id()).with(login(person, person + "@x.vn"));
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request).andReturn().getResponse();
  }

  protected int status(MockHttpServletRequestBuilder request, UUID person, String json)
      throws Exception {
    return call(request, person, json).getStatus();
  }

  /** Gọi phải thành công, trả nội dung. */
  protected String ok(MockHttpServletRequestBuilder request, UUID person, String json)
      throws Exception {
    var response = call(request, person, json);
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isBetween(200, 299);
    return body;
  }

  protected String read(String path, UUID person) throws Exception {
    return ok(get(path), person, null);
  }

  /** "409 CODE", để test khẳng định đúng lý do bị từ chối. */
  protected String refusal(MockHttpServletRequestBuilder request, UUID person, String json)
      throws Exception {
    var response = call(request, person, json);
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    return response.getStatus() + " " + JsonPath.<String>read(body, "$.code");
  }

  /** Đọc hết danh sách theo từng trang hai dòng, phải giống hệt khi đọc một lần. */
  protected List<Map<String, Object>> readInPages(String path, UUID person, String rows)
      throws Exception {
    var first = path + (path.contains("?") ? "&" : "?");
    List<Map<String, Object>> whole = JsonPath.read(read(first + "size=201", person), rows);
    var paged = new ArrayList<Map<String, Object>>();
    var query = "size=2";
    while (true) {
      List<Map<String, Object>> page = JsonPath.read(read(first + query, person), rows);
      if (page.isEmpty()) {
        break;
      }
      assertThat(page).hasSizeLessThanOrEqualTo(2);
      paged.addAll(page);
      assertThat(paged).hasSizeLessThanOrEqualTo(whole.size());
      query = "size=2&before=" + page.getLast().get("id");
    }
    assertThat(paged).isEqualTo(whole);
    return whole;
  }

  protected static long number(String json, String path) {
    return JsonPath.<Number>read(json, path).longValue();
  }

  /** Giữ khóa một dòng tới khi cả hai việc đều đang chờ, nên chúng chắc chắn chồng nhau. */
  protected List<Integer> overlap(
      String table, UUID lockedId, Callable<Integer> first, Callable<Integer> second)
      throws Exception {
    return overlap(
        () ->
            jdbc.sql("select id from " + table + " where id = ? for update")
                .param(lockedId)
                .query(UUID.class)
                .single(),
        first,
        second);
  }

  /** Hai việc cùng ghi xong dữ liệu rồi mới gặp nhau ở nhật ký, ngay trước lúc commit. */
  protected <T> List<T> overlapAtAudit(Callable<T> first, Callable<T> second) throws Exception {
    return overlap(
        () ->
            jdbc.sql(
                    "select count(*) from pg_advisory_xact_lock(hashtextextended('audit:' || ?, 0))")
                .param(shop.id())
                .query(Long.class)
                .single(),
        first,
        second);
  }

  private <T> List<T> overlap(Runnable lock, Callable<T> first, Callable<T> second)
      throws Exception {
    try (var pool = Executors.newFixedThreadPool(2)) {
      var running =
          inTenant(
              shop.id(),
              () -> {
                lock.run();
                var started = List.of(pool.submit(first), pool.submit(second));
                awaitBlockedSessions(2);
                return started;
              });
      return List.of(running.get(0).get(), running.get(1).get());
    }
  }

  protected void awaitBlockedSessions(int expected) {
    var deadline = System.nanoTime() + 10_000_000_000L;
    while (count("pg_locks where not granted") < expected) {
      assertThat(System.nanoTime()).as("hết giờ chờ hai việc chồng nhau").isLessThan(deadline);
      Thread.onSpinWait();
    }
  }

  protected long statementsFor(Callable<?> work) throws Exception {
    var statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    statistics.setStatisticsEnabled(true);
    try {
      statistics.clear();
      work.call();
      assertThat(statistics.getPrepareStatementCount()).isPositive();
      return statistics.getPrepareStatementCount();
    } finally {
      statistics.setStatisticsEnabled(false);
    }
  }

  /** Chủ cửa hàng đổi một mức của cả cửa hàng (docs/specs/TEN-9-cau-hinh). */
  protected void setting(String name, long value) throws Exception {
    ok(
        put("/api/v1/settings"),
        shop.owner(),
        "{\"changes\": [{\"name\": \"%s\", \"value\": %d}]}".formatted(name, value));
  }

  /** Chủ database, bỏ qua RLS: chỉ để dựng dữ liệu cũ mà ứng dụng không cho tạo. */
  protected static JdbcClient asAdmin() {
    return JdbcClient.create(
        new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
  }
}
