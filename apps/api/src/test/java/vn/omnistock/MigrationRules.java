package vn.omnistock;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Bảng nghiệp vụ ép RLS cả với role sở hữu, nên câu sửa dữ liệu trong migration sẽ âm thầm không
 * trúng dòng nào. Phải tắt ép trước, làm xong thì bật lại.
 */
final class MigrationRules {
  private static final Pattern WRITE =
      Pattern.compile("^\\s*(?:UPDATE|DELETE\\s+FROM)\\s+(?:ONLY\\s+)?(\\w+)", flags());
  private static final Pattern READ_INTO =
      Pattern.compile(
          "^\\s*INSERT\\s+INTO\\s+\\w+[^;]*?\\bSELECT\\b[^;]*?\\bFROM\\s+(\\w+)", flags());

  private MigrationRules() {}

  /** Mỗi dòng là một lỗi; rỗng là đạt. */
  static List<String> problems(String name, String sql) {
    var code = sql.replaceAll("(?s)/\\*.*?\\*/", "").replaceAll("--[^\\n]*", "");
    var problems = new ArrayList<String>();
    for (var pattern : List.of(WRITE, READ_INTO)) {
      var match = pattern.matcher(code);
      while (match.find()) {
        var table = match.group(1);
        if (table.equalsIgnoreCase("tenant")) {
          continue; // không có tenant_id, không bật RLS
        }
        if (!row(table, "NO FORCE").matcher(code.substring(0, match.start())).find()) {
          problems.add(name + ": sửa hoặc đọc " + table + " mà chưa NO FORCE ROW LEVEL SECURITY");
        } else if (!row(table, "FORCE").matcher(code.substring(match.end())).find()) {
          problems.add(name + ": chưa bật lại FORCE ROW LEVEL SECURITY cho " + table);
        }
      }
    }
    return problems;
  }

  private static Pattern row(String table, String force) {
    return Pattern.compile(
        "ALTER\\s+TABLE\\s+" + table + "\\s+" + force + "\\s+ROW\\s+LEVEL\\s+SECURITY", flags());
  }

  private static int flags() {
    return Pattern.CASE_INSENSITIVE | Pattern.MULTILINE;
  }
}
