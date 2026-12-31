package vn.omnistock;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import org.junit.jupiter.api.Test;

class MigrationRulesTest {
  @Test
  void everyMigrationLiftsRowSecurityBeforeTouchingExistingRows() throws IOException {
    var problems = new ArrayList<String>();
    try (var files = Files.list(Path.of("src/main/resources/db/migration"))) {
      for (var file : files.sorted().toList()) {
        problems.addAll(
            MigrationRules.problems(file.getFileName().toString(), Files.readString(file)));
      }
    }
    assertThat(problems).isEmpty();
  }

  @Test
  void anUpdateUnderForcedRowSecurityIsReported() {
    assertThat(MigrationRules.problems("V1", "UPDATE stock_batch SET remaining = quantity;"))
        .singleElement()
        .asString()
        .contains("stock_batch");
    assertThat(MigrationRules.problems("V1", "INSERT INTO a (x)\nSELECT x FROM sales_order;"))
        .singleElement()
        .asString()
        .contains("sales_order");
  }

  @Test
  void forgettingToForceRowSecurityAgainIsReported() {
    var sql = "ALTER TABLE refund NO FORCE ROW LEVEL SECURITY;\nDELETE FROM refund;";
    assertThat(MigrationRules.problems("V1", sql)).singleElement().asString().contains("bật lại");
    assertThat(
            MigrationRules.problems("V1", sql + "\nALTER TABLE refund FORCE ROW LEVEL SECURITY;"))
        .isEmpty();
  }

  @Test
  void commentsAndTheTenantTableAreNotReported() {
    assertThat(
            MigrationRules.problems("V1", "-- UPDATE refund SET a = 1;\nUPDATE tenant SET a = 1;"))
        .isEmpty();
  }
}
