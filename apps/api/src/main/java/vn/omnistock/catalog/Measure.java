package vn.omnistock.catalog;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;

/**
 * Cách bán theo cân, theo mét (docs/specs/CAT-12). Số cân luôn là số nguyên phần nghìn của đơn vị
 * bán, cũng là đơn vị của sổ kho.
 */
public enum Measure {
  KILOGRAM("kg", "g"),
  METER("m", "mm"),
  LITER("lít", "ml");

  public static final int PER_UNIT = 1000;
  public static final int MOST = 1_000_000;

  private final String unit;
  private final String stockUnit;

  Measure(String unit, String stockUnit) {
    this.unit = unit;
    this.stockUnit = stockUnit;
  }

  public String unit() {
    return unit;
  }

  public String stockUnit() {
    return stockUnit;
  }

  /** Phần của {@code perUnit} ứng với số cân, nửa thì lên. Nơi làm tròn duy nhất. */
  public static long share(long perUnit, long measured) {
    return Math.floorDiv(
        Math.addExact(Math.multiplyExact(perUnit, measured), PER_UNIT / 2), PER_UNIT);
  }

  /** "1,25 kg". */
  public String label(int measured) {
    var symbols = new DecimalFormatSymbols();
    symbols.setDecimalSeparator(',');
    symbols.setGroupingSeparator('.');
    var whole = new DecimalFormat("#,##0", symbols).format(measured / PER_UNIT);
    var rest = "%03d".formatted(measured % PER_UNIT).replaceAll("0+$", "");
    return whole + (rest.isEmpty() ? "" : "," + rest) + " " + unit;
  }
}
