package vn.omnistock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

/** Nâng cấp một database đã có cửa hàng đang bán, thay vì chạy migration trên database trống. */
class UpgradeIT extends PostgresIT {
  private static final String SNAPSHOT = "29";

  /** Bản cuối dùng chung với MenuViet; V96 bỏ phần cửa hàng nên chỉ nhận database bán lẻ. */
  private static final String LAST_SHARED = "95";

  private static final String MIGRATIONS = "classpath:db/migration";

  private String url = "";
  private JdbcClient admin = JdbcClient.create(new DriverManagerDataSource());

  @BeforeEach
  void anOldDatabaseWithShopsInIt() throws SQLException {
    createDatabase();
    flyway(SNAPSHOT, MIGRATIONS).migrate();
    try (var connection = DriverManager.getConnection(url, DB.getUsername(), DB.getPassword())) {
      ScriptUtils.executeSqlScript(
          connection, new ClassPathResource("upgrade/v" + SNAPSHOT + "-data.sql"));
    }
  }

  private void createDatabase() {
    var name = "upgrade_" + UUID.randomUUID().toString().replace("-", "");
    jdbcAsAdmin(DB.getJdbcUrl()).sql("CREATE DATABASE " + name + " OWNER omnistock_owner").update();
    url = DB.getJdbcUrl().replace("/omnistock", "/" + name);
    admin = jdbcAsAdmin(url);
    admin.sql("GRANT USAGE ON SCHEMA public TO omnistock_app").update();
  }

  @Test
  void upgradingKeepsEveryRowAndEveryTableIsolated() {
    var before = rowsPerTable();
    var money = cashPerShift("0");
    assertThat(money).isNotEmpty();
    assertThat(before.values()).as("bảng nào cũng có dữ liệu cũ").allMatch(rows -> rows > 0);

    flyway(LAST_SHARED, MIGRATIONS).migrate();

    var after = rowsPerTable();
    before.forEach((table, rows) ->
        assertThat(after.get(table)).as(table).isNotNull().isGreaterThanOrEqualTo(rows));
    assertThat(cashPerShift("rounded_off")).as("tiền của ca cũ").isEqualTo(money);
    assertThat(tablesWithoutForcedRowSecurity()).isEmpty();
    var app = JdbcClient.create(new DriverManagerDataSource(url, "omnistock_app", "local-only"));
    assertThat(app.sql("select count(*) from sales_order").query(Long.class).single()).isZero();
  }

  /** docs/adr/0015: dữ liệu cửa hàng là thật, không được xóa âm thầm. */
  @Test
  void aRestaurantDatabaseIsRefusedAndLeftUntouched() {
    flyway(LAST_SHARED, MIGRATIONS).migrate();
    var before = rowsPerTable();

    assertThatThrownBy(() -> flyway("latest", MIGRATIONS).migrate())
        .hasStackTraceContaining("dữ liệu quán ăn");

    assertThat(rowsPerTable()).isEqualTo(before);
    assertThat(tablesWithoutForcedRowSecurity()).isEmpty();
  }

  /** docs/adr/0015: cửa hàng bán lẻ giữ người và cài đặt, tên việc cũ đổi sang việc còn dùng. */
  @Test
  void aRetailDatabaseKeepsItsPeopleUnderTheNewJobs() {
    createDatabase();
    flyway(LAST_SHARED, MIGRATIONS).migrate();
    admin
        .sql(
            """
            with shop as (
              insert into tenant (id, name, tax_code, trade, business_line)
              values (gen_random_uuid(), 'Tạp hóa', '0312345678', 'BOTH', 'MIXED') returning id),
            people as (
              insert into membership (tenant_id, user_id, email, role)
              select id, gen_random_uuid(), role || '@x.vn', role
              from shop, unnest('{OWNER,WAITER,KITCHEN}'::text[]) role),
            job as (
              insert into shop_role (tenant_id, id, name, roles, denied, active, version)
              select id, gen_random_uuid(), 'Kiêm việc', '{WAITER,KITCHEN}', '{COOK,ORDER}', true, 0
              from shop)
            insert into setting_value (tenant_id, id, name, value, version)
            select id, gen_random_uuid(), name, 1, 0 from shop,
              unnest('{SHOW_KITCHEN,SHOW_STOCK}'::text[]) name
            """)
        .update();

    flyway("latest", MIGRATIONS).migrate();

    assertThat(admin.sql("select role from membership").query(String.class).list())
        .containsExactlyInAnyOrder("OWNER", "SELLER", "WAREHOUSE");
    assertThat(
            admin
                .sql(
                    """
                    select (select string_agg(r, ' ' order by r) from unnest(roles) r) || ' | '
                      || array_to_string(denied, ' ') from shop_role
                    """)
                .query(String.class)
                .single())
        .isEqualTo("SELLER WAREHOUSE | ORDER");
    assertThat(admin.sql("select name from setting_value").query(String.class).list())
        .containsExactly("SHOW_STOCK");
    assertThat(admin.sql("select business_line from tenant").query(String.class).single())
        .isEqualTo("OTHER");
    assertThat(tablesWithoutForcedRowSecurity()).isEmpty();
  }

  /** docs/specs/TEN-11, quy tắc 16: quyền danh sách hàng cũ gồm cả giá riêng của cửa hàng. */
  @Test
  void rolesMadeBeforeEveryDutyHadASwitchKeepTheirMeaning() {
    flyway("84", MIGRATIONS).migrate();
    var insert =
        """
        insert into shop_role (tenant_id, id, name, roles, denied, active, version)
        select id, gen_random_uuid(), ?, '{MANAGER}', ?::text[], true, 0 from tenant limit 1
        """;
    admin.sql(insert).params("Không sửa thực đơn", "{MENU,REPORTS}").update();
    admin.sql(insert).params("Không giảm giá", "{DISCOUNT}").update();

    flyway(LAST_SHARED, MIGRATIONS).migrate();

    assertThat(
            admin
                .sql("select array_to_string(denied, ' ') from shop_role order by name")
                .query(String.class)
                .list())
        .containsExactlyInAnyOrder("MENU REPORTS STORE_PRICE", "DISCOUNT");
  }

  /** docs/specs/CRM-6, AC1: 3% thành 30 phần nghìn, điểm đã tích giữ nguyên cách thu lại cũ. */
  @Test
  void loyaltyRatesKeepTheirValueWhenTheyBecomeFiner() {
    flyway("89", MIGRATIONS).migrate();
    admin
        .sql(
            """
            insert into loyalty_program (tenant_id, id, enabled, months, tiers, version)
            select id, id, true, 12, '[{"name": "Thường", "minSpent": 0, "percent": 1},
              {"name": "Bạc", "minSpent": 3000000, "percent": 3}]'::jsonb, 4 from tenant limit 1
            """)
        .update();

    flyway(LAST_SHARED, MIGRATIONS).migrate();

    assertThat(
            admin
                .sql(
                    """
                    select string_agg(t ->> 'name' || ' ' || (t ->> 'minSpent') || ' '
                      || (t ->> 'permille') || coalesce(t ->> 'percent', ''), ', ')
                      || ' | ' || min(min_bill) || ' ' || min(min_use) || ' ' || min(max_use_percent)
                    from loyalty_program, jsonb_array_elements(tiers) t
                    """)
                .query(String.class)
                .single())
        .isEqualTo("Thường 0 10, Bạc 3000000 30 | 0 1000 100");
  }

  /** Chứng minh vì sao cần {@link MigrationRules}: câu sửa sai vẫn "thành công". */
  @Test
  void anUpdateThatForgetsRowSecuritySilentlyChangesNothing() {
    var total = "select sum(remaining) from stock_batch";
    var before = admin.sql(total).query(Long.class).single();
    assertThat(before).isPositive();

    flyway(LAST_SHARED, MIGRATIONS, "classpath:upgrade/broken").migrate();

    assertThat(admin.sql(total).query(Long.class).single()).isEqualTo(before);
  }

  private Flyway flyway(String target, String... locations) {
    return Flyway.configure()
        .dataSource(url, "omnistock_owner", "local-only")
        .locations(locations)
        .target(target)
        .load();
  }

  private Map<String, Long> rowsPerTable() {
    var rows = new TreeMap<String, Long>();
    for (var table : tenantTables()) {
      rows.put(table, admin.sql("select count(*) from " + table).query(Long.class).single());
    }
    return rows;
  }

  /** Tiền mặt vào, ra từng ca, đã trừ phần bớt lẻ nếu bản đó có. */
  private List<String> cashPerShift(String roundedOff) {
    return admin
        .sql(
            """
            select shift_id || ' ' || kind || ' ' || sum(cash) from (
              select shift_id, 'in' as kind, amount - %1$s as cash from payment
              union all
              select shift_id, 'out', amount - %1$s from refund) moved
            where shift_id is not null
            group by shift_id, kind order by shift_id, kind
            """
                .formatted(roundedOff))
        .query(String.class)
        .list();
  }

  private List<String> tenantTables() {
    return admin
        .sql(
            """
            select c.relname from pg_class c
            join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id'
            where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace
            """)
        .query(String.class)
        .list();
  }

  private List<String> tablesWithoutForcedRowSecurity() {
    return admin
        .sql(
            """
            select c.relname from pg_class c
            join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id'
            where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace
              and not (c.relrowsecurity and c.relforcerowsecurity)
            """)
        .query(String.class)
        .list();
  }

  private static JdbcClient jdbcAsAdmin(String url) {
    return JdbcClient.create(new DriverManagerDataSource(url, DB.getUsername(), DB.getPassword()));
  }
}
