package vn.omnistock.tenancy.internal;

import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * Khóa mềm (docs/specs/TEN-4): quá hạn thì không mở việc mới, nhưng việc dở luôn làm xong được,
 * nhất là việc có tiền của khách. Đường dẫn ghi thêm sau này mặc định bị khóa.
 */
final class PlanLock {
  private static final List<String> READS_BY_POST = List.of("customers/search", "customers/lookup");

  private static final List<String> SHOP_WIDE =
      List.of(
          "customers/*/erasure",
          "members/*/disable",
          "vouchers/*/stopped",
          "support-access/**",
          "training/*/stopped");

  private static final List<String> AT_A_STORE =
      List.of(
          // Tiền của khách.
          "orders/*/payments/*",
          "orders/*/channel-payments/*",
          "orders/*/courier-payments/*",
          "orders/*/credits/*",
          "orders/*/points/*",
          "orders/*/vouchers/*",
          "orders/*/member",
          "orders/*/returns/*",
          "prints/*",
          // Bán rồi thì vẫn phải theo dõi được hóa đơn.
          "invoices/**",
          "orders/*/discounts/*",
          "orders/*/surcharge-waived",
          "payments/*/refunds/*",
          "deposits/*/uses/*",
          "deposits/*/returns/*",
          "deposits/*/kept",
          "shifts/**",
          "channel-payouts/**",
          "suppliers/*/payments/*",
          // Làm xong thứ đã gọi, giao thứ đã bán.
          "order-lines/**",
          "sessions/*/closed",
          "sessions/*/bills/*/closed",
          "sessions/*/separated",
          "sessions/*/clocks/**",
          "counter-sales/*/handed-over",
          "takeaways/*/handed-over",
          "deliveries/*/handed-over",
          "web-orders/**",
          "bookings/*/ended",
          "table-calls/*/done",
          "stock-transfers/*/receipt",
          "stock-transfers/*/cancellation",
          "purchase-orders/*/cancellation",
          // Duyệt, cảnh báo, báo tin.
          "*/*/decision",
          "cancel-requests/*/applied",
          "risk-alerts/*/conclusion",
          "tips/*");

  private static final RequestMatcher STILL_ALLOWED = anyOf(allowedPaths().stream());

  private static final RequestMatcher GUEST_ALLOWED =
      anyOf(Stream.of(GuestAccessFilter.PUBLIC_PATH + "shop/*/*/cancelled"));

  private PlanLock() {}

  static List<String> allowedPaths() {
    return Stream.of(
            READS_BY_POST.stream(),
            SHOP_WIDE.stream(),
            AT_A_STORE.stream().map(p -> "stores/*/" + p))
        .flatMap(s -> s)
        .map(p -> "/api/v1/" + p)
        .toList();
  }

  static boolean isRead(HttpServletRequest request) {
    return switch (request.getMethod()) {
      case "GET", "HEAD", "OPTIONS" -> true;
      default -> false;
    };
  }

  static boolean blocksStaff(HttpServletRequest request) {
    return !isRead(request) && !STILL_ALLOWED.matches(request);
  }

  static boolean blocksGuest(HttpServletRequest request) {
    return !isRead(request) && !GUEST_ALLOWED.matches(request);
  }

  static boolean isReadOnly(Optional<LocalDate> endsOn) {
    return Plan.stateOn(endsOn.orElse(null), Plan.today()) == Plan.State.READ_ONLY;
  }

  private static RequestMatcher anyOf(Stream<String> paths) {
    var builder = PathPatternRequestMatcher.withDefaults();
    return new OrRequestMatcher(paths.<RequestMatcher>map(builder::matcher).toList());
  }
}
