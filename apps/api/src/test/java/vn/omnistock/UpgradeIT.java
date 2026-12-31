package vn.omnistock;

import static org.assertj.core.api.Assertions.assertThat;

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

/** Nâng cấp một database đã có quán đang bán, thay vì chạy migration trên database trống. */
class UpgradeIT extends PostgresIT {
  private static final String SNAPSHOT = "29";
  private static final String MIGRATIONS = "classpath:db/migration";

  private String url = "";
  private JdbcClient admin = JdbcClient.create(new DriverManagerDataSource());

  @BeforeEach
  void anOldDatabaseWithShopsInIt() throws SQLException {
    var name = "upgrade_" + UUID.randomUUID().toString().replace("-", "");
    jdbcAsAdmin(DB.getJdbcUrl()).sql("CREATE DATABASE " + name + " OWNER omnistock_owner").update();
    url = DB.getJdbcUrl().replace("/omnistock", "/" + name);
    admin = jdbcAsAdmin(url);
    admin.sql("GRANT USAGE ON SCHEMA public TO omnistock_app").update();
    flyway(SNAPSHOT, MIGRATIONS).migrate();
    try (var connection = DriverManager.getConnection(url, DB.getUsername(), DB.getPassword())) {
      ScriptUtils.executeSqlScript(
          connection, new ClassPathResource("upgrade/v" + SNAPSHOT + "-data.sql"));
    }
  }

  @Test
  void upgradingKeepsEveryRowAndEveryTableIsolated() {
    var before = rowsPerTable();
    var money = cashPerShift("0");
    assertThat(money).isNotEmpty();
    assertThat(before.values()).as("bảng nào cũng có dữ liệu cũ").allMatch(rows -> rows > 0);

    flyway("latest", MIGRATIONS).migrate();

    var after = rowsPerTable();
    before.forEach((table, rows) ->
        assertThat(after.get(table)).as(table).isNotNull().isGreaterThanOrEqualTo(rows));
    assertThat(cashPerShift("rounded_off")).as("tiền của ca cũ").isEqualTo(money);
    assertThat(tablesWithoutForcedRowSecurity()).isEmpty();
    var app = JdbcClient.create(new DriverManagerDataSource(url, "omnistock_app", "local-only"));
    assertThat(app.sql("select count(*) from sales_order").query(Long.class).single()).isZero();
  }

  /** docs/specs/TEN-11, quy tắc 16: quyền thực đơn cũ gồm cả giá riêng của cửa hàng. */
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

    flyway("latest", MIGRATIONS).migrate();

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

    flyway("latest", MIGRATIONS).migrate();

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

    flyway("latest", MIGRATIONS, "classpath:upgrade/broken").migrate();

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
