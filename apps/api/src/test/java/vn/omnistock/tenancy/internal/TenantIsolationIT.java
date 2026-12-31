package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.PostgresIT;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.tenancy.TenantContext;

class TenantIsolationIT extends PostgresIT {
  @Autowired AuditLog audit;

  UUID a;
  UUID b;
  UUID ownerOfA = UUID.randomUUID();
  UUID ownerOfB = UUID.randomUUID();
  UUID storeOfA;

  @BeforeEach
  void twoTenants() {
    a = newTenant("A", ownerOfA);
    b = newTenant("B", ownerOfB);
    storeOfA = UUID.randomUUID();
    inTenant(
        a,
        () ->
            jdbc.sql("insert into store (tenant_id, id, name) values (?, ?, 'Quán A')")
                .params(a, storeOfA)
                .update());
  }

  @Test
  void withoutTenantNothingIsVisible() {
    assertThat(count("store")).isZero();
    assertThat(new TransactionTemplate(transactions).<Long>execute(s -> count("store"))).isZero();
  }

  /** TEN-5 AC8: phạm vi vận hành chỉ mở danh sách cửa hàng, chỉ để đọc. */
  @Test
  void operatorSeesTheListOfShopsAndNothingElse() {
    TenantContext.<Void, RuntimeException>callAsOperator(
        UUID.randomUUID(),
        () -> {
          new TransactionTemplate(transactions)
              .executeWithoutResult(s -> {
                assertThat(
                        jdbc.sql("select count(*) from tenant where id in (?, ?)")
                            .params(a, b)
                            .query(Long.class)
                            .single())
                    .isEqualTo(2);
                assertThat(jdbc.sql("update tenant set name = 'X'").update()).isZero();
                for (var table : List.of("store", "membership", "invitation", "audit_log")) {
                  assertThat(count(table)).as(table).isZero();
                }
              });
          return null;
        });
    assertThat(count("tenant")).isZero();
  }

  @Test
  void contextDoesNotLeakToTheNextUserOfTheConnection() {
    assertThat(inTenant(a, () -> count("store"))).isEqualTo(1);
    for (int i = 0; i < 20; i++) {
      assertThat(count("store")).isZero();
    }
  }

  @Test
  void otherTenantCannotReadOrChangeThroughTheApi() throws Exception {
    mvc.perform(
            get("/api/v1/stores/{id}", storeOfA)
                .with(login(ownerOfB, "b@x.vn"))
                .header("X-Tenant-ID", b))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/stores").with(login(ownerOfB, "b@x.vn")).header("X-Tenant-ID", b))
        .andExpect(jsonPath("$.length()").value(0));
    // Cùng ID ở tenant B là một cửa hàng khác, không đụng tới của A.
    mvc.perform(
            put("/api/v1/stores/{id}", storeOfA)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Của B\"}")
                .with(login(ownerOfB, "b@x.vn"))
                .header("X-Tenant-ID", b))
        .andExpect(status().isCreated());
    mvc.perform(
            get("/api/v1/stores/{id}", storeOfA)
                .with(login(ownerOfA, "a@x.vn"))
                .header("X-Tenant-ID", a))
        .andExpect(jsonPath("$.name").value("Quán A"));
  }

  @Test
  void myTenantsExceptionNeverWidensASelectedTenant() {
    // Một người ở cả hai cửa hàng: khi đã chọn A thì dòng của họ ở B phải biến mất.
    inTenant(
        b,
        () ->
            jdbc.sql(
                    "insert into membership (tenant_id, user_id, email, role) values (?, ?, 'x@x.vn', 'SELLER')")
                .params(b, ownerOfA)
                .update());
    TenantContext.<Void, RuntimeException>callAsUser(
        ownerOfA,
        () -> {
          assertThat(new TransactionTemplate(transactions).<Long>execute(s -> count("membership")))
              .isEqualTo(2);
          assertThat(inTenant(a, () -> count("membership"))).isEqualTo(1);
          assertThat(inTenant(a, () -> count("tenant"))).isEqualTo(1);
          return null;
        });
  }

  @Test
  void databaseRejectsWritingIntoAnotherTenant() {
    assertThatThrownBy(() ->
            inTenant(
                b,
                () ->
                    jdbc.sql("insert into store (tenant_id, id, name) values (?, ?, 'lậu')")
                        .params(a, UUID.randomUUID())
                        .update()))
        .rootCause()
        .hasMessageContaining("row-level security");
  }

  @Test
  void appRoleCannotDeleteOrRewriteHistory() {
    for (var sql :
        List.of(
            "delete from store",
            "delete from audit_log",
            "truncate audit_log",
            "update audit_log set action = 'x'")) {
      assertThatThrownBy(() -> inTenant(a, () -> jdbc.sql(sql).update()))
          .as(sql)
          .rootCause()
          .hasMessageContaining("permission denied");
    }
  }

  @Test
  void auditIsRolledBackTogetherWithTheWork() {
    assertThatThrownBy(() ->
            inTenant(
                a,
                () -> {
                  audit.record(UUID.randomUUID(), "X", Map.of());
                  throw new IllegalStateException("hỏng");
                }))
        .isInstanceOf(IllegalStateException.class);
    assertThat(inTenant(a, () -> count("audit_log"))).isZero();
  }

  @Test
  void concurrentAuditKeepsOneChainAndTamperingIsDetected() throws Exception {
    try (var pool = Executors.newFixedThreadPool(8)) {
      var writes = new ArrayList<Future<?>>();
      for (int i = 0; i < 40; i++) {
        var payload = Map.of("n", i);
        writes.add(
            pool.submit(() ->
                inTenant(
                    a,
                    () -> {
                      audit.record(UUID.randomUUID(), "TEST", payload);
                      return null;
                    })));
      }
      for (var write : writes) {
        write.get();
      }
    }
    assertThat(inTenant(a, () -> count("audit_log"))).isEqualTo(40);
    assertThat(brokenSeqs()).isEmpty();

    assertThat(
            asSuperuser(
                "update audit_log set action = 'SỬA' where seq = 5 and tenant_id = '" + a + "'"))
        .isEqualTo(1);
    assertThat(brokenSeqs()).containsExactly(5L);
    assertThat(asSuperuser("delete from audit_log where seq = 5 and tenant_id = '" + a + "'"))
        .isEqualTo(1);
    assertThat(brokenSeqs()).containsExactly(6L);
    // Database dùng chung: để lại chuỗi hỏng thì AuditAnchorIT sẽ báo, và báo đúng.
    assertThat(asSuperuser("delete from audit_log where tenant_id = '" + a + "'")).isEqualTo(39);
  }

  @Test
  void everyTableIsProtected() {
    // Bảng mới quên bật RLS sẽ làm test này đỏ.
    assertThat(
            jdbc.sql(
                    """
                    select c.relname from pg_class c
                    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
                      and c.relname <> 'flyway_schema_history'
                      and not (c.relrowsecurity and c.relforcerowsecurity
                        and exists (select from pg_policy p where p.polrelid = c.oid))\
                    """)
                .query(String.class)
                .list())
        .isEmpty();
    assertThat(
            jdbc.sql(
                    """
                    select rolsuper or rolbypassrls or exists (
                      select from pg_class c where c.relowner = r.oid)
                    from pg_roles r where rolname = current_user\
                    """)
                .query(Boolean.class)
                .single())
        .isFalse();
  }

  private List<Long> brokenSeqs() {
    return inTenant(
        a,
        () -> jdbc.sql("select bad_seq from audit_verify() order by 1").query(Long.class).list());
  }

  private UUID newTenant(String name, UUID owner) {
    var id = UUID.randomUUID();
    inTenant(
        id,
        () -> {
          jdbc.sql("insert into tenant (id, name, tax_code) values (?, ?, ?)")
              .params(id, name, randomTaxCode())
              .update();
          return jdbc.sql(
                  "insert into membership (tenant_id, user_id, email, role) values (?, ?, 'x@x.vn', 'OWNER')")
              .params(id, owner)
              .update();
        });
    return id;
  }

  private static int asSuperuser(String sql) throws SQLException {
    try (var con =
            DriverManager.getConnection(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword());
        var statement = con.createStatement()) {
      return statement.executeUpdate(sql);
    }
  }
}
