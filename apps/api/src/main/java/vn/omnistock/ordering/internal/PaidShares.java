package vn.omnistock.ordering.internal;

import java.math.BigInteger;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Khách thực trả bao nhiêu cho từng dòng của một đơn (docs/specs/ORD-6, quy tắc 4 và 5). */
final class PaidShares {
  record Charge(UUID lineId, long amount, boolean gift) {}

  private PaidShares() {}

  /**
   * Cộng lại đúng bằng tổng tiền các dòng trừ {@code discount}. {@code discount} gồm mặt hàng tặng.
   */
  static Map<UUID, Long> of(List<Charge> charges, long discount) {
    var paid = new LinkedHashMap<UUID, Long>();
    charges.forEach(c -> paid.put(c.lineId(), c.gift() ? 0 : c.amount()));
    long base = paid.values().stream().mapToLong(Long::longValue).sum();
    long whole = discount - (charges.stream().mapToLong(Charge::amount).sum() - base);
    if (whole == 0) {
      return paid;
    }
    paid.replaceAll((_, amount) -> amount - part(whole, amount, base));
    long left = paid.values().stream().mapToLong(Long::longValue).sum() - (base - whole);
    // Dòng lớn nhất gần như luôn gánh hết; đi tiếp chỉ khi giá nhỏ hơn cả phần lẻ.
    for (var c :
        charges.stream().sorted(Comparator.comparingLong(Charge::amount).reversed()).toList()) {
      long taken = Math.min(left, paid.getOrDefault(c.lineId(), 0L));
      paid.merge(c.lineId(), -taken, Long::sum);
      left -= taken;
    }
    return paid;
  }

  /**
   * Trong {@code discount} có {@code off} chỉ thuộc về các dòng {@code covered}, không dòng tặng.
   */
  static Map<UUID, Long> of(List<Charge> charges, long discount, Set<UUID> covered, long off) {
    var reduced = of(charges.stream().filter(c -> covered.contains(c.lineId())).toList(), off);
    return of(
        charges.stream()
            .map(
                c -> new Charge(c.lineId(), reduced.getOrDefault(c.lineId(), c.amount()), c.gift()))
            .toList(),
        discount - off);
  }

  /** {@code total × share / shares}, làm tròn xuống; không tràn số khi tiền lớn. */
  static long part(long total, long share, long shares) {
    return BigInteger.valueOf(total)
        .multiply(BigInteger.valueOf(share))
        .divide(BigInteger.valueOf(shares))
        .longValueExact();
  }
}
